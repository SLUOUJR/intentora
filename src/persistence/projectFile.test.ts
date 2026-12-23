import { describe, expect, it } from 'vitest';
import { createSampleProject } from '../model/sample';
import { parseProjectFile, serializeProject } from './projectFile';

describe('project files', () => {
  it('round-trips a project', () => {
    const project = createSampleProject();
    const result = parseProjectFile(serializeProject(project));
    expect(result).toEqual({ ok: true, project });
  });

  it('rejects malformed JSON and unknown shapes', () => {
    expect(parseProjectFile('{not json')).toEqual({ ok: false, reason: 'invalid' });
    expect(parseProjectFile(JSON.stringify({ name: 'x' }))).toEqual({ ok: false, reason: 'invalid' });
  });

  it('rejects images that are not raster data URLs', () => {
    const project = createSampleProject();
    project.pages[0]!.elements[0]!.imageData = 'data:image/svg+xml;base64,PHN2Zz48c2NyaXB0Lz48L3N2Zz4=';
    expect(parseProjectFile(serializeProject(project)).ok).toBe(false);
    project.pages[0]!.elements[0]!.imageData = 'javascript:alert(1)';
    expect(parseProjectFile(serializeProject(project)).ok).toBe(false);
  });

  it('rejects unsafe routes and duplicate page ids', () => {
    const badRoute = createSampleProject();
    badRoute.pages[0]!.path = 'javascript:alert(1)';
    expect(parseProjectFile(serializeProject(badRoute)).ok).toBe(false);

    const duplicate = createSampleProject();
    duplicate.pages[1]!.id = duplicate.pages[0]!.id;
    expect(parseProjectFile(serializeProject(duplicate)).ok).toBe(false);
  });

  it('rejects oversized files before parsing', () => {
    expect(parseProjectFile(' '.repeat(10 * 1024 * 1024 + 1))).toEqual({ ok: false, reason: 'tooLarge' });
  });
});
