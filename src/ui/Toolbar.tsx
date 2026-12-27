import { useT } from '../i18n';
import { isInkTool, useEditor, type Tool } from '../store/projectStore';
import { useUi } from '../store/uiStore';
import { IconButton } from './controls';
import { icons } from './icons';
import { PenBar } from './PenBar';
import { useCompactLayout } from './useCompactLayout';

const TOOLS = [
  { tool: 'select', icon: icons.select, label: 'tools.select' },
  { tool: 'rect', icon: icons.rect, label: 'tools.rect' },
  { tool: 'circle', icon: icons.circle, label: 'tools.circle' },
  { tool: 'text', icon: icons.text, label: 'tools.text' },
  { tool: 'image', icon: icons.image, label: 'tools.image' },
  { tool: 'line', icon: icons.line, label: 'tools.line' },
] as const satisfies readonly { tool: Tool; icon: unknown; label: string }[];

function Divider() {
  return <span className="mx-1 h-6 w-px bg-ink-700 max-md:hidden @max-[34rem]:hidden" aria-hidden="true" />;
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
    ? 'inset-x-2 bottom-3 mx-auto max-w-sm justify-between [&_button[aria-label]]:h-9 [&_button[aria-label]]:w-auto [&_button[aria-label]]:min-w-0 [&_button[aria-label]]:max-w-9 [&_button[aria-label]]:flex-1'
    : 'top-4 left-1/2 w-max -translate-x-1/2';

  if (previewing) {
    return (
      <div
        role="toolbar"
        aria-label={t('tools.label')}
        className={`glass-strong absolute z-10 flex items-center gap-1 rounded-2xl p-1 ${placement}`}
      >
        <IconButton label={t('preview.replay')} onClick={replayPreview} testId="preview-replay">
          {icons.replay}
        </IconButton>
        <button
          type="button"
          onClick={() => setPreviewing(false)}
          data-testid="preview-exit"
          className="flex h-9 items-center gap-2 rounded-[10px] foil px-3 text-sm font-semibold"
        >
          {icons.stop}
          {t('preview.exit')}
        </button>
        {!compact && <span className="px-3 text-xs whitespace-nowrap text-ink-200">{t('preview.hint')}</span>}
      </div>
    );
  }

  if (isInkTool(tool)) return <PenBar compact={compact} />;

  const penButton = (
    <button
      type="button"
      onClick={() => {
        setTool('pen');
        useUi.getState().setSketchVisible(true);
      }}
      title={t('tools.pen')}
      data-testid="tool-pen"
      data-tour="pen"
      className={`flex items-center gap-2 text-sm font-semibold text-ink-100 ${
        compact ? 'glass-strong !absolute end-3 bottom-20 z-10 h-12 rounded-full px-4' : 'h-9 rounded-[10px] bg-ink-700 px-3 hover:bg-ink-600'
      }`}
    >
      <span className="text-signal">{icons.pen}</span>
      {t('pen.draw')}
    </button>
  );

  return (
    <>
    {compact && penButton}
    <div
      role="toolbar"
      aria-label={t('tools.label')}
      data-tour="tools"
      className={`glass-strong absolute z-10 flex items-center gap-0.5 rounded-2xl p-1 ${placement}`}
    >
      {TOOLS.map((entry) => (
        <IconButton key={entry.tool} label={t(entry.label)} active={tool === entry.tool} onClick={() => setTool(entry.tool)} testId={`tool-${entry.tool}`}>
          {entry.icon}
        </IconButton>
      ))}
      {!compact && penButton}
      <Divider />
      {!compact && (
        // Grouping also has shortcuts, so it gives way first in a narrow window.
        <span className="contents @max-[34rem]:hidden">
          <IconButton label={t('tools.group')} onClick={groupSelected} disabled={selectionSize < 2}>
            {icons.group}
          </IconButton>
          <IconButton label={t('tools.ungroup')} onClick={ungroupSelected} disabled={selectionSize < 2}>
            {icons.ungroup}
          </IconButton>
        </span>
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
    </>
  );
}
