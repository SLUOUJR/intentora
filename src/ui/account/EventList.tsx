import type { AuditEvent } from '../../api/account';
import { formatRelativeTime, useLocaleStore, useT } from '../../i18n';

export function EventList({ events, showPeople = false }: { events: AuditEvent[]; showPeople?: boolean }) {
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  return (
    <ul className="divide-y divide-ink-800">
      {events.map((event) => {
        const people = [...new Set([event.actor, event.target])].filter((name) => name !== null);
        return (
          <li key={event.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2.5 text-sm">
            <span className={event.action === 'loginFailed' ? 'text-amber-300' : 'text-ink-100'}>{t(`event.${event.action}`)}</span>
            {event.detail && (
              <bdi className="font-mono text-xs text-ink-400">{event.detail}</bdi>
            )}
            {showPeople && people.length > 0 && <bdi className="text-ink-300">{people.join(' · ')}</bdi>}
            <span className="ms-auto flex items-baseline gap-3 text-xs text-ink-500">
              {event.address && <bdi className="font-mono">{event.address}</bdi>}
              <time dateTime={event.at}>{formatRelativeTime(locale, new Date(event.at))}</time>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
