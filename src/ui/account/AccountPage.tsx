import { useState, type ReactNode } from 'react';
import { deleteAccount, disableTwoFactor, exportAccount, fetchAccount, signOutDevice, signOutOtherDevices, startTwoFactor, type Account } from '../../api/account';
import { useAuth } from '../../api/auth';
import { formatRelativeTime, useLocaleStore, useT } from '../../i18n';
import { downloadText } from '../../persistence/projectFile';
import { navigate } from '../../router';
import { useUi } from '../../store/uiStore';
import { Button } from '../controls';
import { Card, ErrorNote, Loading, PageShell } from '../shell/PageShell';
import { useRemote, type Remote } from '../useRemote';
import { EventList } from './EventList';
import { deviceName } from './format';
import { IdentityDialog } from './IdentityDialog';
import { PlanCard } from './PlanCard';
import { TwoFactorSetup } from './TwoFactorSetup';

function Line({ title, body, children }: { title: string; body: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-ink-800 py-4 first:pt-0 last:border-b-0 last:pb-0">
      <div className="me-auto min-w-0 flex-1 basis-60">
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-0.5 text-sm text-ink-400">{body}</p>
      </div>
      {children}
    </div>
  );
}

function SecurityCard({ account, remote }: { account: Account; remote: Remote<Account> }) {
  const t = useT();
  const open = useUi((state) => state.open);
  const [confirming, setConfirming] = useState(false);
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const on = account.twoFactor;

  return (
    <Card title={t('account.security')} testId="security-card">
      <Line title={t('auth.password')} body={t('account.changePasswordBody')}>
        <Button variant="outline" onClick={() => open('password')} testId="change-password">
          {t('account.changePassword')}
        </Button>
      </Line>
      <Line title={t('twoFactor.title')} body={on ? t('twoFactor.on', { n: account.recoveryCodesLeft }) : t('twoFactor.off')}>
        <Button variant={on ? 'outline' : 'primary'} onClick={() => setConfirming(true)} testId="two-factor">
          {t(on ? 'twoFactor.turnOff' : 'twoFactor.turnOn')}
        </Button>
      </Line>
      {confirming && (
        <IdentityDialog
          title={t('twoFactor.title')}
          description={t(on ? 'twoFactor.offConfirm' : 'account.confirmIdentity')}
          action={t(on ? 'twoFactor.turnOff' : 'account.continue')}
          onClose={() => setConfirming(false)}
          onConfirm={async (identity) => {
            if (on) {
              await disableTwoFactor(identity);
              await remote.reload();
            } else setSetup(await startTwoFactor(identity));
            setConfirming(false);
          }}
        />
      )}
      {setup && (
        <TwoFactorSetup
          {...setup}
          onClose={() => {
            setSetup(null);
            void remote.reload();
          }}
        />
      )}
    </Card>
  );
}

function DevicesCard({ account, remote }: { account: Account; remote: Remote<Account> }) {
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  return (
    <Card
      title={t('account.devices')}
      description={t('account.devicesBody')}
      testId="devices-card"
      aside={
        account.devices.length > 1 && (
          <Button variant="outline" disabled={remote.busy} onClick={() => void remote.run(signOutOtherDevices)} testId="sign-out-others">
            {t('account.signOutOthers')}
          </Button>
        )
      }
    >
      <ul className="divide-y divide-ink-800">
        {account.devices.map((device) => (
          <li key={device.id} className="flex items-center gap-3 py-2.5 text-sm">
            <div className="me-auto min-w-0">
              <p className="truncate" title={device.userAgent}>
                <bdi>{deviceName(device.userAgent) ?? t('account.unknownDevice')}</bdi>
              </p>
              <p className="text-xs text-ink-400">{device.current ? t('account.thisDevice') : t('account.lastSeen', { time: formatRelativeTime(locale, new Date(device.lastSeenAt)) })}</p>
            </div>
            {!device.current && (
              <Button disabled={remote.busy} onClick={() => void remote.run(() => signOutDevice(device.id))}>
                {t('account.signOut')}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function DataCard({ remote, owner }: { remote: Remote<Account>; owner: boolean }) {
  const t = useT();
  const [deleting, setDeleting] = useState(false);
  return (
    <Card title={t('account.data')} testId="data-card">
      <Line title={t('account.export')} body={t('account.exportBody')}>
        <Button
          variant="outline"
          disabled={remote.busy}
          testId="export-account"
          onClick={() => void remote.run(async () => downloadText('intentora-account.json', JSON.stringify(await exportAccount(), null, 2), 'application/json'))}
        >
          {t('topbar.export')}
        </Button>
      </Line>
      {!owner && (
        <Line title={t('account.delete')} body={t('account.deleteBody')}>
          <button type="button" onClick={() => setDeleting(true)} className="h-9 rounded-[10px] border border-red-400/40 px-3 text-sm font-medium text-red-300 hover:bg-red-950/60" data-testid="delete-account">
            {t('account.delete')}
          </button>
        </Line>
      )}
      {deleting && (
        <IdentityDialog
          title={t('account.delete')}
          description={t('account.deleteBody')}
          action={t('account.delete')}
          danger
          onClose={() => setDeleting(false)}
          onConfirm={async (identity) => {
            await deleteAccount(identity);
            navigate({ name: 'projects' }, { replace: true });
            useAuth.getState().expire();
          }}
        />
      )}
    </Card>
  );
}

export function AccountPage() {
  const t = useT();
  const remote = useRemote(fetchAccount);
  const owner = useAuth((store) => store.state.status === 'signedIn' && store.state.user.role === 'owner');
  const account = remote.value;
  return (
    <PageShell title={t('account.title')} description={t('account.intro')}>
      {remote.error && <ErrorNote>{t(remote.error)}</ErrorNote>}
      {account ? (
        <>
          <PlanCard account={account} remote={remote} />
          <SecurityCard account={account} remote={remote} />
          <DevicesCard account={account} remote={remote} />
          <Card title={t('account.activity')} description={t('account.activityBody')}>
            <EventList events={account.events} />
          </Card>
          <DataCard remote={remote} owner={owner} />
        </>
      ) : (
        !remote.error && <Loading />
      )}
    </PageShell>
  );
}
