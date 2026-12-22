import { describe, expect, it } from 'vitest';
import { COMMANDS, commandForShortcut } from './commands';
import { shortcutOf } from './shortcuts';

const press = (key: string, code: string, modifiers: Partial<Record<'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey', boolean>> = {}) =>
  shortcutOf({ key, code, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...modifiers });

describe('shortcuts', () => {
  it('reads modifiers in a fixed order', () => {
    expect(press('Z', 'KeyZ', { shiftKey: true, metaKey: true })).toBe('mod+shift+z');
    expect(press('Shift', 'ShiftLeft', { shiftKey: true })).toBeNull();
  });

  it('works on an Arabic keyboard and respects other Latin layouts', () => {
    expect(press('ق', 'KeyR')).toBe('r');
    expect(press('ن', 'KeyK', { ctrlKey: true })).toBe('mod+k');
    expect(press('a', 'KeyQ')).toBe('a');
  });

  it('has no duplicate defaults and honours overrides', () => {
    const defaults = COMMANDS.map((command) => command.shortcut).filter(Boolean);
    expect(new Set(defaults).size).toBe(defaults.length);
    expect(commandForShortcut('x', { 'edit.undo': 'x' })?.id).toBe('edit.undo');
    expect(commandForShortcut('mod+z', { 'edit.undo': 'x' })).toBeUndefined();
  });
});
