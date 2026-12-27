import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { transaction, type Database } from './db.js';
import { HttpError } from './http.js';

export interface Limits {
  projects: number;
  versions: number;
  blocks: number;
  storageBytes: number;
}

export interface Plan {
  id: string;
  name: string;
  isDefault: boolean;
  limits: Limits;
}

export interface Usage {
  projects: number;
  blocks: number;
  storageBytes: number;
}

export interface CurrentPlan {
  // Null for the owner, who runs the server and is held only by the ceilings.
  plan: Plan | null;
  expiresAt: string | null;
  limits: Limits;
}

export interface PlanRequest {
  id: string;
  planId: string;
  note: string;
  createdAt: string;
}

const GIGABYTE = 1024 ** 3;
// What one account can hold whatever its plan says, so a typing mistake in a plan cannot overload the server.
const CEILINGS: Limits = { projects: 500, versions: 40, blocks: 100, storageBytes: 50 * GIGABYTE };

const limit = (max: number) => z.int().min(1).max(max);
const planSchema = z.object({
  name: z.string().trim().min(1).max(40),
  isDefault: z.boolean(),
  limits: z.object({ projects: limit(CEILINGS.projects), versions: limit(CEILINGS.versions), blocks: limit(CEILINGS.blocks), storageBytes: limit(CEILINGS.storageBytes) }),
});
const requestSchema = z.object({ planId: z.string().max(40), note: z.string().trim().max(500) });
export const expirySchema = z.iso.datetime().nullable();

interface PlanRow {
  id: string;
  name: string;
  is_default: number;
  max_projects: number;
  max_versions: number;
  max_blocks: number;
  max_storage_bytes: number;
}

const toPlan = (row: PlanRow): Plan => ({
  id: row.id,
  name: row.name,
  isDefault: row.is_default === 1,
  limits: { projects: row.max_projects, versions: row.max_versions, blocks: row.max_blocks, storageBytes: row.max_storage_bytes },
});

export function listPlans(db: Database): Plan[] {
  return (db.prepare('SELECT * FROM plans ORDER BY position').all() as unknown as PlanRow[]).map(toPlan);
}

export function requirePlan(db: Database, id: string): Plan {
  const row = db.prepare('SELECT * FROM plans WHERE id = ?').get(id) as unknown as PlanRow | undefined;
  if (!row) throw new HttpError(404, 'notFound');
  return toPlan(row);
}

export function updatePlan(db: Database, id: string, input: unknown): Plan {
  const parsed = planSchema.safeParse(input);
  if (!parsed.success) throw new HttpError(422, 'invalidPlan');
  const { name, isDefault, limits } = parsed.data;
  const current = requirePlan(db, id);
  // Someone always needs a plan to fall back to, so the default moves but is never removed.
  if (current.isDefault && !isDefault) throw new HttpError(409, 'defaultPlan');
  transaction(db, () => {
    if (isDefault) db.exec('UPDATE plans SET is_default = 0');
    db.prepare('UPDATE plans SET name = ?, is_default = ?, max_projects = ?, max_versions = ?, max_blocks = ?, max_storage_bytes = ? WHERE id = ?').run(
      name,
      isDefault ? 1 : 0,
      limits.projects,
      limits.versions,
      limits.blocks,
      limits.storageBytes,
      id,
    );
  });
  return requirePlan(db, id);
}

export function currentPlan(db: Database, userId: string, now = new Date()): CurrentPlan {
  const { role } = db.prepare('SELECT role FROM users WHERE id = ?').get(userId) as { role: string };
  if (role === 'owner') return { plan: null, expiresAt: null, limits: CEILINGS };
  const subscription = db.prepare('SELECT plan_id, expires_at FROM subscriptions WHERE user_id = ? AND (expires_at IS NULL OR expires_at > ?)').get(userId, now.toISOString()) as
    | { plan_id: string; expires_at: string | null }
    | undefined;
  const row = (subscription
    ? db.prepare('SELECT * FROM plans WHERE id = ?').get(subscription.plan_id)
    : db.prepare('SELECT * FROM plans WHERE is_default = 1').get()) as unknown as PlanRow;
  const plan = toPlan(row);
  return { plan, expiresAt: subscription?.expires_at ?? null, limits: plan.limits };
}

export function assignPlan(db: Database, userId: string, planId: string, expiresAt: string | null, now = new Date()): void {
  requirePlan(db, planId);
  if (expiresAt && expiresAt <= now.toISOString()) throw new HttpError(422, 'invalidPlan');
  db.prepare(
    `INSERT INTO subscriptions (user_id, plan_id, started_at, expires_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (user_id) DO UPDATE SET plan_id = excluded.plan_id, started_at = excluded.started_at, expires_at = excluded.expires_at`,
  ).run(userId, planId, now.toISOString(), expiresAt);
}

export function usageOf(db: Database, userId: string): Usage {
  return db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM projects WHERE user_id = :user) AS projects,
         (SELECT COUNT(*) FROM library_blocks WHERE user_id = :user) AS blocks,
         (SELECT COALESCE(SUM(octet_length(data)), 0) FROM projects WHERE user_id = :user)
         + (SELECT COALESCE(SUM(octet_length(data)), 0) FROM project_versions WHERE user_id = :user)
         + (SELECT COALESCE(SUM(octet_length(data)), 0) FROM library_blocks WHERE user_id = :user) AS storageBytes`,
    )
    .get({ user: userId }) as unknown as Usage;
}

// `replaces` is the size of the stored text this write takes the place of. A write
// that shrinks it always passes, so an account over its limit can still make room.
export function assertStorage(db: Database, userId: string, text: string, replaces = 0): void {
  const growth = Buffer.byteLength(text) - replaces;
  if (growth <= 0) return;
  if (usageOf(db, userId).storageBytes + growth > currentPlan(db, userId).limits.storageBytes) throw new HttpError(409, 'storageFull');
}

export function findRequest(db: Database, userId: string): PlanRequest | null {
  const row = db.prepare('SELECT id, plan_id AS planId, note, created_at AS createdAt FROM plan_requests WHERE user_id = ?').get(userId) as unknown as PlanRequest | undefined;
  return row ?? null;
}

export function requestPlan(db: Database, userId: string, input: unknown): PlanRequest {
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) throw new HttpError(422, 'invalidPlan');
  const { plan } = currentPlan(db, userId);
  if (!plan || plan.id === requirePlan(db, parsed.data.planId).id) throw new HttpError(409, 'samePlan');
  const request: PlanRequest = { id: randomUUID(), ...parsed.data, createdAt: new Date().toISOString() };
  db.prepare(
    `INSERT INTO plan_requests (id, user_id, plan_id, note, created_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (user_id) DO UPDATE SET id = excluded.id, plan_id = excluded.plan_id, note = excluded.note, created_at = excluded.created_at`,
  ).run(request.id, userId, request.planId, request.note, request.createdAt);
  return request;
}

export function cancelRequest(db: Database, userId: string): void {
  db.prepare('DELETE FROM plan_requests WHERE user_id = ?').run(userId);
}
