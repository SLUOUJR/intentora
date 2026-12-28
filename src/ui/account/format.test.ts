import { describe, expect, it } from 'vitest';
import { deviceName, formatBytes } from './format';

describe('account formatting', () => {
  it('writes sizes in the nearest unit', () => {
    expect([0, 900, 1536, 52_428_800, 5 * 1024 ** 3].map((bytes) => formatBytes('en', bytes))).toEqual(['0 B', '900 B', '1.5 KB', '50 MB', '5 GB']);
  });

  it('names common browsers and systems', () => {
    expect(deviceName('Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/140.0 Safari/537.36 Edg/140.0')).toBe('Edge · Windows');
    expect(deviceName('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Version/19.0 Mobile Safari/604.1')).toBe('Safari · iPhone');
    expect(deviceName('curl/8')).toBeNull();
  });
});
