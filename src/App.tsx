import { lazy, Suspense, useEffect } from 'react';
import { useAuth } from './api/auth';
import { useDocumentLocale, useT } from './i18n';
import { navigate, useRoute } from './router';
import { useUi } from './store/uiStore';
import { AccountPage } from './ui/account/AccountPage';
import { AiSettingsDialog } from './ui/AiSettingsDialog';
import { AuthPage, OfflinePage } from './ui/auth/AuthPage';
import { PasswordDialog } from './ui/auth/PasswordDialog';
import { BuildDialog } from './ui/BuildDialog';
import { CommandPalette } from './ui/commands/CommandPalette';
import { CheckDialog } from './ui/CheckDialog';
import { EditorPage } from './ui/editor/EditorPage';
import { WhatsNewDialog } from './ui/onboarding/WhatsNewDialog';
import { ProjectsPage } from './ui/projects/ProjectsPage';
import { PromptDialog } from './ui/PromptDialog';
import { useSettings } from './settings/store';
import { SettingsDialog } from './ui/settings/SettingsDialog';
import { useAppearance } from './ui/settings/useAppearance';
import { StudioDialog } from './ui/studio/StudioDialog';
import { useLight } from './ui/shell/useLight';

// Members never open it, so it stays out of the main download.
const AdminPage = lazy(async () => ({ default: (await import('./ui/admin/AdminPage')).AdminPage }));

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
  useAppearance();
  useLight();

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Offline is fine: the copy cached in this browser stays in use.
  useEffect(() => {
    if (auth.status === 'signedIn') useSettings.getState().load().catch(() => undefined);
  }, [auth.status]);

  // Signing out or an expired session drops any open editor dialog.
  useEffect(() => {
    if (auth.status !== 'signedIn') useUi.setState({ dialog: null, returnTo: null, sheet: null });
  }, [auth.status]);

  if (auth.status === 'loading') return <div className="holo-backdrop h-full" />;
  if (auth.status === 'offline') return <OfflinePage onRetry={() => void refresh()} />;
  if (auth.status === 'setup') return <AuthPage key="setup" mode="setup" askSetupCode={auth.codeRequired} />;
  if (route.name === 'reset') return <AuthPage key="reset" mode="reset" />;
  if (auth.status === 'signedOut') return route.name === 'join' ? <AuthPage key="signup" mode="signup" /> : <AuthPage key="login" mode="login" canSignUp={auth.signup === 'open'} />;

  return (
    <>
      {route.name === 'projects' && <ProjectsPage />}
      {route.name === 'editor' && <EditorPage key={route.projectId} projectId={route.projectId} />}
      {route.name === 'account' && <AccountPage />}
      {route.name === 'admin' && auth.user.role !== 'member' && (
        <Suspense fallback={<div className="holo-backdrop h-full" />}>
          <AdminPage owner={auth.user.role === 'owner'} />
        </Suspense>
      )}
      {(route.name === 'notFound' || route.name === 'join' || (route.name === 'admin' && auth.user.role === 'member')) && <NotFound />}
      {dialog === 'prompt' && <PromptDialog onClose={closeDialog} />}
      {dialog === 'check' && <CheckDialog onClose={closeDialog} />}
      {dialog === 'ai' && <AiSettingsDialog onClose={closeDialog} />}
      {dialog === 'build' && <BuildDialog onClose={closeDialog} />}
      {dialog === 'whatsNew' && <WhatsNewDialog onClose={closeDialog} />}
      {dialog === 'studio' && <StudioDialog onClose={closeDialog} />}
      {dialog === 'settings' && <SettingsDialog onClose={closeDialog} />}
      {dialog === 'commands' && <CommandPalette onClose={closeDialog} />}
      {dialog === 'password' && <PasswordDialog onClose={closeDialog} />}
    </>
  );
}
