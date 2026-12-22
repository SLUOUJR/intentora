import { useT } from '../i18n';
import { useEditor, type Tool } from '../store/projectStore';
import { useUi } from '../store/uiStore';
import { IconButton } from './controls';
import { icons } from './icons';
import { useCompactLayout } from './useCompactLayout';

const TOOLS = [
  { tool: 'select', icon: icons.select, label: 'tools.select' },
  { tool: 'rect', icon: icons.rect, label: 'tools.rect' },
  { tool: 'text', icon: icons.text, label: 'tools.text' },
  { tool: 'image', icon: icons.image, label: 'tools.image' },
  { tool: 'line', icon: icons.line, label: 'tools.line' },
] as const satisfies readonly { tool: Tool; icon: unknown; label: string }[];

function Divider() {
  return <span className="mx-1 h-6 w-px bg-ink-700 max-md:hidden" aria-hidden="true" />;
}

export function Toolbar() {
  const t = useT();
  const tool = useEditor((state) => state.tool);
  const selectionSize = useEditor((state) => state.selectedIds.length);
  const canUndo = useEditor((state) => state.history.past.length > 0);
  const canRedo = useEditor((state) => state.history.future.length > 0);
  const { setTool, groupSelected, ungroupSelected, duplicateSelected, deleteSelected, undo, redo } = useEditor.getState();
  const previewing = useUi((state) => state.previewing);
  const { setPreviewing, replayPreview } = useUi.getState();
  const compact = useCompactLayout();
  // Floats above the artboard on desktop and sits within thumb reach on phones.
  const placement = compact
    ? 'bottom-3 left-1/2 max-w-[calc(100%-1rem)] -translate-x-1/2 overflow-x-auto [&_button[aria-label]]:size-8'
    : 'top-4 left-1/2 -translate-x-1/2';

  if (previewing) {
    return (
      <div
        role="toolbar"
        aria-label={t('tools.label')}
        className={`absolute z-10 flex items-center gap-1 rounded-xl border border-signal/40 ${placement} bg-ink-850/90 p-1 shadow-2xl shadow-black/50 backdrop-blur`}
      >
        <IconButton label={t('preview.replay')} onClick={replayPreview} testId="preview-replay">
          {icons.replay}
        </IconButton>
        <button
          type="button"
          onClick={() => setPreviewing(false)}
          data-testid="preview-exit"
          className="flex h-9 items-center gap-2 rounded-lg bg-signal px-3 text-sm font-semibold text-ink-950 hover:brightness-110"
        >
          {icons.stop}
          {t('preview.exit')}
        </button>
      </div>
    );
  }

  return (
    <div
      role="toolbar"
      aria-label={t('tools.label')}
      data-tour="tools"
      className={`absolute z-10 flex items-center gap-0.5 rounded-xl border border-ink-700 bg-ink-850/90 p-1 shadow-2xl shadow-black/50 backdrop-blur ${placement}`}
    >
      {TOOLS.map((entry) => (
        <IconButton key={entry.tool} label={t(entry.label)} active={tool === entry.tool} onClick={() => setTool(entry.tool)} testId={`tool-${entry.tool}`}>
          {entry.icon}
        </IconButton>
      ))}
      <Divider />
      {!compact && (
        <>
          <IconButton label={t('tools.group')} onClick={groupSelected} disabled={selectionSize < 2}>
            {icons.group}
          </IconButton>
          <IconButton label={t('tools.ungroup')} onClick={ungroupSelected} disabled={selectionSize < 2}>
            {icons.ungroup}
          </IconButton>
        </>
      )}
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
      <Divider />
      <IconButton label={t('preview.enter')} onClick={() => setPreviewing(true)} testId="preview-enter">
        <span className="text-signal">{icons.play}</span>
      </IconButton>
    </div>
  );
}
