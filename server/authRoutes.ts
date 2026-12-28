import { timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { record } from './audit.js';
import { addressOf, assertSameSite, confirmIdentity, limitTo, passwordSchema, requireUser, type Context, type Services } from './context.js';
import { transaction } from './db.js';
import { HttpError, isLocalRequest, isSecureRequest, readJson, sendJson } from './http.js';
import { insertUser, readSignupMode, takeLink, usernameSchema } from './members.js';
import { decoyHash, hashPassword, isGuessable, verifyPassword } from './passwords.js';
import { assignPlan } from './plans.js';
import { clearedSessionCookie, createSession, deleteSession, deleteUserSessions, findSessionUser, hashToken, sessionCookie } from './sessions.js';
import { clearTwoFactor } from './twoFactor.js';

const MAX_BYTES = 10_000;
const tokenSchema = z.string().min(1).max(100);
const setupSchema = z.object({ username: usernameSchema, password: passwordSchema, setupCode: z.string().max(100).optional() });
const signupSchema = z.object({ username: usernameSchema, password: passwordSchema, token: tokenSchema.optional() });
const loginSchema = z.object({ username: z.string().max(64), password: z.string().max(256), code: z.string().max(40).optional() });
const passwordChangeSchema = z.object({ currentPassword: z.string().max(256), newPassword: passwordSchema, code: z.string().max(40).optional() });
const resetSchema = z.object({ token: tokenSchema, password: passwordSchema });

const countUsers = ({ db }: Services) => (db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number }).count;

function startSession({ db }: Services, { request }: Context, userId: string): Record<string, string> {
  const token = createSession(db, userId, request.headers['user-agent'] ?? '');
  return { 'set-cookie': sessionCookie(token, isSecureRequest(request)) };
}

function assertStrong(password: string, username: string): void {
  if (isGuessable(password, username)) throw new HttpError(422, 'weakPassword');
}

// Whoever creates the first account owns the installation, so a visitor from
// anywhere but this computer has to prove they can read the server's log.
function assertMaySetUp({ setupCode }: Services, { request }: Context, given: string | undefined): void {
  if (isLocalRequest(request)) return;
  const matches = setupCode !== null && given !== undefined && timingSafeEqual(Buffer.from(hashToken(given.trim())), Buffer.from(hashToken(setupCode)));
  if (!matches) throw new HttpError(403, 'setupCode');
}

async function setUp(services: Services, context: Context): Promise<void> {
  limitTo(services.limits.join, `setup:${addressOf(services, context)}`);
  const parsed = setupSchema.safeParse(await readJson(context.request, MAX_BYTES));
  if (!parsed.success) throw new HttpError(422, 'invalidCredentials');
  const { username, password, setupCode } = parsed.data;
  if (countUsers(services) > 0) throw new HttpError(409, 'alreadySetUp');
  assertMaySetUp(services, context, setupCode);
  assertStrong(password, username);
  const hash = await hashPassword(password);
  const user = transaction(services.db, () => {
    if (countUsers(services) > 0) throw new HttpError(409, 'alreadySetUp');
    return insertUser(services.db, username, hash, 'owner');
  });
  record(services.db, 'setup', { actorId: user.id, address: addressOf(services, context) });
  sendJson(context.response, 201, { user }, startSession(services, context, user.id));
}

async function signUp(services: Services, context: Context): Promise<void> {
  const { db } = services;
  limitTo(services.limits.join, `signup:${addressOf(services, context)}`);
  const parsed = signupSchema.safeParse(await readJson(context.request, MAX_BYTES));
  if (!parsed.success) throw new HttpError(422, 'invalidCredentials');
  const { username, password, token } = parsed.data;
  if (countUsers(services) === 0 || (!token && readSignupMode(db) !== 'open')) throw new HttpError(403, 'signupClosed');
  assertStrong(password, username);
  const hash = await hashPassword(password);
  const user = transaction(db, () => {
    const link = token ? takeLink(db, 'invite', token) : null;
    const created = insertUser(db, username, hash, 'member');
    if (link?.planId) assignPlan(db, created.id, link.planId, null);
    return created;
  });
  record(db, 'signup', { actorId: user.id, address: addressOf(services, context) });
  sendJson(context.response, 201, { user }, startSession(services, context, user.id));
}

async function logIn(services: Services, context: Context): Promise<void> {
  const { db, limits, twoFactor } = services;
  const address = addressOf(services, context);
  limitTo(limits.login, `login:${address}`);
  const parsed = loginSchema.safeParse(await readJson(context.request, MAX_BYTES));
  if (!parsed.success) throw new HttpError(401, 'invalidLogin');
  const username = parsed.data.username.trim();
  // Counted per account too, so guesses spread over many addresses still slow down.
  limitTo(limits.account, `login:${username.toLowerCase()}`);
  const row = db.prepare('SELECT id, username, role, status, password_hash FROM users WHERE username = ?').get(username) as
    | { id: string; username: string; role: string; status: string; password_hash: string }
    | undefined;
  const valid = await verifyPassword(parsed.data.password, row?.password_hash ?? (await decoyHash()));
  if (!row || !valid) {
    if (row) record(db, 'loginFailed', { targetId: row.id, address });
    throw new HttpError(401, 'invalidLogin');
  }
  if (row.status !== 'active') throw new HttpError(403, 'suspended');
  if (twoFactor.isEnabled(row.id)) {
    if (!parsed.data.code) throw new HttpError(401, 'codeRequired');
    limitTo(limits.login, `code:${row.id}`);
    if (!twoFactor.verify(row.id, parsed.data.code)) {
      record(db, 'loginFailed', { targetId: row.id, detail: 'code', address });
      throw new HttpError(401, 'invalidCode');
    }
    limits.login.reset(`code:${row.id}`);
  }
  limits.login.refund(`login:${address}`);
  limits.account.refund(`login:${username.toLowerCase()}`);
  record(db, 'login', { actorId: row.id, address });
  sendJson(context.response, 200, { user: { id: row.id, username: row.username, role: row.role } }, startSession(services, context, row.id));
}

async function changePassword(services: Services, context: Context): Promise<void> {
  const { db } = services;
  const user = requireUser(services, context);
  const parsed = passwordChangeSchema.safeParse(await readJson(context.request, MAX_BYTES));
  if (!parsed.success) throw new HttpError(422, 'invalidCredentials');
  const { currentPassword, newPassword, code } = parsed.data;
  assertStrong(newPassword, user.username);
  await confirmIdentity(services, user, { password: currentPassword, code });
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(await hashPassword(newPassword), user.id);
  // Other devices must sign in again with the new password.
  deleteUserSessions(db, user.id, context.token);
  record(db, 'passwordChanged', { actorId: user.id, address: addressOf(services, context) });
  sendJson(context.response, 200, { ok: true });
}

async function resetPassword(services: Services, context: Context): Promise<void> {
  const { db } = services;
  limitTo(services.limits.join, `reset:${addressOf(services, context)}`);
  const parsed = resetSchema.safeParse(await readJson(context.request, MAX_BYTES));
  if (!parsed.success) throw new HttpError(422, 'invalidCredentials');
  const { token, password } = parsed.data;
  assertStrong(password, '');
  const hash = await hashPassword(password);
  const userId = transaction(db, () => {
    const link = takeLink(db, 'reset', token);
    if (!link.userId) throw new HttpError(410, 'linkExpired');
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, link.userId);
    // The link is the way back in after losing a phone as well as a password.
    clearTwoFactor(db, link.userId);
    deleteUserSessions(db, link.userId);
    return link.userId;
  });
  record(db, 'passwordReset', { targetId: userId, address: addressOf(services, context) });
  sendJson(context.response, 200, { ok: true });
}

export async function handleAuth(services: Services, context: Context): Promise<void> {
  const { method, path, request, response } = context;
  const { db } = services;
  if (method === 'GET' && path === '/api/auth/state') {
    const setupRequired = countUsers(services) === 0;
    sendJson(response, 200, {
      setupRequired,
      setupCodeRequired: setupRequired && !isLocalRequest(request),
      signup: readSignupMode(db),
      user: findSessionUser(db, context.token),
    });
    return;
  }
  if (method !== 'POST') throw new HttpError(405, 'methodNotAllowed');
  assertSameSite(request);
  if (path === '/api/auth/setup') await setUp(services, context);
  else if (path === '/api/auth/signup') await signUp(services, context);
  else if (path === '/api/auth/login') await logIn(services, context);
  else if (path === '/api/auth/password') await changePassword(services, context);
  else if (path === '/api/auth/reset') await resetPassword(services, context);
  else if (path === '/api/auth/logout') {
    if (context.token) deleteSession(db, context.token);
    sendJson(response, 200, { ok: true }, { 'set-cookie': clearedSessionCookie(isSecureRequest(request)) });
  } else throw new HttpError(404, 'notFound');
}
