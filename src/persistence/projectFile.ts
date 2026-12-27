import { projectSchema, type Project } from '../model/schema';

export const MAX_PROJECT_FILE_BYTES = 10 * 1024 * 1024;
const FILE_EXTENSION = '.intentora.json';

export type ProjectFileResult = { ok: true; project: Project } | { ok: false; reason: 'tooLarge' | 'invalid' };

export function serializeProject(project: Project): string {
  return JSON.stringify(project, null, 2);
}

export function parseProjectFile(text: string): ProjectFileResult {
  if (new Blob([text]).size > MAX_PROJECT_FILE_BYTES) return { ok: false, reason: 'tooLarge' };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'invalid' };
  }
  const parsed = projectSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: 'invalid' };
  const pageIds = new Set(parsed.data.pages.map((page) => page.id));
  if (pageIds.size !== parsed.data.pages.length) return { ok: false, reason: 'invalid' };
  return { ok: true, project: parsed.data };
}

export function fileSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'project';
}

export function projectFileName(project: Project): string {
  return `${fileSlug(project.name)}${FILE_EXTENSION}`;
}

export function downloadText(fileName: string, text: string, mimeType: string): void {
  downloadBlob(fileName, new Blob([text], { type: mimeType }));
}

export function downloadBlob(fileName: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
