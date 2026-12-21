import { useEffect, useState } from 'react';
import { useDocumentLocale } from './i18n';
import { createSampleProject } from './model/sample';
import { loadCurrentProject } from './persistence/db';
import { useAutosave } from './persistence/useAutosave';
import { useEditor } from './store/projectStore';
import { CanvasView } from './ui/canvas/CanvasView';
import { Inspector } from './ui/inspector/Inspector';
import { useUi } from './store/uiStore';
import { AiSettingsDialog } from './ui/AiSettingsDialog';
import { CheckDialog } from './ui/CheckDialog';
import { PromptDialog } from './ui/PromptDialog';
import { Sidebar } from './ui/Sidebar';
import { Toolbar } from './ui/Toolbar';
import { TopBar } from './ui/TopBar';
import { useShortcuts } from './ui/useShortcuts';

export function App() {
  const [ready, setReady] = useState(false);
  const dialog = useUi((state) => state.dialog);
  const closeDialog = useUi((state) => state.close);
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
        useEditor.getState().loadProject(stored ?? createSampleProject());
        setReady(true);
      });
  }, []);

  if (!ready) return <div className="h-full bg-ink-950" />;

  return (
    <div className="flex h-full flex-col">
      <TopBar saveStatus={saveStatus} />
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <main className="relative min-w-0 flex-1">
          <Toolbar />
          <CanvasView />
        </main>
        <Inspector />
      </div>
      {dialog === 'prompt' && <PromptDialog onClose={closeDialog} />}
      {dialog === 'check' && <CheckDialog onClose={closeDialog} />}
      {dialog === 'ai' && <AiSettingsDialog onClose={closeDialog} />}
    </div>
  );
}
