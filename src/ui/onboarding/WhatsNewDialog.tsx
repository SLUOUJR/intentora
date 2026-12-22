import { useT, type MessageKey } from '../../i18n';
import { useUi } from '../../store/uiStore';
import { Button } from '../controls';
import { icons } from '../icons';
import { Modal, ModalHeader } from '../Modal';

const HIGHLIGHTS: MessageKey[] = ['whatsNew.assistant', 'whatsNew.site', 'whatsNew.drawing', 'whatsNew.design', 'whatsNew.devices', 'whatsNew.studio', 'whatsNew.settings', 'whatsNew.accounts'];

export function WhatsNewDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const setTouring = useUi((state) => state.setTouring);
  return (
    <Modal labelledBy="whats-new-title" onClose={onClose} className="w-[min(520px,94vw)]" testId="whats-new">
      <ModalHeader id="whats-new-title" title={t('whatsNew.title', { version: __APP_VERSION__ })} icon={icons.gift} onClose={onClose} />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-5">
        <ul className="flex flex-col gap-3">
          {HIGHLIGHTS.map((key) => (
            <li key={key} className="flex gap-3 text-sm leading-relaxed text-ink-200">
              <span className="mt-0.5 text-emerald-400">{icons.check}</span>
              <span>{t(key)}</span>
            </li>
          ))}
        </ul>
      </div>
      <footer className="flex justify-end gap-2 border-t border-ink-800 px-5 py-3">
        <Button
          onClick={() => {
            onClose();
            setTouring(true);
          }}
          testId="whats-new-tour"
        >
          {icons.help}
          {t('whatsNew.startTour')}
        </Button>
        <Button variant="primary" onClick={onClose} testId="whats-new-close">
          {t('whatsNew.close')}
        </Button>
      </footer>
    </Modal>
  );
}
