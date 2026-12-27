import { useState, type SyntheticEvent } from 'react';
import { changePassword } from '../../api/auth';
import { ApiError } from '../../api/http';
import { useT, type MessageKey } from '../../i18n';
import { Button } from '../controls';
import { icons } from '../icons';
import { Modal, ModalHeader } from '../Modal';
import { errorKey } from './errors';

const inputClass = 'field h-10 px-3 text-sm';

export function PasswordDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [askCode, setAskCode] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; key: MessageKey } | null>(null);

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    if (next !== confirm) {
      setMessage({ tone: 'error', key: 'auth.mismatch' });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await changePassword(current, next, askCode ? code : undefined);
      setCurrent('');
      setNext('');
      setConfirm('');
      setCode('');
      setMessage({ tone: 'ok', key: 'account.passwordChanged' });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'codeRequired') setAskCode(true);
      setMessage({ tone: 'error', key: errorKey(error) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal labelledBy="password-title" onClose={onClose} className="w-[min(440px,94vw)]" testId="password-dialog">
      <form onSubmit={(event) => void submit(event)} className="flex min-h-0 flex-1 flex-col">
        <ModalHeader id="password-title" title={t('account.changePassword')} description={t('account.changePasswordBody')} icon={icons.key} onClose={onClose} />
        <div className="flex flex-col gap-4 px-5 py-5">
          {(
            [
              ['auth.currentPassword', current, setCurrent, 'current-password'],
              ['auth.newPassword', next, setNext, 'new-password'],
              ['auth.confirmPassword', confirm, setConfirm, 'new-password'],
            ] as const
          ).map(([label, value, setValue, autoComplete]) => (
            <label key={label} className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-ink-300">{t(label)}</span>
              <input className={inputClass} type="password" value={value} onChange={(event) => setValue(event.target.value)} autoComplete={autoComplete} maxLength={256} dir="ltr" required />
            </label>
          ))}
          {askCode && (
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-ink-300">{t('auth.code')}</span>
              <input className={`${inputClass} font-mono`} value={code} onChange={(event) => setCode(event.target.value)} autoComplete="one-time-code" maxLength={40} dir="ltr" required />
            </label>
          )}
          <p className="-mt-2 text-xs text-ink-500">{t('auth.passwordHint')}</p>
          {message && (
            <p role="status" className={`text-sm ${message.tone === 'ok' ? 'text-emerald-400' : 'text-red-400'}`}>
              {t(message.key)}
            </p>
          )}
        </div>
        <footer className="flex justify-end gap-2 border-t border-ink-800 px-5 py-3">
          <Button onClick={onClose}>{t('prompt.close')}</Button>
          <Button variant="primary" type="submit" disabled={busy}>
            {t('account.changePassword')}
          </Button>
        </footer>
      </form>
    </Modal>
  );
}
