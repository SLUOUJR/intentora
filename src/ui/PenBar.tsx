import type { ReactNode } from 'react';
import { useLocaleStore, useT } from '../i18n';
import { INK_COLORS, INK_WIDTHS, type InkWidth } from '../sketch/pen';
import { useActivePage, useEditor, type InkTool } from '../store/projectStore';
import { useUi } from '../store/uiStore';
import { assistantName, useAssistant } from './assistant/assistantStore';
import { IconButton } from './controls';
import { icons } from './icons';

const INK_TOOLS = [
  { tool: 'pen', icon: icons.pen, label: 'tools.pen' },
  { tool: 'note', icon: icons.note, label: 'tools.note' },
  { tool: 'eraser', icon: icons.eraser, label: 'tools.eraser' },
] as const satisfies readonly { tool: InkTool; icon: ReactNode; label: string }[];

const WIDTH_NAMES = Object.keys(INK_WIDTHS) as InkWidth[];
const swatchClass = 'grid h-9 min-w-7 flex-1 place-items-center rounded-lg md:min-w-8 md:flex-none';

function Divider() {
  return <span className="mx-1 h-6 w-px shrink-0 bg-ink-700 max-md:hidden" aria-hidden="true" />;
}

export function PenBar({ compact }: { compact: boolean }) {
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  const tool = useEditor((state) => state.tool);
  const viewport = useEditor((state) => state.viewport);
  const canUndo = useEditor((state) => state.history.past.length > 0);
  const canRedo = useEditor((state) => state.history.future.length > 0);
  const { setTool, undo, redo, clearSketch, setViewport } = useEditor.getState();
  const { sketch } = useActivePage();
  const penColor = useUi((state) => state.penColor);
  const penWidth = useUi((state) => state.penWidth);
  const { setPen } = useUi.getState();
  const isEmpty = sketch[viewport].length === 0;
  const other = viewport === 'desktop' ? 'mobile' : 'desktop';

  const pickPen = (pen: Parameters<typeof setPen>[0]) => {
    setPen(pen);
    if (tool === 'eraser') setTool('pen');
  };

  return (
    <div className={`absolute z-10 flex flex-col items-center gap-2 ${compact ? 'inset-x-2 bottom-3 mx-auto max-w-md flex-col-reverse' : 'top-4 left-1/2 max-w-[calc(100%-1rem)] -translate-x-1/2'}`}>
      <div role="toolbar" aria-label={t('pen.label')} data-testid="pen-bar" className="glass-strong flex w-full flex-wrap items-center gap-0.5 rounded-2xl p-1 md:w-max md:max-w-full md:justify-center">
        {INK_TOOLS.map((entry) => (
          <IconButton key={entry.tool} label={t(entry.label)} active={tool === entry.tool} onClick={() => setTool(entry.tool)} testId={`tool-${entry.tool}`}>
            {entry.icon}
          </IconButton>
        ))}
        <Divider />
        <IconButton label={t('tools.undo')} onClick={undo} disabled={!canUndo}>
          <span className="rtl:-scale-x-100">{icons.undo}</span>
        </IconButton>
        <IconButton label={t('tools.redo')} onClick={redo} disabled={!canRedo}>
          <span className="rtl:-scale-x-100">{icons.redo}</span>
        </IconButton>
        <IconButton label={t('pen.clear')} onClick={clearSketch} disabled={isEmpty} testId="pen-clear">
          {icons.trash}
        </IconButton>
        <Divider />
        <button type="button" onClick={() => setTool('select')} data-testid="pen-done" className="ms-auto flex h-9 items-center gap-1.5 rounded-[10px] px-3 text-sm font-semibold text-ink-100 hover:bg-ink-700 md:order-last md:ms-0">
          {icons.check}
          {t('pen.done')}
        </button>
        <div role="radiogroup" aria-label={t('pen.label')} className="flex items-center max-md:basis-full">
          {INK_COLORS.map((color, index) => (
            <button key={color} type="button" role="radio" aria-checked={penColor === color} aria-label={t('pen.color', { n: index + 1 })} onClick={() => pickPen({ penColor: color })} className={swatchClass} data-testid={`pen-color-${index + 1}`}>
              <span className={`size-5 rounded-full border border-white/30 ${penColor === color ? 'outline-2 outline-offset-2 outline-signal' : ''}`} style={{ background: color }} />
            </button>
          ))}
          <Divider />
          {WIDTH_NAMES.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={penWidth === INK_WIDTHS[name]}
              aria-label={t(`pen.width.${name}`)}
              title={t(`pen.width.${name}`)}
              onClick={() => pickPen({ penWidth: INK_WIDTHS[name] })}
              className={`${swatchClass} ${penWidth === INK_WIDTHS[name] ? 'lit' : 'text-ink-300 hover:bg-ink-700'}`}
            >
              <span className="w-4 rounded-full bg-current" style={{ height: INK_WIDTHS[name] }} />
            </button>
          ))}
        </div>
      </div>
      {!isEmpty && (
        <button type="button" onClick={() => useAssistant.getState().explainDrawing()} data-testid="pen-explain" className="foil flex h-9 items-center gap-2 rounded-full px-4 text-sm font-semibold shadow-lg">
          {icons.sparkle}
          {t('pen.explain', { name: assistantName(locale) })}
        </button>
      )}
      {isEmpty && sketch[other].length > 0 && (
        <button type="button" onClick={() => setViewport(other)} data-testid="pen-elsewhere" className="glass-strong rounded-full px-4 py-2 text-[13px] text-ink-100">
          {t(`pen.elsewhere.${other}`)}
        </button>
      )}
    </div>
  );
}
