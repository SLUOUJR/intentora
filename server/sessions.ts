import { createHash, randomBytes } from 'node:crypto';
import type { Database } from './db.js';

export const SESSION_COOKIE = 'intentora_session';
export const SESSION_DAYS = 30;

export interface SessionUser {
  id: string;
  username: string;
}

// Only a hash of the token is stored, so a leaked database file cannot be replayed as a login.
function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function createSession(db: Database, userId: string, now = new Date()): string {
  const token = randomBytes(32).toString('base64url');
  const expires = new Date(now.getTime() + SESSION_DAYS * 86_400_000);
  db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(hashToken(token), userId, now.toISOString(), expires.toISOString());
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now.toISOString());
  return token;
}

export function findSessionUser(db: Database, token: string | undefined, now = new Date()): SessionUser | null {
  if (!token || token.length > 100) return null;
  const row = db
    .prepare('SELECT users.id AS id, users.username AS username FROM sessions JOIN users ON users.id = sessions.user_id WHERE sessions.token_hash = ? AND sessions.expires_at > ?')
    .get(hashToken(token), now.toISOString()) as SessionUser | undefined;
  return row ?? null;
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
