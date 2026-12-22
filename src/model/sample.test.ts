import { describe, expect, it } from 'vitest';
import { checkProject } from '../quality/check';
import { createSampleProject } from './sample';
import { projectSchema } from './schema';

describe('example project', () => {
  it('is valid and passes the spec check with no findings', () => {
    const project = createSampleProject();
    expect(projectSchema.safeParse(project).success).toBe(true);
    expect(checkProject(project).map((finding) => `${finding.code} ${JSON.stringify(finding.params)}`)).toEqual([]);
  });

  it('fits the phone width on every mobile frame', () => {
    for (const page of createSampleProject().pages) {
      for (const element of page.elements) {
        const frame = element.frames.mobile;
        if (frame) expect(frame.x + frame.width).toBeLessThanOrEqual(390);
      }
    }
  });
});
