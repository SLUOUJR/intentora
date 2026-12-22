import { useMemo, type ReactNode } from 'react';
import { isConfigured, useAiSettings } from '../ai/settings';
import { useAuth } from '../api/auth';
import { LOCALES, nextLocale, useLocaleStore, useT } from '../i18n';
import type { Viewport } from '../model/schema';
import { downloadText, projectFileName, serializeProject } from '../persistence/projectFile';
import type { SaveStatus } from '../persistence/useAutosave';
import { checkProject } from '../quality/check';
import { useEditor } from '../store/projectStore';
import { useUi } from '../store/uiStore';
import { Button } from './controls';
import { icons } from './icons';
import { Sheet } from './mobile/Sheet';
import { AccountMenu } from './shell/AccountMenu';
import { Brand } from './shell/Brand';
import { navigate } from '../router';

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
  const logOut = useAuth((store) => store.logOut);
  const blocking = useBlockingFindings();

  const exportProject = () => {
    const project = useEditor.getState().project;
    downloadText(projectFileName(project), serializeProject(project), 'application/json');
  };

  const saveLabel = saveStatus === 'saving' ? t('topbar.saving') : saveStatus === 'error' ? t('topbar.saveFailed') : t('topbar.saved');

  return (
    <header className="relative z-40 flex h-14 shrink-0 items-center gap-3 border-b border-ink-800 bg-ink-900 px-3 sm:px-4 max-md:gap-2">
      <div className="flex min-w-0 flex-1 items-center gap-2 md:flex-none">
        <Brand compact />
        <nav aria-label={t('projects.title')} className="flex min-w-0 items-center gap-1.5 text-sm">
          <a
            href="/"
            onClick={(event) => {
              event.preventDefault();
              navigate({ name: 'projects' });
            }}
            className="hidden shrink-0 rounded px-1 text-ink-400 hover:text-ink-100 lg:inline"
            data-testid="breadcrumb-projects"
          >
            {t('projects.title')}
          </a>
          <span className="hidden text-ink-600 lg:inline" aria-hidden="true">
            /
          </span>
          <span className="min-w-0 truncate font-medium text-ink-100" dir="auto" data-testid="project-name">
            {projectName}
          </span>
        </nav>
        <span
          className={`flex shrink-0 items-center gap-1.5 text-xs ${saveStatus === 'error' ? 'text-red-400' : 'text-ink-500'}`}
          aria-live="polite"
          title={saveLabel}
          data-testid="save-status"
          data-status={saveStatus}
        >
          <span className={`size-1.5 rounded-full ${saveStatus === 'saving' ? 'animate-pulse bg-signal' : saveStatus === 'error' ? 'bg-red-500' : 'bg-emerald-500'}`} />
          <span className="hidden xl:inline">{saveLabel}</span>
        </span>
      </div>

      <div className="md:mx-auto" data-tour="viewport">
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
            {blocking > 0 && <span className="absolute end-1.5 top-1.5 size-2 rounded-full bg-amber-500" aria-hidden="true" />}
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-1">
          <Button onClick={() => open('studio')} testId="studio">
            {icons.bolt}
            <span className="hidden lg:inline">{t('studio.open')}</span>
          </Button>
          <span data-tour="ai">
            <AiButton />
          </span>
          <span data-tour="check">
            <CheckButton />
          </span>
          <Button onClick={exportProject} testId="export">
            {icons.download}
            <span className="hidden xl:inline">{t('topbar.export')}</span>
          </Button>
          <Button onClick={() => setTouring(true)} testId="guide">
            {icons.help}
            <span className="sr-only">{t('topbar.help')}</span>
          </Button>
          <span className="mx-1 h-6 w-px bg-ink-700" aria-hidden="true" />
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
          <span className="ms-1">
            <AccountMenu />
          </span>
        </div>
      )}

      {compact && sheet === 'more' && (
        <Sheet title={t('topbar.more')} onClose={() => setSheet(null)} testId="sheet-panel-more">
          <ul className="divide-y divide-ink-800 pb-2">
            <MenuItem icon={icons.back} label={t('projects.back')} onClick={() => navigate({ name: 'projects' })} testId="all-projects" />
            <MenuItem icon={icons.bolt} label={t('studio.open')} onClick={() => open('studio')} testId="studio" />
            <MenuItem icon={icons.pencil} label={t('settings.title')} onClick={() => open('settings')} testId="settings" />
            <MenuItem
              icon={icons.sparkle}
              label={t('topbar.ai')}
              onClick={() => open('ai')}
              testId="ai-settings"
              badge={aiConnected ? <span className="size-2 rounded-full bg-emerald-500" title={t('topbar.aiConnected')} /> : undefined}
            />
            <MenuItem
              icon={icons.shield}
              label={t('topbar.check')}
              onClick={() => open('check')}
              testId="check"
              badge={blocking > 0 ? <span className="grid h-5 min-w-5 place-items-center rounded-full bg-amber-500 px-1 text-[11px] font-bold text-ink-950 tabular-nums">{blocking}</span> : undefined}
            />
            <MenuItem icon={icons.download} label={t('topbar.export')} onClick={exportProject} testId="export" />
            <MenuItem icon={icons.globe} label={LOCALES[nextLocale(locale)].label} onClick={() => setLocale(nextLocale(locale))} testId="language-toggle" />
            <MenuItem icon={icons.help} label={t('topbar.help')} onClick={() => setTouring(true)} testId="guide" />
            <MenuItem
              icon={icons.gift}
              label={t('topbar.whatsNew')}
              onClick={() => open('whatsNew')}
              badge={<span className="font-mono text-xs text-ink-500">v{__APP_VERSION__}</span>}
            />
            <MenuItem icon={icons.key} label={t('account.changePassword')} onClick={() => open('password')} />
            <MenuItem icon={icons.logout} label={t('account.signOut')} onClick={() => void logOut()} testId="sign-out" />
          </ul>
        </Sheet>
      )}
    </header>
  );
}
