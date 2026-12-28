import { useState } from 'react';
import { useAuth } from '../../api/auth';
import { fetchOverview } from '../../api/admin';
import { useT } from '../../i18n';
import { ErrorNote, Loading, PageShell } from '../shell/PageShell';
import { useRemote } from '../useRemote';
import { ActivityTab } from './ActivityTab';
import { InvitesTab } from './InvitesTab';
import { MembersTab } from './MembersTab';
import { OverviewTab } from './OverviewTab';
import { PlansTab } from './PlansTab';

const TABS = ['overview', 'members', 'plans', 'invites', 'activity'] as const;
type Tab = (typeof TABS)[number];

export function AdminPage({ owner }: { owner: boolean }) {
  const t = useT();
  const [tab, setTab] = useState<Tab>('overview');
  const remote = useRemote(fetchOverview);
  const userId = useAuth((store) => (store.state.status === 'signedIn' ? store.state.user.id : ''));
  const overview = remote.value;

  return (
    <PageShell title={t('admin.title')} description={t('admin.intro')}>
      <nav aria-label={t('admin.title')} className="flex gap-1 overflow-x-auto">
        {TABS.map((value) => (
          <button
            key={value}
            type="button"
            aria-current={tab === value ? 'page' : undefined}
            onClick={() => {
              setTab(value);
              void remote.reload();
            }}
            className={`flex h-9 shrink-0 items-center gap-2 rounded-[10px] px-3 text-sm transition-colors ${tab === value ? 'lit' : 'text-ink-300 hover:bg-ink-800 hover:text-ink-100'}`}
            data-testid={`admin-${value}`}
          >
            {t(`admin.${value}`)}
            {value === 'overview' && overview !== null && overview.requests.length > 0 && (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-amber-500 px-1 text-[11px] font-bold text-ink-950 tabular-nums">{overview.requests.length}</span>
            )}
          </button>
        ))}
      </nav>
      {remote.error && <ErrorNote>{t(remote.error)}</ErrorNote>}
      {overview ? (
        <>
          {tab === 'overview' && <OverviewTab overview={overview} remote={remote} owner={owner} />}
          {tab === 'members' && <MembersTab plans={overview.plans} owner={owner} currentUserId={userId} />}
          {tab === 'plans' && <PlansTab overview={overview} remote={remote} owner={owner} />}
          {tab === 'invites' && <InvitesTab overview={overview} remote={remote} />}
          {tab === 'activity' && <ActivityTab />}
        </>
      ) : (
        !remote.error && <Loading />
      )}
    </PageShell>
  );
}
