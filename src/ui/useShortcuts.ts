import { useEffect } from 'react';
import { useEditor, type Tool } from '../store/projectStore';
import { useUi } from '../store/uiStore';

const TOOL_KEYS: Record<string, Tool> = { v: 'select', r: 'rect', t: 'text', i: 'image', l: 'line' };
const NUDGE = 1;
const NUDGE_LARGE = 10;

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
}

export function useShortcuts(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTyping(event.target) || document.querySelector('dialog[open]')) return;
      const editor = useEditor.getState();
      const ui = useUi.getState();
      const key = event.key.toLowerCase();
      const command = event.ctrlKey || event.metaKey;

      if (!command && !event.altKey && key === 'p') {
        ui.setPreviewing(!ui.previewing);
        return;
      }
      if (ui.previewing) {
        if (key === 'escape') ui.setPreviewing(false);
        return;
      }

      if (command && key === 'z') {
        event.preventDefault();
        if (event.shiftKey) editor.redo();
        else editor.undo();
      } else if (command && key === 'y') {
        event.preventDefault();
        editor.redo();
      } else if (command && key === 'd') {
        event.preventDefault();
        editor.duplicateSelected();
      } else if (command && key === 'g') {
        event.preventDefault();
        if (event.shiftKey) editor.ungroupSelected();
        else editor.groupSelected();
      } else if (command && key === 'a') {
        event.preventDefault();
        const page = editor.project.pages.find((candidate) => candidate.id === editor.activePageId);
        editor.select(page?.elements.filter((element) => element.frames[editor.viewport]).map((element) => element.id) ?? []);
      } else if (key === 'delete' || key === 'backspace') {
        editor.deleteSelected();
      } else if (key === 'escape') {
        editor.select([]);
        editor.setTool('select');
      } else if (key.startsWith('arrow') && editor.selectedIds.length > 0) {
        event.preventDefault();
        const step = event.shiftKey ? NUDGE_LARGE : NUDGE;
        const dx = key === 'arrowleft' ? -step : key === 'arrowright' ? step : 0;
        const dy = key === 'arrowup' ? -step : key === 'arrowdown' ? step : 0;
        editor.moveElements(editor.selectedIds, dx, dy);
      } else if (!command && !event.altKey && TOOL_KEYS[key]) {
        editor.setTool(TOOL_KEYS[key]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}
