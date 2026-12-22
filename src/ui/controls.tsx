import { useId, type ReactNode } from 'react';

const inputClass =
  'w-full rounded-md border border-ink-700 bg-ink-900 px-2.5 py-1.5 text-sm text-ink-100 placeholder:text-ink-500 transition-colors hover:border-ink-600 focus:border-ink-400 focus:outline-none';

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="border-b border-ink-800 px-4 py-4 last:border-b-0">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-[11px] font-semibold tracking-[0.08em] text-ink-400 uppercase">{title}</h3>
        {action}
      </div>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}

export function Field({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs text-ink-300">
        {label}
      </label>
      {children(id)}
    </div>
  );
}

export function TextInput({
  label,
  value,
  onChange,
  placeholder,
  multiline = false,
  maxLength = 200,
  dir,
  inputId,
  list,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  maxLength?: number;
  dir?: 'ltr' | 'rtl' | 'auto';
  inputId?: string;
  list?: string;
}) {
  return (
    <Field label={label}>
      {(id) =>
        multiline ? (
          <textarea
            id={inputId ?? id}
            className={`${inputClass} min-h-[72px] resize-y leading-relaxed`}
            value={value}
            placeholder={placeholder}
            maxLength={maxLength}
            dir={dir ?? 'auto'}
            onChange={(event) => onChange(event.target.value)}
          />
        ) : (
          <input
            id={inputId ?? id}
            className={inputClass}
            value={value}
            placeholder={placeholder}
            maxLength={maxLength}
            dir={dir ?? 'auto'}
            list={list}
            onChange={(event) => onChange(event.target.value)}
          />
        )
      }
    </Field>
  );
}

export function NumberInput({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
}) {
  return (
    <Field label={label}>
      {(id) => (
        <input
          id={id}
          type="number"
          dir="ltr"
          className={`${inputClass} tabular-nums`}
          value={Number.isFinite(value) ? value : 0}
          min={min}
          max={max}
          step={step}
          onChange={(event) => {
            const next = event.target.valueAsNumber;
            if (Number.isFinite(next)) onChange(Math.min(max, Math.max(min, Math.round(next))));
          }}
        />
      )}
    </Field>
  );
}

export function SelectInput<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <Field label={label}>
      {(id) => (
        <select id={id} className={`${inputClass} cursor-pointer`} value={value} onChange={(event) => onChange(event.target.value as T)}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

export function ColorInput({
  label,
  value,
  onChange,
  noneLabel,
}: {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
  noneLabel?: string;
}) {
  return (
    <Field label={label}>
      {(id) => (
        <div className="flex items-center gap-2">
          <input
            id={id}
            type="color"
            className="h-8 w-10 shrink-0"
            value={value ?? '#000000'}
            onChange={(event) => onChange(event.target.value)}
          />
          <span dir="ltr" className="font-mono text-xs text-ink-300 uppercase">
            {value ?? '—'}
          </span>
          {noneLabel && value && (
            <button type="button" className="ms-auto text-xs text-ink-400 hover:text-ink-100" onClick={() => onChange(null)}>
              {noneLabel}
            </button>
          )}
        </div>
      )}
    </Field>
  );
}

export function IconButton({
  label,
  onClick,
  children,
  active = false,
  disabled = false,
  testId,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  active?: boolean;
  disabled?: boolean;
  testId?: string;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      data-testid={testId}
      onClick={onClick}
      className={`grid size-9 shrink-0 place-items-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
        active ? 'bg-ink-100 text-ink-950' : 'text-ink-300 hover:bg-ink-700 hover:text-ink-100'
      }`}
    >
      {children}
    </button>
  );
}

export function Button({
  children,
  onClick,
  variant = 'ghost',
  testId,
  type = 'button',
  disabled = false,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'ghost' | 'outline';
  testId?: string;
  type?: 'button' | 'submit';
  disabled?: boolean;
}) {
  const styles = {
    primary: 'bg-ink-100 text-ink-950 hover:bg-white',
    outline: 'border border-ink-600 text-ink-100 hover:border-ink-400 hover:bg-ink-800',
    ghost: 'text-ink-300 hover:bg-ink-800 hover:text-ink-100',
  } as const;
  return (
    <button
      type={type}
      data-testid={testId}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex h-9 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${styles[variant]}`}
    >
      {children}
    </button>
  );
}
