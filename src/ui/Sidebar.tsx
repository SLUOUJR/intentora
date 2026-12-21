import { useT } from '../i18n';
import { elementLabel } from '../prompt/describe';
import { findPage, useEditor } from '../store/projectStore';
import { icons } from './icons';

export function PagesPanel() {
  const t = useT();
  const pages = useEditor((state) => state.project.pages);
  const activePageId = useEditor((state) => state.activePageId);
  const { setActivePage, addPage } = useEditor.getState();

  return (
    <section className="border-b border-ink-800 p-3">
      <div className="mb-2 flex items-center justify-between px-1">
        <h2 className="text-[11px] font-semibold tracking-[0.08em] text-ink-400 uppercase">{t('pages.title')}</h2>
        <button
          type="button"
          className="grid size-7 place-items-center rounded-md text-ink-300 hover:bg-ink-800 hover:text-ink-100"
          title={t('pages.add')}
          aria-label={t('pages.add')}
          data-testid="add-page"
          onClick={() => addPage(t('pages.newName', { n: pages.length + 1 }))}
        >
          {icons.plus}
        </button>
      </div>
      <ul className="flex flex-col gap-0.5">
        {pages.map((page) => (
          <li key={page.id}>
            <button
              type="button"
              onClick={() => setActivePage(page.id)}
              aria-current={page.id === activePageId ? 'page' : undefined}
              className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-start text-sm transition-colors ${
                page.id === activePageId ? 'bg-ink-800 text-ink-100' : 'text-ink-300 hover:bg-ink-850 hover:text-ink-100'
              }`}
            >
              <span className="text-ink-400">{icons.file}</span>
              <span className="min-w-0 flex-1 truncate" dir="auto">
                {page.name}
              </span>
              <span dir="ltr" className="truncate font-mono text-[11px] text-ink-500">
                {page.path}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function LayersPanel() {
  const t = useT();
  const project = useEditor((state) => state.project);
  const activePageId = useEditor((state) => state.activePageId);
  const viewport = useEditor((state) => state.viewport);
  const selectedIds = useEditor((state) => state.selectedIds);
  const { select, reorder } = useEditor.getState();
  const page = findPage(project, activePageId);
  // Topmost layer first, as in every design tool.
  const layers = [...page.elements].reverse();

  return (
    <section className="flex min-h-0 flex-1 flex-col p-3">
      <h2 className="mb-2 px-1 text-[11px] font-semibold tracking-[0.08em] text-ink-400 uppercase">{t('layers.title')}</h2>
      {layers.length === 0 ? (
        <p className="px-1 text-sm text-ink-500">{t('layers.empty')}</p>
      ) : (
        <ul className="-mx-1 flex min-h-0 flex-col gap-0.5 overflow-y-auto px-1" data-testid="layers">
          {layers.map((element) => {
            const selected = selectedIds.includes(element.id);
            const hidden = !element.frames[viewport];
            return (
              <li key={element.id} className="group flex items-center">
                <button
                  type="button"
                  onClick={(event) => select([element.id], event.shiftKey)}
                  className={`flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-start text-sm transition-colors ${
                    selected ? 'bg-ink-100 text-ink-950' : 'text-ink-300 hover:bg-ink-850 hover:text-ink-100'
                  } ${hidden ? 'opacity-50' : ''}`}
                  title={hidden ? t('canvas.hiddenHere') : undefined}
                >
                  {element.groupId && <span className={`size-1.5 shrink-0 rounded-full ${selected ? 'bg-ink-950' : 'bg-ink-400'}`} title={t('layers.grouped')} />}
                  <span className="min-w-0 flex-1 truncate" dir="auto">
                    {element.name.trim() || element.text.trim() || t(`component.${element.component}`)}
                  </span>
                  <span className={`shrink-0 text-[10px] tracking-wide uppercase ${selected ? 'text-ink-700' : 'text-ink-500'}`}>
                    {t(`component.${element.component}`)}
                  </span>
                  {hidden && <span className="shrink-0">{icons.eyeOff}</span>}
                </button>
                <span className="flex opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                  <button type="button" className="rounded p-1 text-ink-400 hover:text-ink-100" aria-label={`${t('layers.forward')}: ${elementLabel(element)}`} title={t('layers.forward')} onClick={() => reorder(element.id, 'forward')}>
                    {icons.chevronUp}
                  </button>
                  <button type="button" className="rounded p-1 text-ink-400 hover:text-ink-100" aria-label={`${t('layers.backward')}: ${elementLabel(element)}`} title={t('layers.backward')} onClick={() => reorder(element.id, 'backward')}>
                    {icons.chevronDown}
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function Sidebar() {
  return (
    <aside className="flex w-64 shrink-0 flex-col border-e border-ink-800 bg-ink-900">
      <div data-tour="pages">
        <PagesPanel />
      </div>
      <div data-tour="layers" className="flex min-h-0 flex-1 flex-col">
        <LayersPanel />
      </div>
    </aside>
  );
}
