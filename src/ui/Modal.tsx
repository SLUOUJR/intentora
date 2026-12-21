import { useEffect, useRef, type ReactNode } from 'react';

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
      className={`m-auto flex flex-col overflow-hidden rounded-2xl border border-ink-700 bg-ink-900 p-0 text-ink-100 shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm ${className}`}
    >
      {children}
    </dialog>
  );
}
