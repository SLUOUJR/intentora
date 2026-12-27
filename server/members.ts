import { randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Database } from './db.js';
import { HttpError } from './http.js';
import { currentPlan, usageOf, type CurrentPlan, type Usage } from './plans.js';
import { hashToken, type Role, type SessionUser } from './sessions.js';

export const usernameSchema = z
  .string()
  .trim()
  .min(3)
  .max(32)
  .regex(/^[A-Za-z0-9._-]+$/);

export const SIGNUP_MODES = ['invite', 'open'] as const;
export type SignupMode = (typeof SIGNUP_MODES)[number];

export interface Member extends CurrentPlan {
  id: string;
  username: string;
  role: Role;
  status: 'active' | 'suspended';
  createdAt: string;
  lastSeenAt: string | null;
  twoFactor: boolean;
  usage: Usage;
}

export interface Invite {
  id: string;
  planId: string | null;
  createdAt: string;
  expiresAt: string;
}

const PAGE = 25;
const INVITE_DAYS = 7;
const RESET_HOURS = 24;
const MAX_OPEN_INVITES = 200;

export function readSignupMode(db: Database): SignupMode {
  const row = db.prepare("SELECT value FROM instance_settings WHERE key = 'signup'").get() as { value: string } | undefined;
  return row?.value === 'open' ? 'open' : 'invite';
}

export function writeSignupMode(db: Database, mode: SignupMode): void {
  db.prepare("INSERT INTO instance_settings (key, value) VALUES ('signup', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").run(mode);
}

export function insertUser(db: Database, username: string, passwordHash: string, role: Role): SessionUser {
  if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(username)) throw new HttpError(409, 'usernameTaken');
  const user: SessionUser = { id: randomUUID(), username, role };
  db.prepare('INSERT INTO users (id, username, password_hash, created_at, role) VALUES (?, ?, ?, ?, ?)').run(user.id, username, passwordHash, new Date().toISOString(), role);
  return user;
}

export function listMembers(db: Database, search: string, offset: number): { members: Member[]; total: number } {
  const pattern = `%${search.replaceAll(/[\\%_]/g, '\\$&')}%`;
  const { total } = db.prepare("SELECT COUNT(*) AS total FROM users WHERE username LIKE ? ESCAPE '\\'").get(pattern) as { total: number };
  const rows = db
    .prepare(
      `SELECT id, username, role, status, created_at AS createdAt, totp_enabled AS totp,
         (SELECT MAX(last_seen_at) FROM sessions WHERE user_id = users.id) AS lastSeenAt
       FROM users WHERE username LIKE ? ESCAPE '\\'
       ORDER BY CASE role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, created_at DESC LIMIT ? OFFSET ?`,
    )
    .all(pattern, PAGE, offset) as unknown as (Omit<Member, 'usage' | 'twoFactor' | keyof CurrentPlan> & { totp: number })[];
  return { total, members: rows.map(({ totp, ...row }) => ({ ...row, twoFactor: totp === 1, usage: usageOf(db, row.id), ...currentPlan(db, row.id) })) };
}

// Nobody manages the owner or themselves here, and only the owner manages admins.
export function requireManageable(db: Database, actor: SessionUser, targetId: string): SessionUser {
  const target = db.prepare('SELECT id, username, role FROM users WHERE id = ?').get(targetId) as unknown as SessionUser | undefined;
  if (!target) throw new HttpError(404, 'notFound');
  if (target.id === actor.id || target.role === 'owner' || (target.role === 'admin' && actor.role !== 'owner')) throw new HttpError(403, 'forbidden');
  return target;
}

export function createInvite(db: Database, planId: string | null, now = new Date()): string {
  db.prepare('DELETE FROM access_links WHERE expires_at <= ?').run(now.toISOString());
  if (listInvites(db).length >= MAX_OPEN_INVITES) throw new HttpError(409, 'tooManyInvites');
  return insertLink(db, 'invite', null, planId, new Date(now.getTime() + INVITE_DAYS * 86_400_000), now);
}

export function listInvites(db: Database, now = new Date()): Invite[] {
  return db
    .prepare("SELECT id, plan_id AS planId, created_at AS createdAt, expires_at AS expiresAt FROM access_links WHERE kind = 'invite' AND expires_at > ? ORDER BY created_at DESC")
    .all(now.toISOString()) as unknown as Invite[];
}

export function revokeInvite(db: Database, id: string): void {
  const result = db.prepare("DELETE FROM access_links WHERE id = ? AND kind = 'invite'").run(id);
  if (result.changes === 0) throw new HttpError(404, 'notFound');
}

export function createResetLink(db: Database, userId: string, now = new Date()): string {
  db.prepare("DELETE FROM access_links WHERE user_id = ? AND kind = 'reset'").run(userId);
  return insertLink(db, 'reset', userId, null, new Date(now.getTime() + RESET_HOURS * 3_600_000), now);
}

function insertLink(db: Database, kind: 'invite' | 'reset', userId: string | null, planId: string | null, expires: Date, now: Date): string {
  const token = randomBytes(24).toString('base64url');
  db.prepare('INSERT INTO access_links (id, token_hash, kind, user_id, plan_id, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    randomUUID(),
    hashToken(token),
    kind,
    userId,
    planId,
    now.toISOString(),
    expires.toISOString(),
  );
  return token;
}

// Links work once: finding one also removes it, inside the caller's transaction.
export function takeLink(db: Database, kind: 'invite' | 'reset', token: string, now = new Date()): { userId: string | null; planId: string | null } {
  const row = db.prepare('DELETE FROM access_links WHERE token_hash = ? AND kind = ? AND expires_at > ? RETURNING user_id AS userId, plan_id AS planId').get(hashToken(token), kind, now.toISOString()) as
    | { userId: string | null; planId: string | null }
    | undefined;
  if (!row) throw new HttpError(410, 'linkExpired');
  return row;
}
