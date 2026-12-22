import { useLayoutEffect } from 'react';
import { commandForShortcut } from '../commands/commands';
import { shortcutOf } from '../commands/shortcuts';
import { useSettings } from '../settings/store';
import { useEditor } from '../store/projectStore';
import { useUi } from '../store/uiStore';

// Second bindings people expect from other editors; they always work.
const FIXED_ALIASES: Record<string, string> = { 'mod+y': 'mod+shift+z', backspace: 'delete' };
const ARROWS: Record<string, [x: number, y: number]> = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
}

export function useShortcuts(enabled: boolean): void {
  // Runs before the editor is painted, so a key pressed as soon as it appears is not lost.
  useLayoutEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return;
      const { shortcuts, canvas } = useSettings.getState().settings;
      const pressed = shortcutOf(event);
      if (!pressed) return;
      const command = commandForShortcut(pressed, shortcuts) ?? defaultAlias(pressed);
      if (isTyping(event.target) && command?.id !== 'view.commands') return;

      const editor = useEditor.getState();
      const ui = useUi.getState();
      if (ui.previewing && !command?.worksInPreview) {
        if (pressed === 'esc') ui.setPreviewing(false);
        return;
      }
      if (command) {
        event.preventDefault();
        command.run();
        return;
      }
      if (pressed === 'esc') {
        editor.select([]);
        editor.setTool('select');
        return;
      }
      const arrow = ARROWS[event.key.toLowerCase()];
      if (arrow && editor.selectedIds.length > 0) {
        event.preventDefault();
        const step = event.shiftKey ? canvas.nudgeLarge : canvas.nudge;
        editor.moveElements(editor.selectedIds, arrow[0] * step, arrow[1] * step);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}

function defaultAlias(pressed: string) {
  const original = FIXED_ALIASES[pressed];
  return original ? commandForShortcut(original, {}) : undefined;
}
