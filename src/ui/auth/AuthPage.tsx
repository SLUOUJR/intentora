import { useState, type SyntheticEvent, type ReactNode } from 'react';
import { resetPassword, useAuth } from '../../api/auth';
import { ApiError } from '../../api/http';
import { LOCALES, nextLocale, useLocaleStore, useT, type MessageKey } from '../../i18n';
import { navigate, tokenInLink } from '../../router';
import { icons } from '../icons';
import { errorKey } from './errors';
import { HoloStack } from './HoloStack';

const inputClass =
  'field h-11 px-3.5 text-sm';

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
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  const setLocale = useLocaleStore((state) => state.setLocale);
  return (
    <div className="holo-backdrop flex min-h-full flex-col overflow-hidden">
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
      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-5 pb-10 lg:grid-cols-[1.15fr_1fr] lg:px-10">
        <section className="hidden lg:block">
          <HoloStack />
          <h2 className="mt-4 max-w-md text-[2rem] leading-[1.25] font-medium text-balance">{t('auth.pitchTitle')}</h2>
          <p className="mt-3 max-w-md text-[15px] leading-relaxed text-ink-300">{t('auth.pitchBody')}</p>
        </section>
        <div className="flex justify-center lg:justify-end">{children}</div>
      </main>
      <footer className="px-5 pb-5 text-center text-xs text-ink-500 lg:text-start">Intentora {__APP_VERSION__}</footer>
    </div>
  );
}

type AuthMode = 'setup' | 'login' | 'signup' | 'reset';

const COPY: Record<AuthMode, { title: MessageKey; body: MessageKey; submit: MessageKey }> = {
  setup: { title: 'auth.setupTitle', body: 'auth.setupBody', submit: 'auth.submitSetup' },
  login: { title: 'auth.loginTitle', body: 'auth.loginBody', submit: 'auth.submitLogin' },
  signup: { title: 'auth.signupTitle', body: 'auth.signupBody', submit: 'auth.submitSetup' },
  reset: { title: 'auth.resetTitle', body: 'auth.resetBody', submit: 'auth.submitReset' },
};

export function AuthPage({ mode, askSetupCode = false, canSignUp = false }: { mode: AuthMode; askSetupCode?: boolean; canSignUp?: boolean }) {
  const t = useT();
  const { setUp, signUp, logIn } = useAuth.getState();
  // Read once: signing up replaces the address, and the token must not stay in it.
  const [linkToken] = useState(tokenInLink);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [setupCode, setSetupCode] = useState('');
  const [askCode, setAskCode] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const [resetDone, setResetDone] = useState(false);
  const choosing = mode !== 'login';
  const copy = COPY[mode];

  const send = async () => {
    if (mode === 'setup') await setUp(username.trim(), password, askSetupCode ? setupCode : undefined);
    else if (mode === 'signup') {
      await signUp(username.trim(), password, linkToken);
      navigate({ name: 'projects' }, { replace: true });
    } else if (mode === 'reset') {
      await resetPassword(linkToken ?? '', password);
      setResetDone(true);
    } else await logIn(username.trim(), password, askCode ? code : undefined);
  };

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    if (busy) return;
    if (choosing && password !== confirm) {
      setError('auth.mismatch');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await send();
    } catch (caught) {
      if (!askCode && caught instanceof ApiError && caught.code === 'codeRequired') setAskCode(true);
      else setError(errorKey(caught));
    } finally {
      setBusy(false);
    }
  };

  const switchTo = (name: 'join' | 'projects') => (
    <button type="button" onClick={() => navigate({ name })} className="mt-4 text-sm text-ink-300 underline-offset-4 hover:text-ink-100 hover:underline" data-testid={name === 'join' ? 'to-signup' : 'to-login'}>
      {t(name === 'join' ? 'auth.toSignup' : 'auth.toLogin')}
    </button>
  );

  if (resetDone) {
    return (
      <AuthLayout>
        <div className="glass w-full max-w-[25rem] rounded-[28px] p-8" data-testid="reset-done">
          <h1 className="text-lg font-semibold">{t('auth.resetDone')}</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-400">{t('auth.resetDoneBody')}</p>
          {switchTo('projects')}
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <form onSubmit={(event) => void submit(event)} className="glass w-full max-w-[25rem] rounded-[28px] p-7 sm:p-9" data-testid={`${mode}-form`} noValidate>
        <div className="mb-7">
          <h1 className="text-2xl font-medium">{t(copy.title)}</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-300">{t(copy.body)}</p>
        </div>

        <div className="flex flex-col gap-4">
          {askSetupCode && (
            <AuthField id="auth-setup-code" label={t('auth.setupCode')} hint={t('auth.setupCodeHint')}>
              {(props) => <input {...props} className={`${inputClass} font-mono`} value={setupCode} onChange={(event) => setSetupCode(event.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={100} dir="ltr" required />}
            </AuthField>
          )}
          {mode !== 'reset' && (
            <AuthField id="auth-username" label={t('auth.username')} hint={choosing ? t('auth.usernameHint') : undefined}>
              {(props) => <input {...props} className={inputClass} value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={32} dir="ltr" required name="username" autoFocus />}
            </AuthField>
          )}
          <AuthField id="auth-password" label={t(mode === 'reset' ? 'auth.newPassword' : 'auth.password')} hint={choosing ? t('auth.passwordHint') : undefined}>
            {(props) => <input {...props} className={inputClass} type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={choosing ? 'new-password' : 'current-password'} maxLength={256} dir="ltr" required name="password" />}
          </AuthField>
          {choosing && (
            <AuthField id="auth-confirm" label={t('auth.confirmPassword')}>
              {(props) => <input {...props} className={inputClass} type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} autoComplete="new-password" maxLength={256} dir="ltr" required name="confirm" />}
            </AuthField>
          )}
          {askCode && (
            <AuthField id="auth-code" label={t('auth.code')} hint={t('auth.codeHint')}>
              {(props) => <input {...props} className={`${inputClass} font-mono tracking-widest`} value={code} onChange={(event) => setCode(event.target.value)} autoComplete="one-time-code" autoCapitalize="none" spellCheck={false} maxLength={40} dir="ltr" required autoFocus />}
            </AuthField>
          )}
        </div>

        {error && (
          <p role="alert" className="mt-4 rounded-xl border border-red-400/40 bg-red-950/60 px-3 py-2 text-sm text-red-200" data-testid="auth-error">
            {t(error)}
          </p>
        )}

        <button type="submit" disabled={busy} className="foil mt-7 flex h-11 w-full items-center justify-center gap-2 rounded-xl text-[15px] font-semibold disabled:opacity-60" data-testid="auth-submit">
          {busy && <span className="size-3.5 animate-spin rounded-full border-2 border-ink-950/30 border-t-ink-950" aria-hidden="true" />}
          {t(copy.submit)}
        </button>
        {mode === 'login' && canSignUp && switchTo('join')}
        {(mode === 'signup' || mode === 'reset') && switchTo('projects')}
        <p className="mt-5 flex items-center gap-1.5 text-xs text-ink-400">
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
      <div className="glass w-full max-w-[25rem] rounded-[28px] p-8" data-testid="offline">
        <h1 className="text-lg font-semibold">{t('auth.offlineTitle')}</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-400">{t('auth.offlineBody')}</p>
        <button type="button" onClick={onRetry} className="mt-6 h-11 w-full rounded-xl border border-ink-600 text-sm font-medium hover:bg-ink-800">
          {t('auth.retry')}
        </button>
      </div>
    </AuthLayout>
  );
}
