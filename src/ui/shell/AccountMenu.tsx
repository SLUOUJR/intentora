import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../api/auth';
import { LOCALES, nextLocale, useLocaleStore, useT } from '../../i18n';
import { navigate } from '../../router';
import { useUi } from '../../store/uiStore';
import { icons } from '../icons';

export function AccountMenu() {
  const t = useT();
  const auth = useAuth((store) => store.state);
  const logOut = useAuth((store) => store.logOut);
  const locale = useLocaleStore((state) => state.locale);
  const setLocale = useLocaleStore((state) => state.setLocale);
  const open = useUi((state) => state.open);
  const [expanded, setExpanded] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!expanded) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setExpanded(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [expanded]);

  if (auth.status !== 'signedIn') return null;
  const initial = auth.user.username.slice(0, 1).toUpperCase();
  const item = 'flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-start text-sm text-ink-200 hover:bg-ink-800';

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        aria-haspopup="menu"
        aria-label={t('account.menu')}
        data-testid="account-menu"
        className="grid size-8 place-items-center rounded-full lit text-xs font-semibold hover:brightness-125"
      >
        {initial}
      </button>
      {expanded && (
        <div role="menu" className="glass-menu absolute end-0 top-11 z-50 w-60 rounded-2xl p-1.5">
          <div className="border-b border-ink-700 px-2.5 pt-1.5 pb-2.5">
            <p className="truncate text-sm font-medium" dir="auto">
              {auth.user.username}
            </p>
            <p className="text-xs text-ink-400">{t(`role.${auth.user.role}`)}</p>
          </div>
          <div className="pt-1.5">
            <button type="button" role="menuitem" className={item} onClick={() => setLocale(nextLocale(locale))} data-testid="language-toggle">
              <span className="text-ink-400">{icons.globe}</span>
              <span lang={nextLocale(locale)}>{LOCALES[nextLocale(locale)].label}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              className={item}
              onClick={() => {
                setExpanded(false);
                open('settings');
              }}
              data-testid="settings"
            >
              <span className="text-ink-400">{icons.sliders}</span>
              {t('settings.title')}
            </button>
            <button
              type="button"
              role="menuitem"
              className={item}
              onClick={() => {
                setExpanded(false);
                navigate({ name: 'account' });
              }}
              data-testid="open-account"
            >
              <span className="text-ink-400">{icons.key}</span>
              {t('account.title')}
            </button>
            {auth.user.role !== 'member' && (
              <button
                type="button"
                role="menuitem"
                className={item}
                onClick={() => {
                  setExpanded(false);
                  navigate({ name: 'admin' });
                }}
                data-testid="open-admin"
              >
                <span className="text-ink-400">{icons.shield}</span>
                {t('admin.title')}
              </button>
            )}
            <button
              type="button"
              role="menuitem"
              className={item}
              onClick={() => {
                setExpanded(false);
                open('whatsNew');
              }}
              data-testid="version"
            >
              <span className="text-ink-400">{icons.gift}</span>
              <span className="flex-1">{t('topbar.whatsNew')}</span>
              <span className="font-mono text-xs text-ink-500">v{__APP_VERSION__}</span>
            </button>
            <div className="my-1 h-px bg-ink-700" />
            <button type="button" role="menuitem" className={item} onClick={() => void logOut()} data-testid="sign-out">
              <span className="text-ink-400">{icons.logout}</span>
              {t('account.signOut')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
