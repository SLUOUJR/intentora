import { useState } from 'react';
import { OLLAMA_DOWNLOAD_URL, RECOMMENDED_MODEL, findLocalModel } from '../../ai/assistant/localModel';
import { useAiSettings } from '../../ai/settings';
import { useLocaleStore, useT, type MessageKey } from '../../i18n';
import { useUi } from '../../store/uiStore';
import { Button } from '../controls';
import { icons } from '../icons';
import { assistantName, useAssistant } from './assistantStore';

export function BrainPanel() {
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  const [status, setStatus] = useState<MessageKey | null>(null);
  const [searching, setSearching] = useState(false);
  const { setShowBrain, setOpen } = useAssistant.getState();

  const connect = async () => {
    setSearching(true);
    setStatus(null);
    const found = await findLocalModel();
    setSearching(false);
    if (found.status !== 'ready') {
      setStatus(found.status === 'noModel' ? 'brain.noModel' : 'brain.notRunning');
      return;
    }
    useAiSettings.getState().save(found.settings);
    setShowBrain(false);
  };

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4 text-sm" data-testid="assistant-brain">
      <h3 className="font-semibold text-ink-100">{t('brain.title', { name: assistantName(locale) })}</h3>
      <p className="leading-relaxed text-ink-300">{t('brain.builtIn')}</p>

      <section className="flex flex-col gap-3 rounded-xl border border-ink-700 p-4">
        <h4 className="font-medium text-ink-100">{t('brain.local')}</h4>
        <p className="leading-relaxed text-ink-300">{t('brain.localBody')}</p>
        <ol className="flex list-decimal flex-col gap-2 ps-5 text-ink-200">
          <li>
            {t('brain.step1')}{' '}
            <a className="underline underline-offset-4" href={OLLAMA_DOWNLOAD_URL} target="_blank" rel="noopener noreferrer" dir="ltr">
              ollama.com/download
            </a>
          </li>
          <li>
            {t('brain.step2')}
            <code dir="ltr" className="mt-1.5 block rounded-md bg-ink-950 px-3 py-2 font-mono text-xs select-all">
              ollama pull {RECOMMENDED_MODEL}
            </code>
          </li>
          <li>{t('brain.step3')}</li>
        </ol>
        <Button variant="primary" onClick={() => void connect()} disabled={searching} testId="brain-find">
          {t(searching ? 'brain.finding' : 'brain.find')}
        </Button>
        <p role="status" className="text-xs leading-relaxed text-amber-400 empty:hidden">
          {status && t(status)}
        </p>
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-ink-700 p-4">
        <h4 className="font-medium text-ink-100">{t('brain.key')}</h4>
        <p className="leading-relaxed text-ink-300">{t('brain.keyBody')}</p>
        <Button
          variant="outline"
          onClick={() => {
            setOpen(false);
            useUi.getState().open('ai');
          }}
        >
          {icons.key}
          {t('ai.setUp')}
        </Button>
      </section>
      <Button onClick={() => setShowBrain(false)}>{t('brain.back')}</Button>
    </div>
  );
}
