import { describe, expect, it } from 'vitest';
import { sandboxDocument } from './sandbox';

describe('sandboxDocument', () => {
  it('puts the policy ahead of any script in the generated page', () => {
    const page = '<!doctype html><script>fetch("https://example.com")</script><html><head></head><body>Hi</body></html>';
    const result = sandboxDocument(page);
    expect(result.startsWith('<!DOCTYPE html><meta http-equiv="Content-Security-Policy"')).toBe(true);
    expect(result.indexOf('Content-Security-Policy')).toBeLessThan(result.indexOf('<script>'));
    expect(result.match(/<!doctype/gi)).toHaveLength(1);
  });

  it('blocks network access by default', () => {
    expect(sandboxDocument('<p>x</p>')).toContain("default-src 'none'");
  });

  it('applies the policy when the browser parses the document', () => {
    const parsed = new DOMParser().parseFromString(sandboxDocument('<html lang="en"><head><title>T</title></head><body></body></html>'), 'text/html');
    expect(parsed.head.querySelector('meta[http-equiv="Content-Security-Policy"]')).not.toBeNull();
    expect(parsed.documentElement.lang).toBe('en');
    expect(parsed.compatMode).toBe('CSS1Compat');
  });
});
