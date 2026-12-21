import { useState } from 'react';
import { useT } from '../../i18n';
import { findPage, useEditor } from '../../store/projectStore';
import { BehaviorPanel } from './BehaviorPanel';
import { ElementPanel } from './ElementPanel';
import { PagePanel, ProjectPanel } from './ProjectPanel';

type Tab = 'element' | 'behavior';

export function InspectorContent() {
  const t = useT();
  const [tab, setTab] = useState<Tab>('element');
  const selectedIds = useEditor((state) => state.selectedIds);
  const element = useEditor((state) =>
    state.selectedIds.length === 1 ? findPage(state.project, state.activePageId).elements.find((el) => el.id === state.selectedIds[0]) : undefined,
  );

  return (
    <>
      {element ? (
        <>
          <div role="tablist" className="flex gap-1 border-b border-ink-800 p-2">
            {(['element', 'behavior'] as const).map((candidate) => (
              <button
                key={candidate}
                type="button"
                role="tab"
                aria-selected={tab === candidate}
                data-testid={`tab-${candidate}`}
                onClick={() => setTab(candidate)}
                className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  tab === candidate ? 'bg-ink-800 text-ink-100' : 'text-ink-400 hover:text-ink-100'
                }`}
              >
                {t(candidate === 'element' ? 'inspector.element' : 'inspector.behavior')}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto" role="tabpanel">
            {tab === 'element' ? <ElementPanel key={element.id} element={element} /> : <BehaviorPanel key={element.id} element={element} />}
          </div>
        </>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <p className="border-b border-ink-800 px-4 py-3 text-sm text-ink-400">
            {selectedIds.length > 1 ? t('inspector.multiSelection', { n: selectedIds.length }) : t('inspector.noSelection')}
          </p>
          <PagePanel />
          <ProjectPanel />
        </div>
      )}
    </>
  );
}

export function Inspector() {
  const t = useT();
  return (
    <aside className="flex w-80 shrink-0 flex-col border-s border-ink-800 bg-ink-900" aria-label={t('inspector.element')} data-tour="inspector">
      <InspectorContent />
    </aside>
  );
}
