import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { isConfigured, useAiSettings } from '../ai/settings';
import { LOCALES, nextLocale, useLocaleStore, useT } from '../i18n';
import type { Viewport } from '../model/schema';
import { downloadText, parseProjectFile, projectFileName, serializeProject } from '../persistence/projectFile';
import type { SaveStatus } from '../persistence/useAutosave';
import { checkProject } from '../quality/check';
import { useEditor } from '../store/projectStore';
import { useUi } from '../store/uiStore';
import { Button } from './controls';
import { icons } from './icons';
import { Sheet } from './mobile/Sheet';

const NOTICE_MS = 3200;

function ViewportSwitch() {
  const t = useT();
  const viewport = useEditor((state) => state.viewport);
  const setViewport = useEditor((state) => state.setViewport);
  const options: { value: Viewport; label: string; icon: ReactNode }[] = [
    { value: 'desktop', label: t('topbar.desktop'), icon: icons.desktop },
    { value: 'mobile', label: t('topbar.mobile'), icon: icons.mobile },
  ];
  return (
    <div className="flex items-center gap-0.5 rounded-lg border border-ink-700 bg-ink-900 p-0.5" role="radiogroup" aria-label={t('topbar.viewport')}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={viewport === option.value}
          data-testid={`viewport-${option.value}`}
          onClick={() => setViewport(option.value)}
          className={`flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm transition-colors ${
            viewport === option.value ? 'bg-ink-100 text-ink-950' : 'text-ink-300 hover:text-ink-100'
          }`}
        >
          {option.icon}
          <span className="hidden lg:inline">{option.label}</span>
        </button>
      ))}
    </div>
  );
}

function MenuItem({ icon, label, onClick, testId, badge }: { icon: ReactNode; label: string; onClick: () => void; testId?: string; badge?: ReactNode }) {
  return (
    <li>
      <button type="button" onClick={onClick} data-testid={testId} className="flex w-full items-center gap-3 px-4 py-3 text-start text-sm text-ink-200 active:bg-ink-800">
        <span className="text-ink-400">{icon}</span>
        <span className="flex-1">{label}</span>
        {badge}
      </button>
    </li>
  );
}

function LanguageToggle() {
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  const setLocale = useLocaleStore((state) => state.setLocale);
  const next = nextLocale(locale);
  return (
    <Button onClick={() => setLocale(next)} testId="language-toggle">
      {icons.globe}
      <span lang={next} aria-label={t('topbar.switchLanguage')}>
        {LOCALES[next].label}
      </span>
    </Button>
  );
}

function useBlockingFindings(): number {
  const project = useEditor((state) => state.project);
  const findings = useMemo(() => checkProject(project), [project]);
  return findings.filter((finding) => finding.severity !== 'tip').length;
}

function CheckButton() {
  const t = useT();
  const open = useUi((state) => state.open);
  const blocking = useBlockingFindings();
  return (
    <Button onClick={() => open('check')} testId="check">
      {icons.shield}
      <span className="hidden xl:inline">{t('topbar.check')}</span>
      {blocking > 0 && (
        <span className="grid h-5 min-w-5 place-items-center rounded-full bg-amber-500 px-1 text-[11px] font-bold text-ink-950 tabular-nums" aria-label={t('topbar.checkLabel', { count: blocking })}>
          {blocking}
        </span>
      )}
    </Button>
  );
}

function AiButton() {
  const t = useT();
  const connected = useAiSettings((state) => isConfigured(state.settings));
  const open = useUi((state) => state.open);
  return (
    <Button onClick={() => open('ai')} testId="ai-settings">
      <span className="relative">
        {icons.sparkle}
        {connected && <span className="absolute -end-0.5 -top-0.5 size-2 rounded-full bg-emerald-500 ring-2 ring-ink-900" title={t('topbar.aiConnected')} />}
      </span>
      <span className="hidden xl:inline">{t('topbar.ai')}</span>
    </Button>
  );
}

export function TopBar({ saveStatus, compact }: { saveStatus: SaveStatus; compact: boolean }) {
  const t = useT();
  const projectName = useEditor((state) => state.project.name);
  const open = useUi((state) => state.open);
  const sheet = useUi((state) => state.sheet);
  const { setSheet, setTouring } = useUi.getState();
  const locale = useLocaleStore((state) => state.locale);
  const setLocale = useLocaleStore((state) => state.setLocale);
  const aiConnected = useAiSettings((state) => isConfigured(state.settings));
  const blocking = useBlockingFindings();
  const { loadProject, resetProject } = useEditor.getState();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const exportProject = () => {
    const project = useEditor.getState().project;
    downloadText(projectFileName(project), serializeProject(project), 'application/json');
  };

  const importProject = async (file: File) => {
    const result = parseProjectFile(await file.text());
    if (result.ok) {
      loadProject(result.project);
      setNotice({ tone: 'ok', text: t('topbar.imported') });
    } else {
      setNotice({ tone: 'error', text: t(result.reason === 'tooLarge' ? 'topbar.importTooLarge' : 'topbar.importFailed') });
    }
  };

  return (
    <header className="relative z-40 flex h-14 shrink-0 items-center gap-3 border-b border-ink-800 bg-ink-900 px-4 max-md:gap-2 max-md:px-3">
      <div className="flex min-w-0 items-center gap-3">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-7" />
        <div className="min-w-0">
          <p className="flex items-baseline gap-1.5 text-sm leading-tight font-semibold tracking-tight">
            Intentora
            <button type="button" onClick={() => open('whatsNew')} title={t('topbar.whatsNew')} data-testid="version" className="font-mono text-[10px] font-normal text-ink-500 hover:text-signal">
              v{__APP_VERSION__}
            </button>
          </p>
          <p className="truncate text-xs leading-tight text-ink-400" dir="auto">
            {projectName}
          </p>
        </div>
        <span className="hidden items-center gap-1.5 text-xs text-ink-500 lg:flex" aria-live="polite">
          <span className={`size-1.5 rounded-full ${saveStatus === 'saving' ? 'bg-signal' : saveStatus === 'error' ? 'bg-red-500' : 'bg-emerald-500'}`} />
          {saveStatus === 'saving' ? t('topbar.saving') : t('topbar.saved')}
        </span>
      </div>

      <div className="mx-auto" data-tour="viewport">
        <ViewportSwitch />
      </div>

      {compact ? (
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => open('build')} data-testid="build" data-tour="build" aria-label={t('topbar.build')} className="grid size-9 place-items-center rounded-lg text-signal hover:bg-ink-800">
            {icons.hammer}
          </button>
          <button type="button" onClick={() => open('prompt')} data-testid="generate" data-tour="generate" aria-label={t('topbar.generate')} className="grid size-9 place-items-center rounded-lg bg-ink-100 text-ink-950">
            {icons.sparkle}
          </button>
          <button
            type="button"
            onClick={() => setSheet(sheet === 'more' ? null : 'more')}
            data-testid="more"
            data-tour="more"
            aria-label={t('topbar.more')}
            aria-expanded={sheet === 'more'}
            className="relative grid size-9 place-items-center rounded-lg text-ink-200 hover:bg-ink-800"
          >
            {icons.menu}
            {blocking > 0 && <span className="absolute top-1.5 end-1.5 size-2 rounded-full bg-amber-500" aria-hidden="true" />}
          </button>
        </div>
      ) : (
      <div className="flex items-center gap-1">
        <LanguageToggle />
        <span data-tour="ai">
          <AiButton />
        </span>
        <span data-tour="check">
          <CheckButton />
        </span>
        <Button onClick={() => setTouring(true)} testId="guide">
          {icons.help}
          <span className="sr-only">{t('topbar.help')}</span>
        </Button>
        <Button onClick={() => setConfirmingReset(true)}>{t('topbar.newProject')}</Button>
        <Button onClick={() => fileInputRef.current?.click()}>
          {icons.upload}
          <span className="hidden xl:inline">{t('topbar.import')}</span>
        </Button>
        <Button onClick={exportProject} testId="export">
          {icons.download}
          <span className="hidden xl:inline">{t('topbar.export')}</span>
        </Button>
        <span data-tour="build">
          <Button variant="outline" onClick={() => open('build')} testId="build">
            <span className="text-signal">{icons.hammer}</span>
            <span className="hidden lg:inline">{t('topbar.build')}</span>
          </Button>
        </span>
        <span data-tour="generate">
          <Button variant="primary" onClick={() => open('prompt')} testId="generate">
            {icons.sparkle}
            {t('topbar.generate')}
          </Button>
        </span>
      </div>
      )}

      <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          tabIndex={-1}
          data-testid="import-input"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void importProject(file);
          }}
        />

      {compact && sheet === 'more' && (
        <Sheet title={t('topbar.more')} onClose={() => setSheet(null)} testId="sheet-panel-more">
          <ul className="divide-y divide-ink-800 pb-2">
            <MenuItem icon={icons.globe} label={LOCALES[nextLocale(locale)].label} onClick={() => setLocale(nextLocale(locale))} testId="language-toggle" />
            <MenuItem
              icon={icons.sparkle}
              label={t('topbar.ai')}
              onClick={() => {
                setSheet(null);
                open('ai');
              }}
              testId="ai-settings"
              badge={aiConnected ? <span className="size-2 rounded-full bg-emerald-500" title={t('topbar.aiConnected')} /> : undefined}
            />
            <MenuItem
              icon={icons.shield}
              label={t('topbar.check')}
              onClick={() => {
                setSheet(null);
                open('check');
              }}
              testId="check"
              badge={blocking > 0 ? <span className="grid h-5 min-w-5 place-items-center rounded-full bg-amber-500 px-1 text-[11px] font-bold text-ink-950 tabular-nums">{blocking}</span> : undefined}
            />
            <MenuItem
              icon={icons.plus}
              label={t('topbar.newProject')}
              onClick={() => {
                setSheet(null);
                setConfirmingReset(true);
              }}
            />
            <MenuItem icon={icons.upload} label={t('topbar.import')} onClick={() => fileInputRef.current?.click()} />
            <MenuItem icon={icons.download} label={t('topbar.export')} onClick={exportProject} testId="export" />
            <MenuItem icon={icons.help} label={t('topbar.help')} onClick={() => setTouring(true)} testId="guide" />
            <MenuItem
              icon={icons.gift}
              label={t('topbar.whatsNew')}
              onClick={() => {
                setSheet(null);
                open('whatsNew');
              }}
              badge={<span className="font-mono text-xs text-ink-500">v{__APP_VERSION__}</span>}
            />
          </ul>
        </Sheet>
      )}

      {confirmingReset && (
        <div role="alertdialog" aria-labelledby="reset-text" className="absolute end-4 top-14 z-30 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-ink-700 bg-ink-850 p-4 shadow-2xl">
          <p id="reset-text" className="text-sm text-ink-200">
            {t('topbar.newProjectConfirm')}
          </p>
          <div className="mt-3 flex justify-end gap-2">
            <Button onClick={() => setConfirmingReset(false)}>{t('topbar.cancel')}</Button>
            <Button
              variant="primary"
              onClick={() => {
                resetProject();
                setConfirmingReset(false);
              }}
            >
              {t('topbar.confirm')}
            </Button>
          </div>
        </div>
      )}

      {notice && (
        <p
          role="status"
          className={`absolute start-1/2 top-16 z-30 -translate-x-1/2 rounded-lg border px-3 py-2 text-sm shadow-xl rtl:translate-x-1/2 ${
            notice.tone === 'ok' ? 'border-emerald-700 bg-emerald-950 text-emerald-200' : 'border-red-800 bg-red-950 text-red-200'
          }`}
        >
          {notice.text}
        </p>
      )}
    </header>
  );
}
