import type { ReactNode } from 'react';
import { useT, type MessageKey } from '../../i18n';
import { useEditor } from '../../store/projectStore';
import { useUi, type MobileSheet } from '../../store/uiStore';
import { InspectorContent } from '../inspector/Inspector';
import { icons } from '../icons';
import { LayersPanel, PagesPanel } from '../Sidebar';
import { Sheet } from './Sheet';

const TABS: { sheet: MobileSheet; label: MessageKey; icon: ReactNode }[] = [
  { sheet: 'pages', label: 'mobile.pages', icon: icons.file },
  { sheet: 'layers', label: 'mobile.layers', icon: icons.layers },
  { sheet: 'edit', label: 'mobile.edit', icon: icons.pencil },
];

export function MobileNav() {
  const t = useT();
  const sheet = useUi((state) => state.sheet);
  const setSheet = useUi((state) => state.setSheet);
  const hasSelection = useEditor((state) => state.selectedIds.length > 0);

  return (
    <nav className="relative z-40 flex h-16 shrink-0 items-stretch border-t border-ink-800 bg-ink-900 pb-[env(safe-area-inset-bottom)]" aria-label={t('mobile.panels')} data-tour="mobileNav">
      {TABS.map((tab) => {
        const active = sheet === tab.sheet;
        return (
          <button
            key={tab.sheet}
            type="button"
            aria-pressed={active}
            data-testid={`sheet-${tab.sheet}`}
            onClick={() => setSheet(active ? null : tab.sheet)}
            className={`relative flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${active ? 'text-signal' : 'text-ink-300'}`}
          >
            {tab.icon}
            {t(tab.label)}
            {tab.sheet === 'edit' && hasSelection && !active && <span className="absolute top-2.5 size-1.5 translate-x-3 rounded-full bg-signal rtl:-translate-x-3" aria-hidden="true" />}
          </button>
        );
      })}
    </nav>
  );
}

export function MobileSheets() {
  const t = useT();
  const sheet = useUi((state) => state.sheet);
  const setSheet = useUi((state) => state.setSheet);
  const close = () => setSheet(null);

  if (sheet === 'pages') {
    return (
      <Sheet title={t('mobile.pages')} onClose={close} testId="sheet-panel-pages">
        <PagesPanel />
      </Sheet>
    );
  }
  if (sheet === 'layers') {
    return (
      <Sheet title={t('mobile.layers')} onClose={close} testId="sheet-panel-layers">
        <LayersPanel />
      </Sheet>
    );
  }
  if (sheet === 'edit') {
    return (
      <Sheet title={t('mobile.edit')} onClose={close} testId="sheet-panel-edit">
        <InspectorContent />
      </Sheet>
    );
  }
  return null;
}
