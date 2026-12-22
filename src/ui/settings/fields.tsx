import type { ReactNode } from 'react';

export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
  testIdPrefix,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: ReactNode }[];
  onChange: (value: T) => void;
  testIdPrefix?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-0.5 rounded-lg border border-ink-700 bg-ink-900 p-0.5" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          data-testid={testIdPrefix ? `${testIdPrefix}-${option.value}` : undefined}
          onClick={() => onChange(option.value)}
          className={`rounded-md px-3 py-1.5 text-sm transition-colors ${value === option.value ? 'bg-ink-100 text-ink-950' : 'text-ink-300 hover:text-ink-100'}`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({ label, checked, onChange, testId }: { label: string; checked: boolean; onChange: (checked: boolean) => void; testId?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      data-testid={testId}
      onClick={() => onChange(!checked)}
      className={`flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors ${checked ? 'justify-end border-transparent bg-signal' : 'justify-start border-ink-600 bg-ink-800'}`}
    >
      <span className={`size-4.5 rounded-full ${checked ? 'bg-ink-950' : 'bg-ink-300'}`} />
    </button>
  );
}

export function Row({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-ink-800 py-4 last:border-b-0">
      <div className="min-w-0 flex-1 basis-56">
        <p className="text-sm font-medium text-ink-100">{title}</p>
        {hint && <p className="mt-0.5 text-xs leading-relaxed text-ink-400">{hint}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-2 max-md:max-w-full">{children}</div>
    </div>
  );
}
