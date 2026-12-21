import { useEffect, useState } from 'react';
import { useDocumentLocale } from './i18n';
import { createSampleProject } from './model/sample';
import { loadCurrentProject } from './persistence/db';
import { useAutosave } from './persistence/useAutosave';
import { useEditor } from './store/projectStore';
import { useUi } from './store/uiStore';
import { AiSettingsDialog } from './ui/AiSettingsDialog';
import { BuildDialog } from './ui/BuildDialog';
import { CanvasView } from './ui/canvas/CanvasView';
import { CheckDialog } from './ui/CheckDialog';
import { Inspector } from './ui/inspector/Inspector';
import { MobileNav, MobileSheets } from './ui/mobile/MobileNav';
import { decideOnboarding } from './ui/onboarding/flags';
import { Tour } from './ui/onboarding/Tour';
import { WhatsNewDialog } from './ui/onboarding/WhatsNewDialog';
import { PromptDialog } from './ui/PromptDialog';
import { Sidebar } from './ui/Sidebar';
import { Toolbar } from './ui/Toolbar';
import { TopBar } from './ui/TopBar';
import { isCompactViewport, useCompactLayout } from './ui/useCompactLayout';
import { useShortcuts } from './ui/useShortcuts';

export function App() {
  const [ready, setReady] = useState(false);
  const dialog = useUi((state) => state.dialog);
  const closeDialog = useUi((state) => state.close);
  const touring = useUi((state) => state.touring);
  const compact = useCompactLayout();
  useDocumentLocale();
  const saveStatus = useAutosave(ready);
  useShortcuts(ready);

  useEffect(() => {
    void loadCurrentProject()
      .catch((error: unknown) => {
        console.error('Could not read the saved project', error);
        return null;
      })
      .then((stored) => {
        const editor = useEditor.getState();
        editor.loadProject(stored ?? createSampleProject());
        if (isCompactViewport()) editor.setViewport('mobile');
        const onboarding = decideOnboarding(stored !== null, __APP_VERSION__);
        if (onboarding === 'tour') useUi.getState().setTouring(true);
        if (onboarding === 'whatsNew') useUi.getState().open('whatsNew');
        setReady(true);
      });
  }, []);

  if (!ready) return <div className="h-full bg-ink-950" />;

  return (
    <div className="flex h-full flex-col">
      <TopBar saveStatus={saveStatus} compact={compact} />
      <div className="flex min-h-0 flex-1">
        {!compact && <Sidebar />}
        <main className="relative min-w-0 flex-1" data-tour="canvas">
          <Toolbar />
          <CanvasView />
        </main>
        {!compact && <Inspector />}
      </div>
      {compact && (
        <>
          <MobileSheets />
          <MobileNav />
        </>
      )}
      {dialog === 'prompt' && <PromptDialog onClose={closeDialog} />}
      {dialog === 'check' && <CheckDialog onClose={closeDialog} />}
      {dialog === 'ai' && <AiSettingsDialog onClose={closeDialog} />}
      {dialog === 'build' && <BuildDialog onClose={closeDialog} />}
      {dialog === 'whatsNew' && <WhatsNewDialog onClose={closeDialog} />}
      {touring && <Tour />}
    </div>
  );
}
