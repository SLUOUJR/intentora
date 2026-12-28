import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';
import type { Database } from './db.js';
import { clientAddress, HttpError } from './http.js';
import { verifyPassword } from './passwords.js';
import type { PreviewStore } from './previews.js';
import type { RateLimiter } from './rateLimit.js';
import type { ReleaseStatus } from './release.js';
import { findSessionUser, type SessionUser } from './sessions.js';
import type { TwoFactor } from './twoFactor.js';

export interface Services {
  db: Database;
  twoFactor: TwoFactor;
  previews: PreviewStore;
  setupCode: string | null;
  trustProxy: boolean;
  release: () => Promise<ReleaseStatus>;
  limits: { login: RateLimiter; account: RateLimiter; join: RateLimiter; write: RateLimiter };
}

export interface Context {
  request: IncomingMessage;
  response: ServerResponse;
  method: string;
  path: string;
  query: URLSearchParams;
  token: string | undefined;
}

export const passwordSchema = z.string().min(10).max(256);
export const identitySchema = z.object({ password: z.string().max(256), code: z.string().max(40).optional() });

// Every state-changing call must come from our own page: a cross-site form or
// fetch cannot set this header or a JSON content type without a CORS preflight
// we never grant, and SameSite=Strict keeps the cookie off cross-site requests.
export function assertSameSite(request: IncomingMessage): void {
  const site = request.headers['sec-fetch-site'];
  if (request.headers['x-intentora'] !== '1' || (site !== undefined && site !== 'same-origin' && site !== 'none')) throw new HttpError(403, 'forbidden');
}

export function limitTo(limiter: RateLimiter, key: string): void {
  const wait = limiter.hit(key);
  if (wait) throw new HttpError(429, 'rateLimited', { 'retry-after': String(wait) });
}

export function requireUser({ db }: Services, context: Context): SessionUser {
  const user = findSessionUser(db, context.token);
  if (!user) throw new HttpError(401, 'unauthorized');
  return user;
}

export function requireUserForApi(services: Services, context: Context): SessionUser {
  const user = requireUser(services, context);
  if (context.method !== 'GET') {
    assertSameSite(context.request);
    limitTo(services.limits.write, user.id);
  }
  return user;
}

export function addressOf({ trustProxy }: Services, context: Context): string {
  return clientAddress(context.request, trustProxy);
}

// A stolen open session must not be enough for changes that lock the real person out.
export async function confirmIdentity({ db, twoFactor, limits }: Services, user: SessionUser, input: unknown): Promise<void> {
  const key = `confirm:${user.id}`;
  limitTo(limits.login, key);
  const parsed = identitySchema.safeParse(input);
  if (!parsed.success) throw new HttpError(422, 'invalidCredentials');
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(user.id) as { password_hash: string };
  if (!(await verifyPassword(parsed.data.password, row.password_hash))) throw new HttpError(401, 'invalidLogin');
  if (twoFactor.isEnabled(user.id)) {
    if (!parsed.data.code) throw new HttpError(401, 'codeRequired');
    if (!twoFactor.verify(user.id, parsed.data.code)) throw new HttpError(401, 'invalidCode');
  }
  limits.login.refund(key);
}
