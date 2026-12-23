import { projectSchema, type Project } from '../model/schema';
import { ApiError, api } from './http';

export interface Thumbnail {
  width: number;
  height: number;
  background: string;
  shapes: { x: number; y: number; width: number; height: number; fill: string | null; kind: string }[];
}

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

function validated(project: unknown): Project {
  const parsed = projectSchema.safeParse(project);
  if (!parsed.success) throw new ApiError('invalidProject', 200);
  return parsed.data;
}

export async function listProjects(): Promise<ProjectSummary[]> {
  return (await api<{ projects: ProjectSummary[] }>('/api/projects')).projects;
}

export async function fetchProject(id: string): Promise<Project> {
  return validated((await api<{ project: unknown }>(`/api/projects/${encodeURIComponent(id)}`)).project);
}

export async function createRemoteProject(project: Project): Promise<Project> {
  return validated((await api<{ project: unknown }>('/api/projects', { method: 'POST', body: project })).project);
}

export async function saveRemoteProject(project: Project): Promise<void> {
  await api(`/api/projects/${encodeURIComponent(project.id)}`, { method: 'PUT', body: project });
}

export async function deleteRemoteProject(id: string): Promise<void> {
  await api(`/api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function createPreview(html: string): Promise<string> {
  return (await api<{ url: string }>('/api/previews', { method: 'POST', body: { html } })).url;
}
