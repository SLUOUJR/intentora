import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { projectSchema, type Project } from '../src/model/schema.js';
import type { Database } from './db.js';
import { HttpError } from './http.js';
import { assertStorage, currentPlan } from './plans.js';
import { getProject } from './projects.js';

export interface VersionSummary {
  id: string;
  name: string;
  kind: 'manual' | 'prompt';
  createdAt: string;
}

const versionInput = z.object({ name: z.string().trim().min(1).max(120), kind: z.enum(['manual', 'prompt']), project: projectSchema });

interface VersionRow {
  id: string;
  name: string;
  kind: VersionSummary['kind'];
  created_at: string;
}

const summarize = (row: VersionRow): VersionSummary => ({ id: row.id, name: row.name, kind: row.kind, createdAt: row.created_at });
const contentOf = (project: Project) => JSON.stringify({ ...project, updatedAt: '' });

export function listVersions(db: Database, userId: string, projectId: string): VersionSummary[] {
  const rows = db
    .prepare('SELECT id, name, kind, created_at FROM project_versions WHERE project_id = ? AND user_id = ? ORDER BY created_at DESC, rowid DESC')
    .all(projectId, userId) as unknown as VersionRow[];
  return rows.map(summarize);
}

export function getVersion(db: Database, userId: string, projectId: string, id: string): Project {
  const row = db.prepare('SELECT data FROM project_versions WHERE id = ? AND project_id = ? AND user_id = ?').get(id, projectId, userId) as { data: string } | undefined;
  if (!row) throw new HttpError(404, 'notFound');
  return JSON.parse(row.data) as Project;
}

export function createVersion(db: Database, userId: string, projectId: string, input: unknown): VersionSummary {
  getProject(db, userId, projectId);
  const parsed = versionInput.safeParse(input);
  if (!parsed.success) throw new HttpError(422, 'invalidProject');
  const { name, kind } = parsed.data;
  const project = { ...parsed.data.project, id: projectId };

  // Copying the same prompt twice should not fill the history with duplicates.
  const [latest] = listVersions(db, userId, projectId);
  if (kind === 'prompt' && latest && contentOf(getVersion(db, userId, projectId, latest.id)) === contentOf(project)) return latest;

  const version: VersionSummary = { id: randomUUID(), name, kind, createdAt: new Date().toISOString() };
  const text = JSON.stringify(project);
  assertStorage(db, userId, text);
  db.prepare('INSERT INTO project_versions (id, project_id, user_id, name, kind, data, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(version.id, projectId, userId, name, kind, text, version.createdAt);

  // Automatic versions make room first; versions the user named go last.
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM project_versions WHERE project_id = ?').get(projectId) as { count: number };
  // One goes for one added, so moving to a smaller plan never clears out a history.
  if (count > currentPlan(db, userId).limits.versions) {
    db.prepare(
      `DELETE FROM project_versions WHERE id IN (
         SELECT id FROM project_versions WHERE project_id = ? AND id <> ? ORDER BY kind = 'manual', created_at LIMIT 1)`,
    ).run(projectId, version.id);
  }
  return version;
}

export function deleteVersion(db: Database, userId: string, projectId: string, id: string): void {
  const result = db.prepare('DELETE FROM project_versions WHERE id = ? AND project_id = ? AND user_id = ?').run(id, projectId, userId);
  if (result.changes === 0) throw new HttpError(404, 'notFound');
}
