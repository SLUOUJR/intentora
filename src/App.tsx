import { useEffect } from 'react';
import { useAuth } from './api/auth';
import { useDocumentLocale, useT } from './i18n';
import { navigate, useRoute } from './router';
import { useUi } from './store/uiStore';
import { AiSettingsDialog } from './ui/AiSettingsDialog';
import { AuthPage, OfflinePage } from './ui/auth/AuthPage';
import { PasswordDialog } from './ui/auth/PasswordDialog';
import { BuildDialog } from './ui/BuildDialog';
import { CheckDialog } from './ui/CheckDialog';
import { EditorPage } from './ui/editor/EditorPage';
import { WhatsNewDialog } from './ui/onboarding/WhatsNewDialog';
import { ProjectsPage } from './ui/projects/ProjectsPage';
import { PromptDialog } from './ui/PromptDialog';
import { useLight } from './ui/shell/useLight';

function NotFound() {
  const t = useT();
  useEffect(() => navigate({ name: 'projects' }, { replace: true }), []);
  return <p className="p-6 text-sm text-ink-400">{t('projects.notFound')}</p>;
}

export function App() {
  const auth = useAuth((store) => store.state);
  const refresh = useAuth((store) => store.refresh);
  const dialog = useUi((state) => state.dialog);
  const closeDialog = useUi((state) => state.close);
  const route = useRoute();
  useDocumentLocale();
  useLight();

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Signing out or an expired session drops any open editor dialog.
  useEffect(() => {
    if (auth.status !== 'signedIn') useUi.setState({ dialog: null, returnTo: null, sheet: null });
  }, [auth.status]);

  if (auth.status === 'loading') return <div className="holo-backdrop h-full" />;
  if (auth.status === 'offline') return <OfflinePage onRetry={() => void refresh()} />;
  if (auth.status === 'setup') return <AuthPage mode="setup" />;
  if (auth.status === 'signedOut') return <AuthPage mode="login" />;

  return (
    <>
      {route.name === 'projects' && <ProjectsPage />}
      {route.name === 'editor' && <EditorPage key={route.projectId} projectId={route.projectId} />}
      {route.name === 'notFound' && <NotFound />}
      {dialog === 'prompt' && <PromptDialog onClose={closeDialog} />}
      {dialog === 'check' && <CheckDialog onClose={closeDialog} />}
      {dialog === 'ai' && <AiSettingsDialog onClose={closeDialog} />}
      {dialog === 'build' && <BuildDialog onClose={closeDialog} />}
      {dialog === 'whatsNew' && <WhatsNewDialog onClose={closeDialog} />}
      {dialog === 'password' && <PasswordDialog onClose={closeDialog} />}
    </>
  );
}
