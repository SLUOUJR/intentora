import { useT } from '../i18n';
import { useEditor, type Tool } from '../store/projectStore';
import { IconButton } from './controls';
import { icons } from './icons';

const TOOLS = [
  { tool: 'select', icon: icons.select, label: 'tools.select' },
  { tool: 'rect', icon: icons.rect, label: 'tools.rect' },
  { tool: 'text', icon: icons.text, label: 'tools.text' },
  { tool: 'image', icon: icons.image, label: 'tools.image' },
  { tool: 'line', icon: icons.line, label: 'tools.line' },
] as const satisfies readonly { tool: Tool; icon: unknown; label: string }[];

function Divider() {
  return <span className="mx-1 h-6 w-px bg-ink-700" aria-hidden="true" />;
}

export function Toolbar() {
  const t = useT();
  const tool = useEditor((state) => state.tool);
  const selectionSize = useEditor((state) => state.selectedIds.length);
  const canUndo = useEditor((state) => state.history.past.length > 0);
  const canRedo = useEditor((state) => state.history.future.length > 0);
  const { setTool, groupSelected, ungroupSelected, duplicateSelected, deleteSelected, undo, redo } = useEditor.getState();

  return (
    <div
      role="toolbar"
      aria-label={t('tools.label')}
      className="absolute top-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-0.5 rounded-xl border border-ink-700 bg-ink-850/90 p-1 shadow-2xl shadow-black/50 backdrop-blur"
    >
      {TOOLS.map((entry) => (
        <IconButton key={entry.tool} label={t(entry.label)} active={tool === entry.tool} onClick={() => setTool(entry.tool)} testId={`tool-${entry.tool}`}>
          {entry.icon}
        </IconButton>
      ))}
      <Divider />
      <IconButton label={t('tools.group')} onClick={groupSelected} disabled={selectionSize < 2}>
        {icons.group}
      </IconButton>
      <IconButton label={t('tools.ungroup')} onClick={ungroupSelected} disabled={selectionSize < 2}>
        {icons.ungroup}
      </IconButton>
      <IconButton label={t('tools.duplicate')} onClick={duplicateSelected} disabled={selectionSize === 0}>
        {icons.duplicate}
      </IconButton>
      <IconButton label={t('tools.delete')} onClick={deleteSelected} disabled={selectionSize === 0} testId="delete">
        {icons.trash}
      </IconButton>
      <Divider />
      <IconButton label={t('tools.undo')} onClick={undo} disabled={!canUndo}>
        <span className="rtl:-scale-x-100">{icons.undo}</span>
      </IconButton>
      <IconButton label={t('tools.redo')} onClick={redo} disabled={!canRedo}>
        <span className="rtl:-scale-x-100">{icons.redo}</span>
      </IconButton>
    </div>
  );
}
