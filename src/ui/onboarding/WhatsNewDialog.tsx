import { useT, type MessageKey } from '../../i18n';
import { useUi } from '../../store/uiStore';
import { Button } from '../controls';
import { icons } from '../icons';
import { Modal, ModalHeader } from '../Modal';

// The AGPL asks network services to offer their source: a modified version must point this at its own code.
const SOURCE_URL = 'https://github.com/SLUOUJR/intentora';

const HIGHLIGHTS: MessageKey[] = ['whatsNew.twoFactor', 'whatsNew.sessions', 'whatsNew.ownership', 'whatsNew.release', 'whatsNew.pen', 'whatsNew.export'];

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
        <p className="mt-5 text-xs text-ink-400">
          <bdi>© SLUOUJR</bdi>
          {' · '}
          <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-ink-100" data-testid="source-link">
            {t('whatsNew.source')}
          </a>
        </p>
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
