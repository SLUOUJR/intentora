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

function CheckButton() {
  const t = useT();
  const project = useEditor((state) => state.project);
  const open = useUi((state) => state.open);
  const findings = useMemo(() => checkProject(project), [project]);
  const blocking = findings.filter((finding) => finding.severity !== 'tip').length;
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

export function TopBar({ saveStatus }: { saveStatus: SaveStatus }) {
  const t = useT();
  const projectName = useEditor((state) => state.project.name);
  const open = useUi((state) => state.open);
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
    <header className="relative flex h-14 shrink-0 items-center gap-3 border-b border-ink-800 bg-ink-900 px-4">
      <div className="flex min-w-0 items-center gap-3">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-7" />
        <div className="min-w-0">
          <p className="text-sm leading-tight font-semibold tracking-tight">Intentora</p>
          <p className="truncate text-xs leading-tight text-ink-400" dir="auto">
            {projectName}
          </p>
        </div>
        <span className="hidden items-center gap-1.5 text-xs text-ink-500 md:flex" aria-live="polite">
          <span className={`size-1.5 rounded-full ${saveStatus === 'saving' ? 'bg-signal' : saveStatus === 'error' ? 'bg-red-500' : 'bg-emerald-500'}`} />
          {saveStatus === 'saving' ? t('topbar.saving') : t('topbar.saved')}
        </span>
      </div>

      <div className="mx-auto">
        <ViewportSwitch />
      </div>

      <div className="flex items-center gap-1">
        <LanguageToggle />
        <AiButton />
        <CheckButton />
        <Button onClick={() => setConfirmingReset(true)}>{t('topbar.newProject')}</Button>
        <Button onClick={() => fileInputRef.current?.click()}>
          {icons.upload}
          <span className="hidden xl:inline">{t('topbar.import')}</span>
        </Button>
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
        <Button onClick={exportProject} testId="export">
          {icons.download}
          <span className="hidden xl:inline">{t('topbar.export')}</span>
        </Button>
        <Button variant="primary" onClick={() => open('prompt')} testId="generate">
          {icons.sparkle}
          {t('topbar.generate')}
        </Button>
      </div>

      {confirmingReset && (
        <div role="alertdialog" aria-labelledby="reset-text" className="absolute end-4 top-14 z-30 mt-2 w-80 rounded-xl border border-ink-700 bg-ink-850 p-4 shadow-2xl">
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
