import { useState } from 'react';
import { approveRequest, declineRequest, setSignup, type Overview, type Release } from '../../api/admin';
import { formatNumber, formatRelativeTime, useLocaleStore, useT } from '../../i18n';
import { formatBytes } from '../account/format';
import { Button, Segmented } from '../controls';
import { Card } from '../shell/PageShell';
import type { Remote } from '../useRemote';
import { TermSelect } from './TermSelect';
import { termEnd, type Term } from './term';

function Requests({ overview, remote }: { overview: Overview; remote: Remote<Overview> }) {
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  const [term, setTerm] = useState<Term>('month');
  if (overview.requests.length === 0) return <Card title={t('admin.requests')} description={t('admin.noRequests')} />;
  return (
    <Card title={t('admin.requests')} description={t('admin.requestsBody')} testId="plan-requests" aside={<TermSelect value={term} onChange={setTerm} />}>
      <ul className="divide-y divide-ink-800">
        {overview.requests.map((request) => (
          <li key={request.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
            <div className="me-auto min-w-0">
              <p>
                <bdi className="font-medium">{request.username}</bdi> <span className="text-ink-400">{t('admin.wants', { plan: overview.plans.find((plan) => plan.id === request.planId)?.name ?? '' })}</span>
              </p>
              {request.note && (
                <p className="mt-1 max-w-lg whitespace-pre-wrap text-ink-300" dir="auto">
                  {request.note}
                </p>
              )}
              <p className="mt-1 text-xs text-ink-500">{formatRelativeTime(locale, new Date(request.createdAt))}</p>
            </div>
            <Button disabled={remote.busy} onClick={() => void remote.run(() => declineRequest(request.id))}>
              {t('admin.decline')}
            </Button>
            <Button variant="primary" disabled={remote.busy} onClick={() => void remote.run(() => approveRequest(request.id, termEnd(term)))} testId="approve-request">
              {t('admin.approve')}
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ReleaseCard({ release }: { release: Release }) {
  const t = useT();
  return (
    <Card title={t('admin.release')} description={release.status === 'source' ? t('admin.release.source') : t(`admin.release.${release.status}`, { version: release.version })} testId="release-card">
      {release.status === 'changed' && (
        <ul className="max-h-48 overflow-y-auto font-mono text-xs text-amber-300" dir="ltr">
          {release.files.map((file) => (
            <li key={file}>{file}</li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function OverviewTab({ overview, remote, owner }: { overview: Overview; remote: Remote<Overview>; owner: boolean }) {
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  const { totals } = overview;
  const figures = [
    { label: t('admin.members'), value: formatNumber(locale, totals.members) },
    { label: t('admin.activeThisWeek'), value: formatNumber(locale, totals.activeThisWeek) },
    { label: t('plan.projects'), value: formatNumber(locale, totals.projects) },
    { label: t('plan.storage'), value: formatBytes(locale, totals.storageBytes) },
  ];
  return (
    <>
      <dl className="glass grid grid-cols-2 gap-y-5 rounded-[20px] p-5 sm:grid-cols-4 sm:p-6">
        {figures.map((figure) => (
          <div key={figure.label}>
            <dt className="text-sm text-ink-400">{figure.label}</dt>
            <dd className="mt-1 text-2xl font-medium tabular-nums">
              <bdi>{figure.value}</bdi>
            </dd>
          </div>
        ))}
      </dl>
      <Requests overview={overview} remote={remote} />
      <Card
        title={t('admin.signup')}
        description={t(overview.signup === 'open' ? 'admin.signup.openBody' : 'admin.signup.inviteBody')}
        aside={
          owner && (
            <Segmented
              label={t('admin.signup')}
              value={overview.signup}
              options={[
                { value: 'invite', label: t('admin.signup.invite') },
                { value: 'open', label: t('admin.signup.open') },
              ]}
              onChange={(signup) => void remote.run(() => setSignup(signup))}
              testIdPrefix="signup"
            />
          )
        }
      />
      <ReleaseCard release={overview.release} />
    </>
  );
}
