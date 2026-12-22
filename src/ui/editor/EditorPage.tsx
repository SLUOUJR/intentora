import { useEffect, useState } from 'react';
import { useAuth } from '../../api/auth';
import { ApiError } from '../../api/http';
import { fetchProject } from '../../api/projects';
import { useT } from '../../i18n';
import { useAutosave } from '../../persistence/useAutosave';
import { navigate } from '../../router';
import { useSettings } from '../../settings/store';
import { useEditor } from '../../store/projectStore';
import { useUi } from '../../store/uiStore';
import { Assistant } from '../assistant/Assistant';
import { CanvasView } from '../canvas/CanvasView';
import { Button } from '../controls';
import { Inspector } from '../inspector/Inspector';
import { MobileNav, MobileSheets } from '../mobile/MobileNav';
import { decideOnboarding } from '../onboarding/flags';
import { Tour } from '../onboarding/Tour';
import { Sidebar } from '../Sidebar';
import { Toolbar } from '../Toolbar';
import { TopBar } from '../TopBar';
import { isCompactViewport, useCompactLayout } from '../useCompactLayout';
import { useShortcuts } from '../useShortcuts';

type Load = { status: 'loading' } | { status: 'ready' } | { status: 'missing' } | { status: 'error' };

export function EditorPage({ projectId }: { projectId: string }) {
  const t = useT();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const touring = useUi((state) => state.touring);
  const compact = useCompactLayout();
  const ready = load.status === 'ready';
  const saveStatus = useAutosave(ready);
  useShortcuts(ready);

  const [loadedKey, setLoadedKey] = useState(`${projectId}:${attempt}`);
  if (loadedKey !== `${projectId}:${attempt}`) {
    setLoadedKey(`${projectId}:${attempt}`);
    setLoad({ status: 'loading' });
  }

  useEffect(() => {
    let active = true;
    fetchProject(projectId)
      .then((project) => {
        if (!active) return;
        const editor = useEditor.getState();
        editor.loadProject(project);
        useUi.setState({ build: null });
        const { startViewport } = useSettings.getState().settings.canvas;
        editor.setViewport(startViewport === 'auto' ? (isCompactViewport() ? 'mobile' : 'desktop') : startViewport);
        const onboarding = decideOnboarding(false, __APP_VERSION__);
        if (onboarding === 'tour') useUi.getState().setTouring(true);
        if (onboarding === 'whatsNew') useUi.getState().open('whatsNew');
        setLoad({ status: 'ready' });
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof ApiError && error.code === 'unauthorized') useAuth.getState().expire();
        else setLoad({ status: error instanceof ApiError && error.code === 'notFound' ? 'missing' : 'error' });
      });
    return () => {
      active = false;
      useUi.getState().setPreviewing(false);
      useUi.getState().setTouring(false);
    };
  }, [projectId, attempt]);

  if (load.status !== 'ready') {
    return (
      <div className="holo-backdrop grid h-full place-items-center px-6 text-center">
        {load.status === 'loading' ? (
          <p className="flex items-center gap-3 text-sm text-ink-400" aria-busy="true">
            <span className="size-4 animate-spin rounded-full border-2 border-ink-700 border-t-ink-300" aria-hidden="true" />
            {t('editor.loading')}
          </p>
        ) : (
          <div className="flex max-w-sm flex-col items-center gap-4">
            <p className="text-sm text-ink-300">{t(load.status === 'missing' ? 'projects.notFound' : 'projects.loadFailed')}</p>
            <div className="flex gap-2">
              {load.status === 'error' && (
                <Button variant="outline" onClick={() => setAttempt(attempt + 1)}>
                  {t('auth.retry')}
                </Button>
              )}
              <Button variant="primary" onClick={() => navigate({ name: 'projects' })}>
                {t('projects.back')}
              </Button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="holo-backdrop flex h-full flex-col md:gap-2.5 md:p-2.5">
      <TopBar saveStatus={saveStatus} compact={compact} />
      <div className="flex min-h-0 flex-1 gap-2.5">
        {!compact && <Sidebar />}
        <main className="@container relative min-w-0 flex-1" data-tour="canvas">
          <Toolbar />
          <CanvasView />
          <Assistant />
        </main>
        {!compact && <Inspector />}
      </div>
      {compact && (
        <>
          <MobileSheets />
          <MobileNav />
        </>
      )}
      {touring && <Tour />}
    </div>
  );
}
