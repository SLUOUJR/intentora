import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { PROVIDERS } from '../ai/providers';
import { isConfigured, useAiSettings } from '../ai/settings';
import { buildSite } from '../ai/tasks';
import { useAiTask } from '../ai/useAiTask';
import { useT } from '../i18n';
import { downloadBlob, downloadText, fileSlug } from '../persistence/projectFile';
import { compileSite, compileSiteFiles } from '../site/compile';
import { zipFiles } from '../site/zip';
import { encodeSketches } from '../sketch/picture';
import { useEditor } from '../store/projectStore';
import { useUi } from '../store/uiStore';
import { copyText } from './clipboard';
import { Button } from './controls';
import { icons } from './icons';
import { Modal, ModalFooter, ModalHeader } from './Modal';
import { SiteFrame, type Device } from './site/SiteFrame';
import { isCompactViewport } from './useCompactLayout';

const COPIED_FEEDBACK_MS = 1600;

type Source = 'live' | 'ai';
type View = 'preview' | 'code';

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

function Switch<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string; icon?: ReactNode }[]; onChange: (value: T) => void }) {
  return (
    <div className="flex items-center gap-1 rounded-lg border border-ink-700 p-0.5" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          aria-label={option.label}
          title={option.icon ? option.label : undefined}
          onClick={() => onChange(option.value)}
          className={`rounded-md px-3 py-1.5 text-sm transition-colors ${value === option.value ? 'lit' : 'text-ink-300 hover:text-ink-100'}`}
        >
          {option.icon ?? option.label}
        </button>
      ))}
    </div>
  );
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
  const [source, setSource] = useState<Source>('live');
  const [view, setView] = useState<View>('preview');
  const [device, setDevice] = useState<Device>(() => (isCompactViewport() ? 'mobile' : useEditor.getState().viewport));
  const [route, setRoute] = useState<string | null>(null);
  const [run, setRun] = useState(0);
  const [copied, setCopied] = useState(false);

  const live = useMemo(() => ({ shown: compileSite(project, { bridge: true }), exported: compileSite(project).html }), [project]);
  const isLive = source === 'live';
  const html = isLive ? live.exported : (build?.html ?? null);
  const shownHtml = isLive ? live.shown.html : html;
  const { notes } = live.shown;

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
    const built = await task.run(async (signal) => {
      const design = useEditor.getState().project;
      return buildSite(current, design, await encodeSketches(design), signal);
    });
    if (built) {
      setBuild({ html: built, model: `${PROVIDERS[current.providerId].label} · ${current.model}` });
      setView('preview');
    }
  };

  const status = isLive ? (
    notes.length > 0 ? (
      <details data-testid="site-notes">
        <summary className="cursor-pointer">{t('site.notes', { n: notes.length })}</summary>
        <ul className="mt-2 flex max-h-32 flex-col gap-1 overflow-y-auto">
          {notes.map((note, index) => (
            <li key={index}>{t(`site.note.${note.code}`, { name: note.name })}</li>
          ))}
        </ul>
      </details>
    ) : null
  ) : task.state.status === 'error' ? (
    <span className="text-red-400">{t(task.state.message)}</span>
  ) : build ? (
    `${build.model} · ${t('build.sandbox')}`
  ) : (
    t('build.sandbox')
  );

  return (
    <Modal labelledBy="build-title" onClose={onClose} className="h-[min(960px,96vh)] w-[min(1500px,97vw)]" testId="build-dialog">
      <ModalHeader id="build-title" title={t('site.title')} description={isLive ? t('site.intro') : t('build.intro')} icon={icons.play} onClose={onClose}>
        <Switch
          label={t('site.source')}
          value={source}
          onChange={setSource}
          options={[
            { value: 'live', label: t('site.live') },
            { value: 'ai', label: t('site.ai') },
          ]}
        />
        {html && (
          <>
            <Switch
              label={t('site.title')}
              value={view}
              onChange={setView}
              options={[
                { value: 'preview', label: t('build.preview') },
                { value: 'code', label: t('build.code') },
              ]}
            />
            {view === 'preview' && (
              <div className="contents max-md:hidden">
                <Switch
                  label={t('site.device')}
                  value={device}
                  onChange={setDevice}
                  options={[
                    { value: 'desktop', label: t('topbar.desktop'), icon: icons.desktop },
                    { value: 'tablet', label: t('site.tablet'), icon: <span className="block h-4 w-5 rounded-[3px] border-[1.5px] border-current" aria-hidden="true" /> },
                    { value: 'mobile', label: t('topbar.mobile'), icon: icons.mobile },
                  ]}
                />
              </div>
            )}
            {view === 'preview' && isLive && (
              <select value={route ?? project.pages[0]?.path} onChange={(event) => setRoute(event.target.value)} aria-label={t('site.address')} data-testid="site-route" className="h-9 max-w-60 rounded-lg border border-ink-700 bg-ink-900 px-3 text-sm text-ink-100">
                {project.pages.map((page) => (
                  <option key={page.id} value={page.path}>
                    {page.name}
                  </option>
                ))}
              </select>
            )}
            {view === 'preview' && (
              <Button onClick={() => setRun(run + 1)}>
                {icons.replay}
                <span className="sr-only">{t('site.reload')}</span>
              </Button>
            )}
          </>
        )}
      </ModalHeader>

      <div className="relative min-h-0 flex-1 bg-ink-950">
        {html && shownHtml ? (
          view === 'preview' ? (
            <SiteFrame key={`${source}:${run}`} html={shownHtml} device={device} route={isLive ? route : null} onRoute={setRoute} />
          ) : (
            <pre dir="ltr" className="h-full overflow-auto px-6 py-5 font-mono text-[12px] leading-relaxed whitespace-pre-wrap text-ink-200" data-testid="build-code">
              {html}
            </pre>
          )
        ) : (
          <div className="grid h-full place-items-center px-6 text-center">
            <div className="flex max-w-md flex-col items-center gap-4">
              <span className={`grid size-14 place-items-center rounded-2xl bg-ink-800 text-signal ${task.running ? 'animate-pulse' : ''}`}>{icons.hammer}</span>
              {aiReady ? (
                <>
                  <p className="text-sm text-ink-300">{task.running ? t('build.building', { seconds: elapsed }) : t('build.empty')}</p>
                  {!task.running && <p className="text-xs text-ink-500">{t('build.model', { provider: PROVIDERS[settings.providerId].label, model: settings.model })}</p>}
                </>
              ) : (
                <>
                  <p className="text-sm font-medium text-ink-100">{t('build.needsAi')}</p>
                  <p className="text-sm leading-relaxed text-ink-400">{t('build.needsAiBody')}</p>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      <ModalFooter status={status}>
        {!isLive &&
          (task.running ? (
            <Button onClick={task.cancel}>
              {t('build.building', { seconds: elapsed })} · {t('prompt.cancel')}
            </Button>
          ) : (
            <Button variant={build ? 'outline' : 'primary'} onClick={() => void start()} testId="build-start">
              {icons.hammer}
              {!aiReady ? t('ai.setUp') : build ? t('build.again') : t('build.start')}
            </Button>
          ))}
        {html && (
          <>
            <Button variant="outline" onClick={() => void copyText(html).then(setCopied)} testId="build-copy">
              {copied ? icons.check : icons.copy}
              {copied ? t('prompt.copied') : t('build.copy')}
            </Button>
            {isLive && (
              <Button variant="outline" onClick={() => downloadBlob(`${fileSlug(project.name)}.zip`, zipFiles(compileSiteFiles(project)))} testId="site-export-files">
                {icons.file}
                {t('site.exportFiles')}
              </Button>
            )}
            <Button variant="primary" onClick={() => downloadText(`${fileSlug(project.name)}.html`, html, 'text/html')} testId="site-export">
              {icons.download}
              {t('site.export')}
            </Button>
          </>
        )}
      </ModalFooter>
    </Modal>
  );
}
