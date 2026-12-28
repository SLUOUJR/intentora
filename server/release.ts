import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join, normalize, sep } from 'node:path';
import { z } from 'zod';

export type ReleaseStatus = { status: 'source' } | { status: 'intact'; version: string } | { status: 'changed'; version: string; files: string[] };

const manifestSchema = z.object({ version: z.string().max(40), files: z.record(z.string().max(300), z.string().regex(/^[0-9a-f]{64}$/)) });

// Compares this copy with the file list shipped in a release archive. The list is
// not signed, so it shows that files changed after unpacking, not who published
// the archive; the attestation on the GitHub release proves that.
export async function checkRelease(root: string): Promise<ReleaseStatus> {
  let text: string;
  try {
    text = await readFile(join(root, 'release.json'), 'utf8');
  } catch {
    return { status: 'source' };
  }
  const manifest = manifestSchema.parse(JSON.parse(text));
  const changed: string[] = [];
  for (const [file, expected] of Object.entries(manifest.files)) {
    const path = normalize(join(root, file));
    const content = path.startsWith(root + sep) ? await readFile(path).catch(() => null) : null;
    if (!content || createHash('sha256').update(content).digest('hex') !== expected) changed.push(file);
  }
  return changed.length ? { status: 'changed', version: manifest.version, files: changed } : { status: 'intact', version: manifest.version };
}
