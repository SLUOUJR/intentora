import { useState } from 'react';
import type { Limits, Plan } from '../../api/account';
import { savePlan, type Overview } from '../../api/admin';
import { useT } from '../../i18n';
import { Button, NumberInput, TextInput } from '../controls';
import { Card } from '../shell/PageShell';
import type { Remote } from '../useRemote';

const MEGABYTE = 1024 ** 2;

function PlanEditor({ plan, owner, remote }: { plan: Plan; owner: boolean; remote: Remote<Overview> }) {
  const t = useT();
  const [draft, setDraft] = useState(plan);
  const changed = JSON.stringify(draft) !== JSON.stringify(plan);
  const setLimit = (key: keyof Limits, value: number) => setDraft({ ...draft, limits: { ...draft.limits, [key]: value } });
  return (
    <Card
      title={plan.name}
      {...(plan.isDefault ? { description: t('admin.defaultPlan') } : {})}
      testId={`edit-plan-${plan.id}`}
      aside={
        owner && !plan.isDefault && (
          <Button disabled={remote.busy} onClick={() => void remote.run(() => savePlan({ ...plan, isDefault: true }))}>
            {t('admin.makeDefault')}
          </Button>
        )
      }
    >
      <fieldset disabled={!owner} className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <TextInput label={t('admin.planName')} value={draft.name} maxLength={40} required onChange={(name) => setDraft({ ...draft, name })} />
        <NumberInput label={t('plan.projects')} value={draft.limits.projects} min={1} max={500} onChange={(value) => setLimit('projects', value)} />
        <NumberInput label={t('admin.versions')} value={draft.limits.versions} min={1} max={40} onChange={(value) => setLimit('versions', value)} />
        <NumberInput label={t('plan.blocks')} value={draft.limits.blocks} min={1} max={100} onChange={(value) => setLimit('blocks', value)} />
        <NumberInput label={t('admin.storageMb')} value={Math.round(draft.limits.storageBytes / MEGABYTE)} min={1} max={51_200} onChange={(value) => setLimit('storageBytes', value * MEGABYTE)} />
      </fieldset>
      {changed && (
        <div className="mt-4 flex justify-end gap-2">
          <Button onClick={() => setDraft(plan)}>{t('topbar.cancel')}</Button>
          <Button variant="primary" disabled={remote.busy} onClick={() => void remote.run(() => savePlan(draft))} testId={`save-plan-${plan.id}`}>
            {t('admin.savePlan')}
          </Button>
        </div>
      )}
    </Card>
  );
}

export function PlansTab({ overview, remote, owner }: { overview: Overview; remote: Remote<Overview>; owner: boolean }) {
  const t = useT();
  return (
    <>
      <p className="max-w-2xl text-sm leading-relaxed text-ink-400">{t('admin.plansBody')}</p>
      {overview.plans.map((plan) => (
        <PlanEditor key={JSON.stringify(plan)} plan={plan} owner={owner} remote={remote} />
      ))}
    </>
  );
}
