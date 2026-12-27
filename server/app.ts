import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';
import { handleAccount } from './accountRoutes.js';
import { handleAdmin } from './adminRoutes.js';
import { handleAuth } from './authRoutes.js';
import { assertSameSite, limitTo, requireUser, requireUserForApi, type Context, type Services } from './context.js';
import type { Database } from './db.js';
import { HttpError, isSecureRequest, parseCookies, readJson, sendJson } from './http.js';
import { createBlock, deleteBlock, listBlocks, MAX_BLOCK_BYTES, MAX_SETTINGS_BYTES, readSettings, writeSettings } from './library.js';
import { MAX_PREVIEW_BYTES, PREVIEW_POLICY, PreviewStore } from './previews.js';
import { createProject, deleteProject, getProject, listProjects, parseProject, saveProject } from './projects.js';
import { RateLimiter } from './rateLimit.js';
import type { ReleaseStatus } from './release.js';
import { findSessionUser, SESSION_COOKIE } from './sessions.js';
import { serveStatic } from './static.js';
import { TwoFactor } from './twoFactor.js';
import type { Vault } from './vault.js';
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
  'cross-origin-resource-policy': 'same-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
};

const projectIdSchema = z.uuid();
const VERSIONS_PATH = /^\/api\/projects\/([0-9a-f-]{36})\/versions(?:\/([0-9a-f-]{36}))?$/i;
const BLOCK_PATH = /^\/api\/blocks\/([0-9a-f-]{36})$/i;

export interface AppOptions {
  db: Database;
  staticDir: string | null;
  vault: Vault;
  // Asked of whoever creates the first account from another device. Null refuses them.
  setupCode?: string | null;
  // Read visitor addresses from X-Forwarded-For. Only safe behind a proxy that sets it.
  trustProxy?: boolean;
  release?: () => Promise<ReleaseStatus>;
  log?: (message: string, error?: unknown) => void;
}

const MINUTE = 60_000;

export function createApp({
  db,
  staticDir,
  vault,
  setupCode = null,
  trustProxy = false,
  release = () => Promise.resolve({ status: 'source' }),
  log = (message, error) => console.error(message, error ?? ''),
}: AppOptions) {
  const previews = new PreviewStore();
  const services: Services = {
    db,
    previews,
    setupCode,
    trustProxy,
    release,
    twoFactor: new TwoFactor(db, vault),
    limits: {
      login: new RateLimiter(10, 15 * MINUTE),
      account: new RateLimiter(50, 15 * MINUTE),
      join: new RateLimiter(10, 60 * MINUTE),
      write: new RateLimiter(600, MINUTE),
    },
  };

  async function handleVersions(context: Context, projectId: string, versionId: string | undefined): Promise<void> {
    const { method, request, response } = context;
    const user = requireUserForApi(services, context);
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
    const user = requireUserForApi(services, context);
    if (method === 'GET') sendJson(response, 200, { settings: readSettings(db, user.id) });
    else if (method === 'PUT') sendJson(response, 200, { settings: writeSettings(db, user.id, await readJson(request, MAX_SETTINGS_BYTES)) });
    else throw new HttpError(405, 'methodNotAllowed');
  }

  async function handleBlocks(context: Context): Promise<void> {
    const { method, path, request, response } = context;
    const user = requireUserForApi(services, context);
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
    const user = requireUserForApi(services, context);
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
    const user = requireUser(services, context);
    if (method === 'POST' && path === '/api/previews') {
      assertSameSite(request);
      limitTo(services.limits.write, user.id);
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
    const url = URL.parse(`http://localhost${request.url ?? '/'}`);
    if (!url) {
      sendJson(response, 400, { error: 'badRequest' });
      return;
    }
    const context: Context = {
      request,
      response,
      method: request.method ?? 'GET',
      path: url.pathname,
      query: url.searchParams,
      token: parseCookies(request.headers.cookie).get(SESSION_COOKIE),
    };
    try {
      if (context.path.startsWith('/preview/')) {
        servePreview(context);
        return;
      }
      for (const [name, value] of Object.entries(BASE_HEADERS)) response.setHeader(name, value);
      response.setHeader('content-security-policy', APP_POLICY);
      if (isSecureRequest(request)) response.setHeader('strict-transport-security', 'max-age=31536000');
      if (context.path.startsWith('/api/auth/')) await handleAuth(services, context);
      else if (context.path === '/api/account' || context.path.startsWith('/api/account/')) await handleAccount(services, context);
      else if (context.path.startsWith('/api/admin/')) await handleAdmin(services, context);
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
