import { randomUUID } from 'node:crypto';
import { settingsSchema, type Settings } from '../src/settings/schema.js';
import { blockSchema, type SavedBlock } from '../src/studio/blockSchema.js';
import type { Database } from './db.js';
import { HttpError } from './http.js';
import { assertStorage, currentPlan } from './plans.js';

export const MAX_BLOCK_BYTES = 1024 * 1024;
export const MAX_SETTINGS_BYTES = 64 * 1024;

export function readSettings(db: Database, userId: string): Settings | null {
  const row = db.prepare('SELECT data FROM user_settings WHERE user_id = ?').get(userId) as { data: string } | undefined;
  return row ? (JSON.parse(row.data) as Settings) : null;
}

export function writeSettings(db: Database, userId: string, input: unknown): Settings {
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) throw new HttpError(422, 'invalidSettings');
  db.prepare(
    `INSERT INTO user_settings (user_id, data, updated_at) VALUES (?, ?, ?)
     ON CONFLICT (user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
  ).run(userId, JSON.stringify(parsed.data), new Date().toISOString());
  return parsed.data;
}

export function listBlocks(db: Database, userId: string): SavedBlock[] {
  const rows = db.prepare('SELECT id, data FROM library_blocks WHERE user_id = ? ORDER BY created_at DESC').all(userId) as { id: string; data: string }[];
  return rows.map((row) => ({ ...(JSON.parse(row.data) as SavedBlock), id: row.id }));
}

export function createBlock(db: Database, userId: string, input: unknown): SavedBlock {
  const parsed = blockSchema.safeParse(input);
  if (!parsed.success) throw new HttpError(422, 'invalidBlock');
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM library_blocks WHERE user_id = ?').get(userId) as { count: number };
  if (count >= currentPlan(db, userId).limits.blocks) throw new HttpError(409, 'tooManyBlocks');
  const id = randomUUID();
  const text = JSON.stringify(parsed.data);
  assertStorage(db, userId, text);
  db.prepare('INSERT INTO library_blocks (id, user_id, data, created_at) VALUES (?, ?, ?, ?)').run(id, userId, text, new Date().toISOString());
  return { ...parsed.data, id };
}

export function deleteBlock(db: Database, userId: string, id: string): void {
  const result = db.prepare('DELETE FROM library_blocks WHERE id = ? AND user_id = ?').run(id, userId);
  if (result.changes === 0) throw new HttpError(404, 'notFound');
}
