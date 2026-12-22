import { useState, type SyntheticEvent, type ReactNode } from 'react';
import { useAuth } from '../../api/auth';
import { LOCALES, nextLocale, useLocaleStore, useT, type MessageKey } from '../../i18n';
import { icons } from '../icons';
import { errorKey } from './errors';

const inputClass =
  'h-10 w-full rounded-md border border-ink-700 bg-ink-950 px-3 text-sm text-ink-100 placeholder:text-ink-500 transition-colors hover:border-ink-600 focus:border-ink-300 focus:outline-none';

function AuthField({ id, label, hint, children }: { id: string; label: string; hint?: string; children: (props: { id: string; 'aria-describedby'?: string }) => ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-ink-300">
        {label}
      </label>
      {children({ id, ...(hint ? { 'aria-describedby': `${id}-hint` } : {}) })}
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-ink-500">
          {hint}
        </p>
      )}
    </div>
  );
}

export function AuthLayout({ children }: { children: ReactNode }) {
  const locale = useLocaleStore((state) => state.locale);
  const setLocale = useLocaleStore((state) => state.setLocale);
  return (
    <div className="relative flex min-h-full flex-col bg-ink-950 [background-image:radial-gradient(var(--color-ink-800)_1px,transparent_1px)] [background-size:22px_22px]">
      <header className="flex h-14 items-center justify-between px-5">
        <span className="flex items-center gap-2">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-7" />
          <span className="text-sm font-semibold tracking-tight">Intentora</span>
        </span>
        <button type="button" onClick={() => setLocale(nextLocale(locale))} className="flex h-8 items-center gap-2 rounded-md px-2.5 text-sm text-ink-300 hover:bg-ink-800 hover:text-ink-100" data-testid="language-toggle">
          {icons.globe}
          <span lang={nextLocale(locale)}>{LOCALES[nextLocale(locale)].label}</span>
        </button>
      </header>
      <main className="flex flex-1 items-center justify-center px-5 pb-16">{children}</main>
      <footer className="pb-5 text-center font-mono text-[11px] text-ink-500">v{__APP_VERSION__}</footer>
    </div>
  );
}

export function AuthPage({ mode }: { mode: 'setup' | 'login' }) {
  const t = useT();
  const setUp = useAuth((store) => store.setUp);
  const logIn = useAuth((store) => store.logIn);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const setup = mode === 'setup';

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    if (busy) return;
    if (setup && password !== confirm) {
      setError('auth.mismatch');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await (setup ? setUp(username.trim(), password) : logIn(username.trim(), password));
    } catch (caught) {
      setError(errorKey(caught));
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <form onSubmit={(event) => void submit(event)} className="w-full max-w-sm rounded-xl border border-ink-700 bg-ink-900/95 p-7 shadow-2xl shadow-black/60 backdrop-blur" data-testid={setup ? 'setup-form' : 'login-form'} noValidate>
        <div className="mb-6 text-center">
          <span className="mx-auto mb-4 grid size-11 place-items-center rounded-xl border border-ink-700 bg-ink-850 text-signal">{setup ? icons.shield : icons.key}</span>
          <h1 className="text-lg font-semibold tracking-tight">{t(setup ? 'auth.setupTitle' : 'auth.loginTitle')}</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-400">{t(setup ? 'auth.setupBody' : 'auth.loginBody')}</p>
        </div>

        <div className="flex flex-col gap-4">
          <AuthField id="auth-username" label={t('auth.username')} hint={setup ? t('auth.usernameHint') : undefined}>
            {(props) => <input {...props} className={inputClass} value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={32} dir="ltr" required name="username" autoFocus />}
          </AuthField>
          <AuthField id="auth-password" label={t('auth.password')} hint={setup ? t('auth.passwordHint') : undefined}>
            {(props) => <input {...props} className={inputClass} type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={setup ? 'new-password' : 'current-password'} maxLength={256} dir="ltr" required name="password" />}
          </AuthField>
          {setup && (
            <AuthField id="auth-confirm" label={t('auth.confirmPassword')}>
              {(props) => <input {...props} className={inputClass} type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} autoComplete="new-password" maxLength={256} dir="ltr" required name="confirm" />}
            </AuthField>
          )}
        </div>

        {error && (
          <p role="alert" className="mt-4 rounded-md border border-red-900 bg-red-950/60 px-3 py-2 text-sm text-red-200" data-testid="auth-error">
            {t(error)}
          </p>
        )}

        <button type="submit" disabled={busy} className="mt-6 flex h-10 w-full items-center justify-center gap-2 rounded-md bg-ink-100 text-sm font-semibold text-ink-950 transition-colors hover:bg-white disabled:opacity-60" data-testid="auth-submit">
          {busy && <span className="size-3.5 animate-spin rounded-full border-2 border-ink-950/30 border-t-ink-950" aria-hidden="true" />}
          {t(setup ? 'auth.submitSetup' : 'auth.submitLogin')}
        </button>
        <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-ink-500">
          {icons.database}
          {t('auth.storage')}
        </p>
      </form>
    </AuthLayout>
  );
}

export function OfflinePage({ onRetry }: { onRetry: () => void }) {
  const t = useT();
  return (
    <AuthLayout>
      <div className="w-full max-w-sm rounded-xl border border-ink-700 bg-ink-900 p-7 text-center" data-testid="offline">
        <h1 className="text-lg font-semibold">{t('auth.offlineTitle')}</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-400">{t('auth.offlineBody')}</p>
        <button type="button" onClick={onRetry} className="mt-6 h-10 w-full rounded-md border border-ink-600 text-sm font-medium hover:bg-ink-800">
          {t('auth.retry')}
        </button>
      </div>
    </AuthLayout>
  );
}
