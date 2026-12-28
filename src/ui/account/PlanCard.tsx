import { useState } from 'react';
import { cancelPlanRequest, requestPlan, type Account, type CurrentPlan, type Limits, type Plan } from '../../api/account';
import { formatNumber, useLocaleStore, useT } from '../../i18n';
import { Button, TextInput } from '../controls';
import { Card } from '../shell/PageShell';
import type { Remote } from '../useRemote';
import { formatBytes, formatDate, isolate } from './format';

function Meter({ label, used, limit, format }: { label: string; used: number; limit: number; format: (value: number) => string }) {
  const share = Math.min(1, used / limit);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-ink-300">{label}</span>
        <bdi className="tabular-nums" dir="ltr">
          {format(used)} / {format(limit)}
        </bdi>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink-700" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.min(used, limit)}>
        <div className={`h-full rounded-full ${share >= 1 ? 'bg-red-400' : share >= 0.8 ? 'bg-amber-400' : 'bg-signal'}`} style={{ width: `${share * 100}%` }} />
      </div>
    </div>
  );
}

export function UsageMeters({ usage, limits }: Pick<CurrentPlan, 'usage' | 'limits'>) {
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  const count = (value: number) => formatNumber(locale, value);
  return (
    <div className="grid gap-x-8 gap-y-4 sm:grid-cols-3">
      <Meter label={t('plan.projects')} used={usage.projects} limit={limits.projects} format={count} />
      <Meter label={t('plan.blocks')} used={usage.blocks} limit={limits.blocks} format={count} />
      <Meter label={t('plan.storage')} used={usage.storageBytes} limit={limits.storageBytes} format={(value) => formatBytes(locale, value)} />
    </div>
  );
}

function LimitList({ limits }: { limits: Limits }) {
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  return (
    <ul className="mt-3 flex flex-col gap-1.5 text-sm text-ink-300">
      <li>{t('plan.limit.projects', { n: limits.projects })}</li>
      <li>{t('plan.limit.versions', { n: limits.versions })}</li>
      <li>{t('plan.limit.blocks', { n: limits.blocks })}</li>
      <li>{t('plan.limit.storage', { size: isolate(formatBytes(locale, limits.storageBytes)) })}</li>
    </ul>
  );
}

export function PlanCard({ account, remote }: { account: Account; remote: Remote<Account> }) {
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  const [chosen, setChosen] = useState<Plan | null>(null);
  const [note, setNote] = useState('');
  const { plan, request, plans } = account;
  const requested = plans.find((candidate) => candidate.id === request?.planId);

  const submit = async () => {
    if (chosen && (await remote.run(() => requestPlan(chosen.id, note.trim())))) {
      setChosen(null);
      setNote('');
    }
  };

  return (
    <Card
      title={plan ? t('plan.current', { name: plan.name }) : t('plan.owner')}
      description={plan ? (account.expiresAt ? t('plan.until', { date: formatDate(locale, account.expiresAt) }) : t('plan.noEnd')) : t('plan.ownerBody')}
      testId="plan-card"
    >
      <UsageMeters usage={account.usage} limits={account.limits} />
      {plan && (
        <>
          <ul className="mt-6 grid gap-3 sm:grid-cols-3">
            {plans.map((candidate) => {
              const current = candidate.id === plan.id;
              return (
                <li key={candidate.id} className={`flex flex-col rounded-2xl border p-4 ${current ? 'lit border-transparent' : 'border-ink-700'}`} data-testid={`plan-${candidate.id}`}>
                  <span className="font-semibold">
                    <bdi>{candidate.name}</bdi>
                  </span>
                  <LimitList limits={candidate.limits} />
                  <div className="mt-4 flex flex-1 items-end">
                    {current ? (
                      <span className="flex h-9 items-center text-sm text-ink-400">{t('plan.yours')}</span>
                    ) : (
                      <Button variant="outline" disabled={remote.busy || request !== null} onClick={() => setChosen(candidate)} testId={`request-${candidate.id}`}>
                        {t('plan.request')}
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {request && (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-ink-700 p-4 text-sm" role="status" data-testid="plan-request">
              <p className="me-auto">{t('plan.pending', { name: requested?.name ?? '' })}</p>
              <Button disabled={remote.busy} onClick={() => void remote.run(cancelPlanRequest)}>
                {t('plan.cancelRequest')}
              </Button>
            </div>
          )}
          {chosen && !request && (
            <form
              className="mt-4 flex flex-col gap-3 rounded-2xl border border-ink-700 p-4"
              onSubmit={(event) => {
                event.preventDefault();
                void submit();
              }}
            >
              <TextInput label={t('plan.note', { name: chosen.name })} value={note} maxLength={500} multiline onChange={setNote} />
              <div className="flex justify-end gap-2">
                <Button onClick={() => setChosen(null)}>{t('topbar.cancel')}</Button>
                <Button variant="primary" type="submit" disabled={remote.busy} testId="send-request">
                  {t('plan.send')}
                </Button>
              </div>
            </form>
          )}
        </>
      )}
    </Card>
  );
}
