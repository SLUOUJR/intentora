import { useState } from 'react';
import { createInvite, revokeInvite, type Overview } from '../../api/admin';
import { useLocaleStore, useT } from '../../i18n';
import { linkWithToken } from '../../router';
import { formatDate } from '../account/format';
import { Button, SelectInput } from '../controls';
import { CopyField } from '../shell/CopyField';
import { Card } from '../shell/PageShell';
import type { Remote } from '../useRemote';

export function InvitesTab({ overview, remote }: { overview: Overview; remote: Remote<Overview> }) {
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  const [planId, setPlanId] = useState('');
  const [link, setLink] = useState<string | null>(null);
  const planName = (id: string | null) => overview.plans.find((plan) => (id ? plan.id === id : plan.isDefault))?.name ?? '';

  return (
    <Card title={t('admin.invites')} description={t('admin.invitesBody')} testId="invites">
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void remote.run(async () => {
            setLink(linkWithToken('join', await createInvite(planId || null)));
          });
        }}
      >
        <div className="w-56">
          <SelectInput label={t('admin.plan')} value={planId} options={overview.plans.map((plan) => ({ value: plan.isDefault ? '' : plan.id, label: plan.name }))} onChange={setPlanId} />
        </div>
        <Button variant="primary" type="submit" disabled={remote.busy} testId="create-invite">
          {t('admin.createInvite')}
        </Button>
      </form>
      {link && (
        <div className="mt-4 flex flex-col gap-2">
          <CopyField key={link} label={t('admin.inviteLink')} value={link} testId="invite-link" />
          <p className="text-xs text-ink-400">{t('admin.inviteLinkHint')}</p>
        </div>
      )}
      {overview.invites.length > 0 && (
        <ul className="mt-5 divide-y divide-ink-800">
          {overview.invites.map((invite) => (
            <li key={invite.id} className="flex items-center gap-3 py-2.5 text-sm">
              <span className="me-auto">
                <bdi>{planName(invite.planId)}</bdi> <span className="text-ink-400">{t('plan.until', { date: formatDate(locale, invite.expiresAt) })}</span>
              </span>
              <Button disabled={remote.busy} onClick={() => void remote.run(() => revokeInvite(invite.id))}>
                {t('admin.revoke')}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
