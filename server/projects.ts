import { randomUUID } from 'node:crypto';
import { projectSchema, type Project } from '../src/model/schema.js';
import type { Database } from './db.js';
import { HttpError } from './http.js';

export const MAX_PROJECTS_PER_USER = 500;

export interface ProjectSummary {
  id: string;
  name: string;
  description: string;
  pageCount: number;
  elementCount: number;
  updatedAt: string;
  createdAt: string;
  thumbnail: Thumbnail;
}

// A few rectangles from the first page, enough to draw a recognisable card preview.
export interface Thumbnail {
  width: number;
  height: number;
  background: string;
  shapes: { x: number; y: number; width: number; height: number; fill: string | null; kind: string }[];
}

interface ProjectRow {
  id: string;
  data: string;
  created_at: string;
  updated_at: string;
}

const THUMBNAIL_SHAPES = 60;

function thumbnailOf(project: Project): Thumbnail {
  const page = project.pages[0];
  const shapes = (page?.elements ?? []).flatMap((element) => {
    const frame = element.frames.desktop;
    return frame ? [{ ...frame, fill: element.style.fill ?? element.style.stroke, kind: element.shape }] : [];
  });
  return { width: 1440, height: Math.min(page?.canvasHeight.desktop ?? 900, 1200), background: project.tokens.colors.background, shapes: shapes.slice(0, THUMBNAIL_SHAPES) };
}

function summarize(row: ProjectRow): ProjectSummary {
  const project = JSON.parse(row.data) as Project;
  return {
    id: row.id,
    name: project.name,
    description: project.description,
    pageCount: project.pages.length,
    elementCount: project.pages.reduce((total, page) => total + page.elements.length, 0),
    updatedAt: row.updated_at,
    createdAt: row.created_at,
    thumbnail: thumbnailOf(project),
  };
}

export function parseProject(input: unknown): Project {
  const result = projectSchema.safeParse(input);
  if (!result.success) throw new HttpError(422, 'invalidProject');
  return result.data;
}

export function listProjects(db: Database, userId: string): ProjectSummary[] {
  const rows = db.prepare('SELECT id, data, created_at, updated_at FROM projects WHERE user_id = ? ORDER BY updated_at DESC').all(userId) as unknown as ProjectRow[];
  return rows.map(summarize);
}

export function getProject(db: Database, userId: string, id: string): Project {
  const row = db.prepare('SELECT data FROM projects WHERE id = ? AND user_id = ?').get(id, userId) as { data: string } | undefined;
  if (!row) throw new HttpError(404, 'notFound');
  return JSON.parse(row.data) as Project;
}

export function createProject(db: Database, userId: string, input: Project, now = new Date()): Project {
  const count = db.prepare('SELECT COUNT(*) AS count FROM projects WHERE user_id = ?').get(userId) as { count: number };
  if (count.count >= MAX_PROJECTS_PER_USER) throw new HttpError(409, 'tooManyProjects');
  const stamp = now.toISOString();
  // The server owns project ids so an imported file can never overwrite another project.
  const project: Project = { ...input, id: randomUUID(), updatedAt: stamp };
  db.prepare('INSERT INTO projects (id, user_id, name, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(project.id, userId, project.name, JSON.stringify(project), stamp, stamp);
  return project;
}

export function saveProject(db: Database, userId: string, id: string, input: Project, now = new Date()): Project {
  const project: Project = { ...input, id, updatedAt: now.toISOString() };
  const result = db.prepare('UPDATE projects SET name = ?, data = ?, updated_at = ? WHERE id = ? AND user_id = ?').run(project.name, JSON.stringify(project), project.updatedAt, id, userId);
  if (result.changes === 0) throw new HttpError(404, 'notFound');
  return project;
}

export function deleteProject(db: Database, userId: string, id: string): void {
  const result = db.prepare('DELETE FROM projects WHERE id = ? AND user_id = ?').run(id, userId);
  if (result.changes === 0) throw new HttpError(404, 'notFound');
}
