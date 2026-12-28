import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { Database } from './db.js';
import { HttpError } from './http.js';

export const SESSION_COOKIE = 'intentora_session';
export const SESSION_DAYS = 30;
const SEEN_INTERVAL_MS = 5 * 60_000;

export type Role = 'owner' | 'admin' | 'member';

export interface SessionUser {
  id: string;
  username: string;
  role: Role;
}

export interface Device {
  id: string;
  userAgent: string;
  createdAt: string;
  lastSeenAt: string;
  current: boolean;
}

// Only a hash of the token is stored, so a leaked database file cannot be replayed as a login.
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function createSession(db: Database, userId: string, userAgent: string, now = new Date()): string {
  const token = randomBytes(32).toString('base64url');
  const expires = new Date(now.getTime() + SESSION_DAYS * 86_400_000);
  db.prepare('INSERT INTO sessions (id, token_hash, user_id, user_agent, created_at, last_seen_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    randomUUID(),
    hashToken(token),
    userId,
    userAgent.slice(0, 300),
    now.toISOString(),
    now.toISOString(),
    expires.toISOString(),
  );
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now.toISOString());
  return token;
}

export function findSessionUser(db: Database, token: string | undefined, now = new Date()): SessionUser | null {
  if (!token || token.length > 100) return null;
  const hash = hashToken(token);
  const row = db
    .prepare(
      `SELECT users.id AS id, users.username AS username, users.role AS role, sessions.last_seen_at AS lastSeenAt
       FROM sessions JOIN users ON users.id = sessions.user_id
       WHERE sessions.token_hash = ? AND sessions.expires_at > ? AND users.status = 'active'`,
    )
    .get(hash, now.toISOString()) as (SessionUser & { lastSeenAt: string | null }) | undefined;
  if (!row) return null;
  const { lastSeenAt, ...user } = row;
  if (!lastSeenAt || now.getTime() - Date.parse(lastSeenAt) > SEEN_INTERVAL_MS) db.prepare('UPDATE sessions SET last_seen_at = ? WHERE token_hash = ?').run(now.toISOString(), hash);
  return user;
}

export function listDevices(db: Database, userId: string, token: string | undefined): Device[] {
  const rows = db
    .prepare('SELECT id, token_hash, user_agent AS userAgent, created_at AS createdAt, last_seen_at AS lastSeenAt FROM sessions WHERE user_id = ? AND expires_at > ? ORDER BY last_seen_at DESC')
    .all(userId, new Date().toISOString()) as unknown as (Omit<Device, 'current'> & { token_hash: string })[];
  const current = token ? hashToken(token) : null;
  return rows.map(({ token_hash, ...device }) => ({ ...device, current: token_hash === current }));
}

export function revokeDevice(db: Database, userId: string, id: string): void {
  const result = db.prepare('DELETE FROM sessions WHERE id = ? AND user_id = ?').run(id, userId);
  if (result.changes === 0) throw new HttpError(404, 'notFound');
}

export function deleteSession(db: Database, token: string): void {
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
}

export function deleteUserSessions(db: Database, userId: string, keepToken?: string): void {
  if (keepToken) db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').run(userId, hashToken(keepToken));
  else db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}

export function sessionCookie(token: string, secure: boolean): string {
  return [`${SESSION_COOKIE}=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Strict', `Max-Age=${SESSION_DAYS * 86_400}`, ...(secure ? ['Secure'] : [])].join('; ');
}

export function clearedSessionCookie(secure: boolean): string {
  return [`${SESSION_COOKIE}=`, 'Path=/', 'HttpOnly', 'SameSite=Strict', 'Max-Age=0', ...(secure ? ['Secure'] : [])].join('; ');
}
