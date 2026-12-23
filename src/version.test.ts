import { describe, expect, it } from 'vitest';
import changelog from '../CHANGELOG.md?raw';
import pkg from '../package.json';

describe('release version', () => {
  it('matches package.json and has a changelog entry', () => {
    expect(__APP_VERSION__).toBe(pkg.version);
    expect(changelog).toContain(`## [${pkg.version}]`);
  });
});
