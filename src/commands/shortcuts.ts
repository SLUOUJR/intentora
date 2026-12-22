const MODIFIER_KEYS = new Set(['control', 'meta', 'shift', 'alt', 'altgraph', 'capslock', 'dead']);
const KEY_ALIASES: Record<string, string> = { ' ': 'space', '+': 'plus', escape: 'esc' };

type KeyPress = Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>;

// On an Arabic (or any non-Latin) layout `key` is a local letter, so the physical
// key decides; Latin layouts keep `key` so AZERTY and Dvorak work as printed.
function keyName({ key, code }: KeyPress): string {
  const pressed = key.toLowerCase();
  const physical = /^Key([A-Z])$/.exec(code)?.[1];
  if (physical && !/^[a-z]$/.test(pressed)) return physical.toLowerCase();
  const digit = /^Digit(\d)$/.exec(code)?.[1];
  if (digit) return digit;
  if (code === 'Comma') return ',';
  if (code === 'BracketLeft') return '[';
  if (code === 'BracketRight') return ']';
  return KEY_ALIASES[pressed] ?? pressed;
}

export function shortcutOf(event: KeyPress): string | null {
  if (MODIFIER_KEYS.has(event.key.toLowerCase())) return null;
  return [event.ctrlKey || event.metaKey ? 'mod' : '', event.altKey ? 'alt' : '', event.shiftKey ? 'shift' : '', keyName(event)].filter(Boolean).join('+');
}

const isMac = () => /mac|iphone|ipad/i.test(navigator.platform);

export function shortcutLabel(shortcut: string): string {
  const names: Record<string, string> = isMac() ? { mod: '⌘', alt: '⌥', shift: '⇧' } : { mod: 'Ctrl', alt: 'Alt', shift: 'Shift' };
  return shortcut
    .split('+')
    .map((part) => names[part] ?? part.charAt(0).toUpperCase() + part.slice(1))
    .join(isMac() ? '' : '+');
}
