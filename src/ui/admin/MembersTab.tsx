import { useCallback, useEffect, useState } from 'react';
import type { Plan } from '../../api/account';
import { assignPlan, createResetLink, deleteMember, fetchMembers, updateMember, type Member } from '../../api/admin';
import { formatRelativeTime, useLocaleStore, useT } from '../../i18n';
import { linkWithToken } from '../../router';
import { formatBytes, formatDate } from '../account/format';
import { UsageMeters } from '../account/PlanCard';
import { Button, SelectInput } from '../controls';
import { icons } from '../icons';
import { Modal, ModalHeader } from '../Modal';
import { CopyField } from '../shell/CopyField';
import { ErrorNote, Loading } from '../shell/PageShell';
import { useRemote, type Remote } from '../useRemote';
import { TermSelect } from './TermSelect';
import { termEnd, type Term } from './term';

type MemberPage = Awaited<ReturnType<typeof fetchMembers>>;

const PAGE = 25;
const SEARCH_DELAY_MS = 250;

function MemberDialog({ member, plans, owner, remote, onClose }: { member: Member; plans: Plan[]; owner: boolean; remote: Remote<MemberPage>; onClose: () => void }) {
  const t = useT();
  const [planId, setPlanId] = useState(member.plan?.id ?? '');
  const [term, setTerm] = useState<Term>('none');
  const [resetLink, setResetLink] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const suspended = member.status === 'suspended';
  const { busy, run } = remote;

  return (
    <Modal labelledBy="member-title" onClose={onClose} className="w-[min(600px,94vw)]" testId="member-dialog">
      <ModalHeader id="member-title" title={member.username} description={t('admin.memberBody')} onClose={onClose} />
      <div className="flex min-h-0 flex-col gap-6 overflow-y-auto px-5 py-5">
        {remote.error && <ErrorNote>{t(remote.error)}</ErrorNote>}
        <UsageMeters usage={member.usage} limits={member.limits} />

        <form
          className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]"
          onSubmit={(event) => {
            event.preventDefault();
            void run(() => assignPlan(member.id, planId, termEnd(term)));
          }}
        >
          <SelectInput label={t('admin.plan')} value={planId} options={plans.map((plan) => ({ value: plan.id, label: plan.name }))} onChange={setPlanId} />
          <TermSelect value={term} onChange={setTerm} />
          <Button variant="outline" type="submit" disabled={busy} testId="assign-plan">
            {t('admin.assign')}
          </Button>
        </form>

        {owner && (
          <div className="grid items-end gap-3 sm:grid-cols-2">
            <SelectInput
              label={t('admin.role')}
              value={member.role === 'admin' ? 'admin' : 'member'}
              options={[
                { value: 'member', label: t('role.member') },
                { value: 'admin', label: t('role.admin') },
              ]}
              onChange={(role) => void run(() => updateMember(member.id, { role }))}
            />
            <p className="text-xs leading-relaxed text-ink-400">{t('admin.roleHint')}</p>
          </div>
        )}

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={busy}
              testId="reset-link"
              onClick={() =>
                void run(async () => {
                  setResetLink(linkWithToken('reset', await createResetLink(member.id)));
                })
              }
            >
              {icons.key}
              {t('admin.resetLink')}
            </Button>
            <Button variant="outline" disabled={busy} testId="toggle-suspend" onClick={() => void run(() => updateMember(member.id, { status: suspended ? 'active' : 'suspended' }))}>
              {t(suspended ? 'admin.restore' : 'admin.suspend')}
            </Button>
            {owner && (
              <button type="button" onClick={() => setConfirmingDelete(true)} className="h-9 rounded-[10px] px-3 text-sm font-medium text-red-300 hover:bg-red-950/60">
                {t('admin.deleteMember')}
              </button>
            )}
          </div>
          {resetLink && (
            <>
              <CopyField label={t('admin.resetLink')} value={resetLink} testId="reset-link-value" />
              <p className="text-xs leading-relaxed text-ink-400">{t('admin.resetLinkHint')}</p>
            </>
          )}
          {confirmingDelete && (
            <div className="rounded-xl border border-red-400/40 p-3 text-sm">
              <p>{t('admin.deleteConfirm', { name: member.username })}</p>
              <div className="mt-3 flex justify-end gap-2">
                <Button onClick={() => setConfirmingDelete(false)}>{t('topbar.cancel')}</Button>
                <button
                  type="button"
                  disabled={busy}
                  className="h-9 rounded-[10px] bg-red-600 px-3 font-medium text-white hover:bg-red-500 disabled:opacity-40"
                  onClick={() => void run(() => deleteMember(member.id)).then((deleted) => deleted && onClose())}
                >
                  {t('admin.deleteMember')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

export function MembersTab({ plans, owner, currentUserId }: { plans: Plan[]; owner: boolean; currentUserId: string }) {
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  const load = useCallback(() => fetchMembers(search, offset), [search, offset]);
  const remote = useRemote(load);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(query.trim());
      setOffset(0);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query]);

  if (!remote.value) return remote.error ? <ErrorNote>{t(remote.error)}</ErrorNote> : <Loading />;
  const { members, total } = remote.value;
  const open = members.find((member) => member.id === openId);
  const manageable = (member: Member) => member.id !== currentUserId && member.role !== 'owner' && (member.role === 'member' || owner);

  return (
    <section className="glass rounded-[20px] p-5 sm:p-6">
      <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('admin.searchMembers')} aria-label={t('admin.searchMembers')} className="field h-9 max-w-72 px-3 text-sm" data-testid="member-search" />
      {remote.error && !open && (
        <div className="mt-4">
          <ErrorNote>{t(remote.error)}</ErrorNote>
        </div>
      )}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs text-ink-400">
            <tr className="[&>th]:pb-2 [&>th]:text-start [&>th]:font-medium">
              <th>{t('auth.username')}</th>
              <th>{t('admin.plan')}</th>
              <th className="max-sm:hidden">{t('plan.projects')}</th>
              <th className="max-sm:hidden">{t('plan.storage')}</th>
              <th className="max-sm:hidden">{t('admin.lastSeen')}</th>
              <th>
                <span className="sr-only">{t('admin.manage')}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-800">
            {members.map((member) => (
              <tr key={member.id} data-testid="member-row" className="[&>td]:py-3 [&>td]:pe-4">
                <td>
                  <bdi className="font-medium">{member.username}</bdi>
                  <span className="mt-0.5 flex gap-2 text-xs text-ink-400">
                    {t(`role.${member.role}`)}
                    {member.twoFactor && <span className="text-emerald-400">{t('admin.twoFactorOn')}</span>}
                    {member.status === 'suspended' && <span className="text-red-300">{t('admin.suspended')}</span>}
                  </span>
                </td>
                <td>
                  <bdi>{member.plan?.name ?? '—'}</bdi>
                  {member.expiresAt && <span className="block text-xs text-ink-400">{t('plan.until', { date: formatDate(locale, member.expiresAt) })}</span>}
                </td>
                <td className="tabular-nums max-sm:hidden">{member.usage.projects}</td>
                <td className="max-sm:hidden">
                  <bdi>{formatBytes(locale, member.usage.storageBytes)}</bdi>
                </td>
                <td className="text-ink-300 max-sm:hidden">{member.lastSeenAt ? formatRelativeTime(locale, new Date(member.lastSeenAt)) : '—'}</td>
                <td className="text-end">
                  {manageable(member) && (
                    <Button variant="outline" onClick={() => setOpenId(member.id)} testId={`manage-${member.username}`}>
                      {t('admin.manage')}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {members.length === 0 && <p className="py-6 text-center text-sm text-ink-400">{t('admin.noMembers')}</p>}
      </div>
      {total > PAGE && (
        <div className="mt-4 flex items-center justify-end gap-3 text-sm text-ink-400">
          <span>{t('admin.range', { from: offset + 1, to: offset + members.length, total })}</span>
          <Button variant="outline" disabled={offset === 0} onClick={() => setOffset(offset - PAGE)}>
            {t('admin.previous')}
          </Button>
          <Button variant="outline" disabled={offset + PAGE >= total} onClick={() => setOffset(offset + PAGE)}>
            {t('admin.next')}
          </Button>
        </div>
      )}
      {open && <MemberDialog key={open.id} member={open} plans={plans} owner={owner} remote={remote} onClose={() => setOpenId(null)} />}
    </section>
  );
}
