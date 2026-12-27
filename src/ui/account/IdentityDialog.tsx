import { useState, type SyntheticEvent } from 'react';
import type { Identity } from '../../api/account';
import { ApiError } from '../../api/http';
import { useT, type MessageKey } from '../../i18n';
import { errorKey } from '../auth/errors';
import { Button } from '../controls';
import { icons } from '../icons';
import { Modal, ModalHeader } from '../Modal';
import { ErrorNote } from '../shell/PageShell';

const inputClass = 'field h-10 px-3 text-sm';

// Asks for the password again, and for a sign-in code once the server wants one.
export function IdentityDialog({ title, description, action, danger = false, onConfirm, onClose }: { title: string; description: string; action: string; danger?: boolean; onConfirm: (identity: Identity) => Promise<void>; onClose: () => void }) {
  const t = useT();
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [askCode, setAskCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onConfirm(askCode ? { password, code } : { password });
    } catch (failure) {
      if (!askCode && failure instanceof ApiError && failure.code === 'codeRequired') setAskCode(true);
      else setError(errorKey(failure));
      setBusy(false);
    }
  };

  return (
    <Modal labelledBy="identity-title" onClose={onClose} className="w-[min(440px,94vw)]" testId="identity-dialog">
      <form onSubmit={(event) => void submit(event)} className="flex min-h-0 flex-1 flex-col">
        <ModalHeader id="identity-title" title={title} description={description} icon={icons.shield} onClose={onClose} />
        <div className="flex flex-col gap-4 px-5 py-5">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-ink-300">{t('auth.currentPassword')}</span>
            <input className={inputClass} type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" maxLength={256} dir="ltr" required autoFocus />
          </label>
          {askCode && (
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-ink-300">{t('auth.code')}</span>
              <input className={`${inputClass} font-mono`} value={code} onChange={(event) => setCode(event.target.value)} autoComplete="one-time-code" maxLength={40} dir="ltr" required autoFocus />
              <span className="text-xs text-ink-500">{t('auth.codeHint')}</span>
            </label>
          )}
          {error && <ErrorNote>{t(error)}</ErrorNote>}
        </div>
        <footer className="flex justify-end gap-2 border-t border-ink-800 px-5 py-3">
          <Button onClick={onClose}>{t('topbar.cancel')}</Button>
          {danger ? (
            <button type="submit" disabled={busy} className="h-9 rounded-[10px] bg-red-600 px-3 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-40" data-testid="identity-confirm">
              {action}
            </button>
          ) : (
            <Button variant="primary" type="submit" disabled={busy} testId="identity-confirm">
              {action}
            </Button>
          )}
        </footer>
      </form>
    </Modal>
  );
}
