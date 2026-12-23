import { describe, expect, it } from 'vitest';
import { defaultSettings, parseSettings } from './schema';

describe('settings', () => {
  it('fills missing fields with defaults', () => {
    expect(parseSettings({ canvas: { snap: true } })).toEqual({ ...defaultSettings(), canvas: { ...defaultSettings().canvas, snap: true } });
  });

  it('replaces only the unreadable value', () => {
    const settings = parseSettings({ appearance: { accent: 'red', scale: 'large', glassOpacity: 5 }, prompt: 'broken', shortcuts: { undo: 'mod+z' } });
    expect(settings.appearance).toMatchObject({ accent: null, scale: 'large', glassOpacity: 58 });
    expect(settings.prompt).toEqual(defaultSettings().prompt);
    expect(settings.shortcuts).toEqual({ undo: 'mod+z' });
  });

  it('falls back to defaults for anything that is not an object', () => {
    expect(parseSettings(null)).toEqual(defaultSettings());
  });
});
