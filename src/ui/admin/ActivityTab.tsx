import { useCallback, useState } from 'react';
import type { AuditEvent } from '../../api/account';
import { fetchActivity } from '../../api/admin';
import { useT } from '../../i18n';
import { EventList } from '../account/EventList';
import { Button } from '../controls';
import { Card, ErrorNote, Loading } from '../shell/PageShell';
import { useRemote } from '../useRemote';

export function ActivityTab() {
  const t = useT();
  const [before, setBefore] = useState<number | null>(null);
  const [earlier, setEarlier] = useState<AuditEvent[]>([]);
  const load = useCallback(() => fetchActivity(before), [before]);
  const remote = useRemote(load);
  if (!remote.value) return remote.error ? <ErrorNote>{t(remote.error)}</ErrorNote> : <Loading />;
  const { events, more } = remote.value;
  // While the next page loads, the shown one is already part of `earlier`.
  const shown = [...earlier, ...events.filter((event) => !earlier.some((known) => known.id === event.id))];
  return (
    <Card title={t('admin.activity')} description={t('admin.activityBody')} testId="activity">
      <EventList events={shown} showPeople />
      {more && (
        <div className="mt-4 flex justify-center">
          <Button
            variant="outline"
            onClick={() => {
              setEarlier(shown);
              setBefore(shown.at(-1)?.id ?? null);
            }}
          >
            {t('admin.showMore')}
          </Button>
        </div>
      )}
    </Card>
  );
}
