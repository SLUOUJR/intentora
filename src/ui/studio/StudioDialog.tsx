import type { ReactNode } from 'react';
import { useT } from '../../i18n';
import { STUDIO_TABS, useUi, type StudioTab } from '../../store/uiStore';
import { icons } from '../icons';
import { Modal, ModalHeader } from '../Modal';
import { BlocksTab } from './BlocksTab';
import { ColorsTab } from './ColorsTab';
import { MirrorTab } from './MirrorTab';
import { MotionTab } from './MotionTab';
import { VersionsTab } from './VersionsTab';

const TAB_ICON: Record<StudioTab, ReactNode> = {
  blocks: icons.layers,
  motion: icons.play,
  colors: icons.pencil,
  mirror: icons.globe,
  versions: icons.replay,
};

export function StudioDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const tab = useUi((state) => state.studioTab);
  const openStudio = useUi((state) => state.openStudio);

  return (
    <Modal labelledBy="studio-title" onClose={onClose} className="h-[min(860px,92vh)] w-[min(1160px,95vw)]" testId="studio-dialog">
      <ModalHeader id="studio-title" title={t('studio.title')} description={t(`studio.${tab}Hint`)} icon={icons.bolt} onClose={onClose} />
      <div className="flex min-h-0 flex-1 max-md:flex-col">
        <nav aria-label={t('studio.title')} className="flex shrink-0 gap-1 border-ink-800 p-3 max-md:overflow-x-auto max-md:border-b md:w-48 md:flex-col md:border-e">
          {STUDIO_TABS.map((value) => (
            <button
              key={value}
              type="button"
              aria-current={tab === value ? 'page' : undefined}
              data-testid={`studio-tab-${value}`}
              onClick={() => openStudio(value)}
              className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-start text-sm transition-colors ${tab === value ? 'bg-ink-800 text-ink-100' : 'text-ink-400 hover:bg-ink-850 hover:text-ink-100'}`}
            >
              <span className={tab === value ? 'text-signal' : ''}>{TAB_ICON[value]}</span>
              {t(`studio.${value}`)}
            </button>
          ))}
        </nav>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {tab === 'blocks' && <BlocksTab onDone={onClose} />}
          {tab === 'motion' && <MotionTab />}
          {tab === 'colors' && <ColorsTab onDone={onClose} />}
          {tab === 'mirror' && <MirrorTab onDone={onClose} />}
          {tab === 'versions' && <VersionsTab onDone={onClose} />}
        </div>
      </div>
    </Modal>
  );
}
