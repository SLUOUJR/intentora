import { useMemo, useState, type SyntheticEvent } from 'react';
import { encode } from 'uqr';
import { enableTwoFactor } from '../../api/account';
import { useT, type MessageKey } from '../../i18n';
import { downloadText } from '../../persistence/projectFile';
import { errorKey } from '../auth/errors';
import { Button } from '../controls';
import { icons } from '../icons';
import { Modal, ModalHeader } from '../Modal';
import { CopyField } from '../shell/CopyField';
import { ErrorNote } from '../shell/PageShell';

function QrCode({ text, label }: { text: string; label: string }) {
  const { size, path } = useMemo(() => {
    const { data, size } = encode(text, { border: 2 });
    return { size, path: data.flatMap((row, y) => row.flatMap((dark, x) => (dark ? [`M${x} ${y}h1v1h-1z`] : []))).join('') };
  }, [text]);
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} className="mx-auto size-48 rounded-xl bg-white" shapeRendering="crispEdges">
      <path d={path} fill="#000" />
    </svg>
  );
}

export function TwoFactorSetup({ secret, uri, onClose }: { secret: string; uri: string; onClose: () => void }) {
  const t = useT();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setRecoveryCodes(await enableTwoFactor(code));
    } catch (failure) {
      setError(errorKey(failure));
    } finally {
      setBusy(false);
    }
  };

  if (recoveryCodes) {
    return (
      <Modal labelledBy="recovery-title" onClose={onClose} className="w-[min(460px,94vw)]" testId="recovery-codes">
        <ModalHeader id="recovery-title" title={t('twoFactor.recoveryTitle')} description={t('twoFactor.recoveryBody')} icon={icons.shield} onClose={onClose} />
        <ul className="grid gap-2 overflow-y-auto px-5 py-5 font-mono text-sm sm:grid-cols-2" dir="ltr">
          {recoveryCodes.map((recovery) => (
            <li key={recovery} className="rounded-lg bg-black/20 px-3 py-2 text-center">
              {recovery}
            </li>
          ))}
        </ul>
        <footer className="flex justify-end gap-2 border-t border-ink-800 px-5 py-3">
          <Button variant="outline" onClick={() => downloadText('intentora-recovery-codes.txt', recoveryCodes.join('\n'), 'text/plain')}>
            {icons.download}
            {t('twoFactor.saveCodes')}
          </Button>
          <Button variant="primary" onClick={onClose} testId="recovery-done">
            {t('twoFactor.codesSaved')}
          </Button>
        </footer>
      </Modal>
    );
  }

  return (
    <Modal labelledBy="two-factor-title" onClose={onClose} className="w-[min(460px,94vw)]" testId="two-factor-setup">
      <form onSubmit={(event) => void submit(event)} className="flex min-h-0 flex-1 flex-col">
        <ModalHeader id="two-factor-title" title={t('twoFactor.title')} description={t('twoFactor.scan')} icon={icons.shield} onClose={onClose} />
        <div className="flex min-h-0 flex-col gap-4 overflow-y-auto px-5 py-5">
          <QrCode text={uri} label={t('twoFactor.qr')} />
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-ink-300">{t('twoFactor.manual')}</span>
            <CopyField label={t('twoFactor.manual')} value={secret} testId="two-factor-secret" />
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-ink-300">{t('twoFactor.enterCode')}</span>
            <input className="field h-11 px-3 text-center font-mono text-lg tracking-[0.4em]" value={code} onChange={(event) => setCode(event.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={7} dir="ltr" required data-testid="two-factor-code" />
          </label>
          {error && <ErrorNote>{t(error)}</ErrorNote>}
        </div>
        <footer className="flex justify-end gap-2 border-t border-ink-800 px-5 py-3">
          <Button onClick={onClose}>{t('topbar.cancel')}</Button>
          <Button variant="primary" type="submit" disabled={busy} testId="two-factor-enable">
            {t('twoFactor.turnOn')}
          </Button>
        </footer>
      </form>
    </Modal>
  );
}
