import type { ReactNode } from 'react';

export function Range({ label, value, min, max, unit, onChange, testId }: { label: string; value: number; min: number; max: number; unit: string; onChange: (value: number) => void; testId?: string }) {
  return (
    <div className="flex items-center gap-3">
      <input type="range" aria-label={label} data-testid={testId} value={value} min={min} max={max} onChange={(event) => onChange(event.target.valueAsNumber)} className="w-44 accent-signal" />
      <span dir="ltr" className="w-12 text-end text-xs text-ink-300 tabular-nums">
        {value}
        {unit}
      </span>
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
      <div className="flex max-w-full shrink-0 items-center gap-2 overflow-x-auto">{children}</div>
    </div>
  );
}
