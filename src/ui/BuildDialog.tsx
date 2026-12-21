import { useEffect, useState } from 'react';
import { PROVIDERS } from '../ai/providers';
import { isConfigured, useAiSettings } from '../ai/settings';
import { buildSite } from '../ai/tasks';
import { useAiTask } from '../ai/useAiTask';
import { useT } from '../i18n';
import { downloadText, fileSlug } from '../persistence/projectFile';
import { useEditor } from '../store/projectStore';
import { useUi } from '../store/uiStore';
import { copyText } from './clipboard';
import { Button } from './controls';
import { icons } from './icons';
import { Modal } from './Modal';
import { sandboxDocument } from './sandbox';

const COPIED_FEEDBACK_MS = 1600;

function useElapsedSeconds(running: boolean): number {
  const [seconds, setSeconds] = useState(0);
  const [wasRunning, setWasRunning] = useState(running);
  if (running !== wasRunning) {
    setWasRunning(running);
    setSeconds(0);
  }
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [running]);
  return seconds;
}

export function BuildDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const project = useEditor((state) => state.project);
  const settings = useAiSettings((state) => state.settings);
  const aiReady = isConfigured(settings);
  const { openAiSetup, setBuild } = useUi.getState();
  const build = useUi((state) => state.build);
  const task = useAiTask();
  const elapsed = useElapsedSeconds(task.running);
  const [view, setView] = useState<'preview' | 'code'>('preview');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const start = async () => {
    if (!aiReady) {
      openAiSetup();
      return;
    }
    const current = useAiSettings.getState().settings;
    const html = await task.run((signal) => buildSite(current, useEditor.getState().project, signal));
    if (html) {
      setBuild({ html, model: `${PROVIDERS[current.providerId].label} · ${current.model}` });
      setView('preview');
    }
  };

  return (
    <Modal labelledBy="build-title" onClose={onClose} className="h-[min(900px,94vh)] w-[min(1200px,96vw)]" testId="build-dialog">
      <header className="flex flex-wrap items-center gap-3 border-b border-ink-800 px-5 py-4">
        <div className="me-auto min-w-0">
          <h2 id="build-title" className="flex items-center gap-2 text-base font-semibold">
            <span className="text-signal">{icons.hammer}</span>
            {t('build.title')}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-ink-400">{t('build.intro')}</p>
        </div>
        {build && (
          <div className="flex items-center gap-1 rounded-lg border border-ink-700 p-0.5" role="radiogroup" aria-label={t('build.title')}>
            {(['preview', 'code'] as const).map((candidate) => (
              <button
                key={candidate}
                type="button"
                role="radio"
                aria-checked={view === candidate}
                onClick={() => setView(candidate)}
                className={`rounded-md px-3 py-1.5 text-sm transition-colors ${view === candidate ? 'bg-ink-100 text-ink-950' : 'text-ink-300 hover:text-ink-100'}`}
              >
                {t(candidate === 'preview' ? 'build.preview' : 'build.code')}
              </button>
            ))}
          </div>
        )}
      </header>

      <div className="relative min-h-0 flex-1 bg-ink-950">
        {build ? (
          view === 'preview' ? (
            <iframe title={t('build.preview')} sandbox="allow-scripts" srcDoc={sandboxDocument(build.html)} className="h-full w-full border-0 bg-white" data-testid="build-preview" />
          ) : (
            <pre dir="ltr" className="h-full overflow-auto px-6 py-5 font-mono text-[12px] leading-relaxed whitespace-pre-wrap text-ink-200" data-testid="build-code">
              {build.html}
            </pre>
          )
        ) : (
          <div className="grid h-full place-items-center px-6 text-center">
            <div className="flex max-w-md flex-col items-center gap-4">
              <span className="grid size-14 place-items-center rounded-2xl bg-ink-800 text-signal">{icons.hammer}</span>
              <p className="text-sm text-ink-300">{task.running ? t('build.building', { seconds: elapsed }) : t('build.empty')}</p>
              {aiReady && !task.running && <p className="text-xs text-ink-500">{t('build.model', { provider: PROVIDERS[settings.providerId].label, model: settings.model })}</p>}
            </div>
          </div>
        )}
      </div>

      <footer className="flex flex-wrap items-center gap-2 border-t border-ink-800 px-5 py-3">
        <p className="me-auto min-w-0 flex-1 basis-60 text-xs text-ink-500">{build ? `${build.model} · ${t('build.sandbox')}` : t('build.sandbox')}</p>
        {task.state.status === 'error' && <p className="text-xs text-red-400">{t(task.state.message)}</p>}
        {task.running ? (
          <Button onClick={task.cancel}>
            {t('build.building', { seconds: elapsed })} · {t('prompt.cancel')}
          </Button>
        ) : (
          <Button variant={build ? 'outline' : 'primary'} onClick={() => void start()} testId="build-start">
            {icons.hammer}
            {!aiReady ? t('ai.setUp') : build ? t('build.again') : t('build.start')}
          </Button>
        )}
        {build && (
          <>
            <Button variant="outline" onClick={() => downloadText(`${fileSlug(project.name)}.html`, build.html, 'text/html')}>
              {icons.download}
              {t('build.download')}
            </Button>
            <Button variant="primary" onClick={() => void copyText(build.html).then(setCopied)} testId="build-copy">
              {copied ? icons.check : icons.copy}
              {copied ? t('prompt.copied') : t('build.copy')}
            </Button>
          </>
        )}
        <Button onClick={onClose}>{t('prompt.close')}</Button>
      </footer>
    </Modal>
  );
}
