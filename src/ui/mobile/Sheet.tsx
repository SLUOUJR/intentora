import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useT } from '../../i18n';
import { icons } from '../icons';

// A bottom sheet over the canvas. It is not modal: the canvas stays visible
// above it so a selection made in the sheet can be seen immediately.
export function Sheet({ title, onClose, testId, children }: { title: string; onClose: () => void; testId?: string; children: ReactNode }) {
  const t = useT();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Portalled so every sheet shares one stacking order, below the top bar and
  // the bottom navigation.
  return createPortal(
    <div className="fixed inset-x-0 top-14 bottom-16 z-30 flex flex-col justify-end">
      <button type="button" aria-label={t('mobile.close')} className="min-h-[25vh] flex-1 cursor-default bg-black/40" onClick={onClose} />
      <section
        role="dialog"
        aria-label={title}
        data-testid={testId}
        className="flex max-h-[68vh] min-h-[38vh] flex-col overflow-hidden rounded-t-2xl border-t border-ink-700 bg-ink-900 shadow-[0_-20px_40px_rgba(0,0,0,0.5)]"
      >
        <header className="flex items-center px-4 pt-2">
          <span className="mx-auto h-1 w-10 rounded-full bg-ink-700" aria-hidden="true" />
        </header>
        <div className="flex items-center justify-between px-4 pt-2">
          <h2 className="text-sm font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label={t('mobile.close')} className="grid size-9 place-items-center rounded-lg text-ink-300 hover:bg-ink-800">
            {icons.close}
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{children}</div>
      </section>
    </div>,
    document.body,
  );
}
