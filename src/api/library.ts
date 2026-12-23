import { projectSchema, type Project } from '../model/schema';
import { parseSettings, type Settings } from '../settings/schema';
import type { Block, SavedBlock } from '../studio/blockSchema';
import { api, ApiError } from './http';

export interface VersionSummary {
  id: string;
  name: string;
  kind: 'manual' | 'prompt';
  createdAt: string;
}

const versionsPath = (projectId: string) => `/api/projects/${encodeURIComponent(projectId)}/versions`;

export async function fetchSettings(): Promise<Settings | null> {
  const { settings } = await api<{ settings: unknown }>('/api/settings');
  return settings === null ? null : parseSettings(settings);
}

export async function saveSettings(settings: Settings): Promise<void> {
  // Survives the page closing, so the last change is not lost.
  await api('/api/settings', { method: 'PUT', body: settings, keepalive: true });
}

export async function listVersions(projectId: string, signal?: AbortSignal): Promise<VersionSummary[]> {
  return (await api<{ versions: VersionSummary[] }>(versionsPath(projectId), { signal })).versions;
}

export async function fetchVersion(projectId: string, versionId: string, signal?: AbortSignal): Promise<Project> {
  const { project } = await api<{ project: unknown }>(`${versionsPath(projectId)}/${encodeURIComponent(versionId)}`, { signal });
  const parsed = projectSchema.safeParse(project);
  if (!parsed.success) throw new ApiError('invalidProject', 200);
  return parsed.data;
}

export async function createVersion(project: Project, name: string, kind: VersionSummary['kind']): Promise<VersionSummary> {
  return (await api<{ version: VersionSummary }>(versionsPath(project.id), { method: 'POST', body: { name, kind, project } })).version;
}

export async function deleteVersion(projectId: string, versionId: string): Promise<void> {
  await api(`${versionsPath(projectId)}/${encodeURIComponent(versionId)}`, { method: 'DELETE' });
}

export async function listBlocks(signal?: AbortSignal): Promise<SavedBlock[]> {
  return (await api<{ blocks: SavedBlock[] }>('/api/blocks', { signal })).blocks;
}

export async function createBlock(block: Block): Promise<SavedBlock> {
  return (await api<{ block: SavedBlock }>('/api/blocks', { method: 'POST', body: block })).block;
}

export async function deleteBlock(id: string): Promise<void> {
  await api(`/api/blocks/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
