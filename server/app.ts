import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';
import type { Database } from './db.js';
import { clientAddress, HttpError, isSecureRequest, parseCookies, readJson, sendJson } from './http.js';
import { createBlock, deleteBlock, listBlocks, MAX_BLOCK_BYTES, MAX_SETTINGS_BYTES, readSettings, writeSettings } from './library.js';
import { decoyHash, hashPassword, verifyPassword } from './passwords.js';
import { MAX_PREVIEW_BYTES, PREVIEW_POLICY, PreviewStore } from './previews.js';
import { createProject, deleteProject, getProject, listProjects, parseProject, saveProject } from './projects.js';
import { RateLimiter } from './rateLimit.js';
import { clearedSessionCookie, createSession, deleteSession, deleteUserSessions, findSessionUser, SESSION_COOKIE, sessionCookie, type SessionUser } from './sessions.js';
import { serveStatic } from './static.js';
import { createVersion, deleteVersion, getVersion, listVersions } from './versions.js';

export const APP_POLICY = [
  "default-src 'self'",
  "img-src 'self' data: blob:",
  // Site fonts, so the canvas wraps text like the finished site.
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "script-src 'self'",
  // AI requests go straight from the browser to the provider the user picked.
  "connect-src 'self' https: http://localhost:* http://127.0.0.1:*",
  "frame-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const BASE_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'cross-origin-opener-policy': 'same-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
};

const usernameSchema = z
  .string()
  .trim()
  .min(3)
  .max(32)
  .regex(/^[A-Za-z0-9._-]+$/);
export const passwordSchema = z.string().min(10).max(256);
const credentialsSchema = z.object({ username: usernameSchema, password: passwordSchema });
const loginSchema = z.object({ username: z.string().max(64), password: z.string().max(256) });
const passwordChangeSchema = z.object({ currentPassword: z.string().max(256), newPassword: passwordSchema });
const projectIdSchema = z.uuid();
const VERSIONS_PATH = /^\/api\/projects\/([0-9a-f-]{36})\/versions(?:\/([0-9a-f-]{36}))?$/i;
const BLOCK_PATH = /^\/api\/blocks\/([0-9a-f-]{36})$/i;

export interface AppOptions {
  db: Database;
  staticDir: string | null;
  log?: (message: string, error?: unknown) => void;
}

interface Context {
  request: IncomingMessage;
  response: ServerResponse;
  method: string;
  path: string;
  token: string | undefined;
}

export function createApp({ db, staticDir, log = (message, error) => console.error(message, error ?? '') }: AppOptions) {
  const loginLimiter = new RateLimiter(10, 15 * 60_000);
  const writeLimiter = new RateLimiter(600, 60_000);
  const previews = new PreviewStore();

  const userCount = () => (db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number }).count;

  const requireUser = (context: Context): SessionUser => {
    const user = findSessionUser(db, context.token);
    if (!user) throw new HttpError(401, 'unauthorized');
    return user;
  };

  // Every state-changing call must come from our own page: a cross-site form or
  // fetch cannot set this header or a JSON content type without a CORS preflight
  // we never grant, and SameSite=Strict keeps the cookie off cross-site requests.
  const assertSameSite = (request: IncomingMessage) => {
    if (request.headers['x-intentora'] !== '1' || request.headers['sec-fetch-site'] === 'cross-site') throw new HttpError(403, 'forbidden');
  };

  const startSession = (context: Context, userId: string) => {
    const token = createSession(db, userId);
    return sessionCookie(token, isSecureRequest(context.request));
  };

  async function handleAuth(context: Context): Promise<void> {
    const { method, path, request, response } = context;
    if (method === 'GET' && path === '/api/auth/state') {
      sendJson(response, 200, { setupRequired: userCount() === 0, user: findSessionUser(db, context.token) });
      return;
    }
    if (method !== 'POST') throw new HttpError(405, 'methodNotAllowed');
    assertSameSite(request);

    if (path === '/api/auth/setup') {
      const wait = loginLimiter.hit(`setup:${clientAddress(request)}`);
      if (wait) throw new HttpError(429, 'rateLimited', { 'retry-after': String(wait) });
      const parsed = credentialsSchema.safeParse(await readJson(request, 10_000));
      if (!parsed.success) throw new HttpError(422, 'invalidCredentials');
      const hash = await hashPassword(parsed.data.password);
      const user = { id: randomUUID(), username: parsed.data.username };
      // The first account owns this installation; setup closes once it exists.
      db.exec('BEGIN IMMEDIATE');
      try {
        if (userCount() > 0) throw new HttpError(409, 'alreadySetUp');
        db.prepare('INSERT INTO users (id, username, password_hash, created_at) VALUES (?, ?, ?, ?)').run(user.id, user.username, hash, new Date().toISOString());
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      sendJson(response, 201, { user }, { 'set-cookie': startSession(context, user.id) });
      return;
    }

    if (path === '/api/auth/login') {
      const address = clientAddress(request);
      const wait = loginLimiter.hit(`login:${address}`);
      if (wait) throw new HttpError(429, 'rateLimited', { 'retry-after': String(wait) });
      const parsed = loginSchema.safeParse(await readJson(request, 10_000));
      if (!parsed.success) throw new HttpError(401, 'invalidLogin');
      const row = db.prepare('SELECT id, username, password_hash FROM users WHERE username = ?').get(parsed.data.username.trim()) as
        | { id: string; username: string; password_hash: string }
        | undefined;
      const valid = await verifyPassword(parsed.data.password, row?.password_hash ?? (await decoyHash()));
      if (!row || !valid) throw new HttpError(401, 'invalidLogin');
      loginLimiter.reset(`login:${address}`);
      sendJson(response, 200, { user: { id: row.id, username: row.username } }, { 'set-cookie': startSession(context, row.id) });
      return;
    }

    if (path === '/api/auth/logout') {
      if (context.token) deleteSession(db, context.token);
      sendJson(response, 200, { ok: true }, { 'set-cookie': clearedSessionCookie(isSecureRequest(request)) });
      return;
    }

    if (path === '/api/auth/password') {
      const user = requireUser(context);
      const wait = loginLimiter.hit(`password:${user.id}`);
      if (wait) throw new HttpError(429, 'rateLimited', { 'retry-after': String(wait) });
      const parsed = passwordChangeSchema.safeParse(await readJson(request, 10_000));
      if (!parsed.success) throw new HttpError(422, 'invalidCredentials');
      const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(user.id) as { password_hash: string };
      if (!(await verifyPassword(parsed.data.currentPassword, row.password_hash))) throw new HttpError(401, 'invalidLogin');
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(await hashPassword(parsed.data.newPassword), user.id);
      // Other devices must sign in again with the new password.
      if (context.token) deleteUserSessions(db, user.id, context.token);
      sendJson(response, 200, { ok: true });
      return;
    }
    throw new HttpError(404, 'notFound');
  }

  const requireUserForApi = (context: Context): SessionUser => {
    const user = requireUser(context);
    if (context.method !== 'GET') {
      assertSameSite(context.request);
      const wait = writeLimiter.hit(user.id);
      if (wait) throw new HttpError(429, 'rateLimited', { 'retry-after': String(wait) });
    }
    return user;
  };

  async function handleVersions(context: Context, projectId: string, versionId: string | undefined): Promise<void> {
    const { method, request, response } = context;
    const user = requireUserForApi(context);
    if (!versionId && method === 'GET') sendJson(response, 200, { versions: listVersions(db, user.id, projectId) });
    else if (!versionId && method === 'POST') sendJson(response, 201, { version: createVersion(db, user.id, projectId, await readJson(request)) });
    else if (versionId && method === 'GET') sendJson(response, 200, { project: getVersion(db, user.id, projectId, versionId) });
    else if (versionId && method === 'DELETE') {
      deleteVersion(db, user.id, projectId, versionId);
      sendJson(response, 200, { ok: true });
    } else throw new HttpError(405, 'methodNotAllowed');
  }

  async function handleSettings(context: Context): Promise<void> {
    const { method, request, response } = context;
    const user = requireUserForApi(context);
    if (method === 'GET') sendJson(response, 200, { settings: readSettings(db, user.id) });
    else if (method === 'PUT') sendJson(response, 200, { settings: writeSettings(db, user.id, await readJson(request, MAX_SETTINGS_BYTES)) });
    else throw new HttpError(405, 'methodNotAllowed');
  }

  async function handleBlocks(context: Context): Promise<void> {
    const { method, path, request, response } = context;
    const user = requireUserForApi(context);
    const blockId = BLOCK_PATH.exec(path)?.[1];
    if (path !== '/api/blocks' && !blockId) throw new HttpError(404, 'notFound');
    if (!blockId && method === 'GET') sendJson(response, 200, { blocks: listBlocks(db, user.id) });
    else if (!blockId && method === 'POST') sendJson(response, 201, { block: createBlock(db, user.id, await readJson(request, MAX_BLOCK_BYTES)) });
    else if (blockId && method === 'DELETE') {
      deleteBlock(db, user.id, blockId);
      sendJson(response, 200, { ok: true });
    } else throw new HttpError(405, 'methodNotAllowed');
  }

  async function handleProjects(context: Context): Promise<void> {
    const { method, path, request, response } = context;
    const versions = VERSIONS_PATH.exec(path);
    if (versions?.[1]) {
      await handleVersions(context, versions[1].toLowerCase(), versions[2]?.toLowerCase());
      return;
    }
    const user = requireUserForApi(context);
    if (path === '/api/projects') {
      if (method === 'GET') {
        sendJson(response, 200, { projects: listProjects(db, user.id) });
        return;
      }
      if (method === 'POST') {
        sendJson(response, 201, { project: createProject(db, user.id, parseProject(await readJson(request))) });
        return;
      }
      throw new HttpError(405, 'methodNotAllowed');
    }
    const id = projectIdSchema.safeParse(path.slice('/api/projects/'.length));
    if (!id.success) throw new HttpError(404, 'notFound');
    if (method === 'GET') {
      sendJson(response, 200, { project: getProject(db, user.id, id.data) });
      return;
    }
    if (method === 'PUT') {
      sendJson(response, 200, { project: saveProject(db, user.id, id.data, parseProject(await readJson(request))) });
      return;
    }
    if (method === 'DELETE') {
      deleteProject(db, user.id, id.data);
      sendJson(response, 200, { ok: true });
      return;
    }
    throw new HttpError(405, 'methodNotAllowed');
  }

  async function handlePreviews(context: Context): Promise<void> {
    const { method, path, request, response } = context;
    const user = requireUser(context);
    if (method === 'POST' && path === '/api/previews') {
      assertSameSite(request);
      const parsed = z.object({ html: z.string().min(1).max(MAX_PREVIEW_BYTES) }).safeParse(await readJson(request, MAX_PREVIEW_BYTES * 2));
      if (!parsed.success) throw new HttpError(422, 'invalidPreview');
      sendJson(response, 201, { url: `/preview/${previews.put(user.id, parsed.data.html)}` });
      return;
    }
    throw new HttpError(404, 'notFound');
  }

  function servePreview(context: Context): void {
    const { response, path } = context;
    const user = findSessionUser(db, context.token);
    const html = user ? previews.get(user.id, path.slice('/preview/'.length)) : null;
    if (!html) {
      response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      response.end('Preview expired');
      return;
    }
    response.writeHead(200, {
      'content-type': 'text/html; charset=utf-8',
      'content-security-policy': PREVIEW_POLICY,
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
    });
    response.end(html);
  }

  return async function handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const url = new URL(request.url ?? '/', 'http://localhost');
    const context: Context = {
      request,
      response,
      method: request.method ?? 'GET',
      path: url.pathname,
      token: parseCookies(request.headers.cookie).get(SESSION_COOKIE),
    };
    try {
      if (context.path.startsWith('/preview/')) {
        servePreview(context);
        return;
      }
      for (const [name, value] of Object.entries(BASE_HEADERS)) response.setHeader(name, value);
      response.setHeader('content-security-policy', APP_POLICY);
      if (context.path.startsWith('/api/auth/')) await handleAuth(context);
      else if (context.path === '/api/projects' || context.path.startsWith('/api/projects/')) await handleProjects(context);
      else if (context.path === '/api/settings') await handleSettings(context);
      else if (context.path === '/api/blocks' || context.path.startsWith('/api/blocks/')) await handleBlocks(context);
      else if (context.path.startsWith('/api/previews')) await handlePreviews(context);
      else if (context.path.startsWith('/api/')) throw new HttpError(404, 'notFound');
      else if (staticDir && (context.method === 'GET' || context.method === 'HEAD')) await serveStatic(staticDir, request, response, context.path);
      else throw new HttpError(404, 'notFound');
    } catch (error) {
      if (response.headersSent) {
        response.destroy();
        return;
      }
      if (error instanceof HttpError) {
        sendJson(response, error.status, { error: error.code }, error.headers);
        return;
      }
      log(`Request failed: ${context.method} ${context.path}`, error);
      sendJson(response, 500, { error: 'server' });
    }
  };
}
