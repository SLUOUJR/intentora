import { useEffect, useRef, type ReactNode } from 'react';
import { useT } from '../i18n';
import { icons } from './icons';

export function Modal({
  labelledBy,
  onClose,
  className,
  testId,
  children,
}: {
  labelledBy: string;
  onClose: () => void;
  className: string;
  testId?: string;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
      aria-labelledby={labelledBy}
      data-testid={testId}
      className={`m-auto flex flex-col overflow-hidden rounded-2xl border border-ink-700 bg-ink-900 p-0 text-ink-100 shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm max-md:h-full max-md:max-h-none max-md:w-full max-md:max-w-none max-md:rounded-none max-md:border-0 ${className}`}
    >
      {children}
    </dialog>
  );
}

export function ModalHeader({ id, title, description, icon, onClose, aside, children }: { id: string; title: string; description?: string; icon?: ReactNode; onClose: () => void; aside?: ReactNode; children?: ReactNode }) {
  const t = useT();
  return (
    <header className="border-b border-ink-800 px-5 py-4">
      <div className="flex items-start gap-3">
        <div className="me-auto min-w-0">
          <h2 id={id} className="flex items-center gap-2 text-base font-semibold tracking-tight">
            {icon && <span className="text-signal">{icon}</span>}
            {title}
          </h2>
          {description && <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-400">{description}</p>}
        </div>
        {aside}
        <button type="button" onClick={onClose} aria-label={t('prompt.close')} className="-me-1.5 -mt-1 grid size-8 shrink-0 place-items-center rounded-md text-ink-400 hover:bg-ink-800 hover:text-ink-100" data-testid="modal-close">
          {icons.close}
        </button>
      </div>
      {children && <div className="mt-3 flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

// Status text sits on its own row on phones so the buttons keep a steady layout.
export function ModalFooter({ status, children }: { status?: ReactNode; children: ReactNode }) {
  return (
    <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-ink-800 px-5 py-3">
      <div className="me-auto min-w-0 basis-full text-xs text-ink-400 md:basis-0 md:flex-1">{status}</div>
      {children}
    </footer>
  );
}
