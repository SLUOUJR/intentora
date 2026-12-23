import { useId, useState, type ReactNode } from 'react';

const inputClass = 'field px-2.5 py-1.5 text-sm';

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="border-b border-ink-800 px-4 py-4 last:border-b-0">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-[13px] font-medium text-ink-200">{title}</h3>
        {action}
      </div>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}

export function Field({ label, inputId, children }: { label: string; inputId?: string | undefined; children: (id: string) => ReactNode }) {
  const generated = useId();
  const id = inputId ?? generated;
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
  suggestions,
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  maxLength?: number;
  dir?: 'ltr' | 'rtl' | 'auto';
  inputId?: string;
  suggestions?: readonly string[];
  // The field may be emptied while typing, but an empty value is never saved.
  required?: boolean;
}) {
  const [emptied, setEmptied] = useState(false);
  return (
    <Field label={label} inputId={inputId}>
      {(id) =>
        multiline ? (
          <textarea
            id={id}
            className={`${inputClass} min-h-[72px] resize-y leading-relaxed`}
            value={value}
            placeholder={placeholder}
            maxLength={maxLength}
            dir={dir ?? 'auto'}
            onChange={(event) => onChange(event.target.value)}
          />
        ) : (
          <>
          <input
            id={id}
            className={inputClass}
            value={emptied ? '' : value}
            placeholder={placeholder}
            maxLength={maxLength}
            dir={dir ?? 'auto'}
            list={suggestions && `${id}-suggestions`}
            onChange={(event) => {
              const text = event.target.value;
              const isMissing = required && !text.trim();
              setEmptied(isMissing);
              if (!isMissing) onChange(text);
            }}
            onBlur={() => setEmptied(false)}
          />
          {suggestions && (
            <datalist id={`${id}-suggestions`}>
              {suggestions.map((suggestion) => (
                <option key={suggestion} value={suggestion} />
              ))}
            </datalist>
          )}
          </>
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
  // Half-typed numbers such as the 4 of 48 may be below the minimum; they wait here.
  const [draft, setDraft] = useState<string | null>(null);
  const decimals = String(step).split('.')[1]?.length ?? 0;
  const settle = (next: number) => Number(Math.min(max, Math.max(min, next)).toFixed(decimals));
  return (
    <Field label={label}>
      {(id) => (
        <input
          id={id}
          type="number"
          dir="ltr"
          className={`${inputClass} tabular-nums`}
          value={draft ?? (Number.isFinite(value) ? value : 0)}
          min={min}
          max={max}
          step={step}
          onChange={(event) => {
            const next = event.target.valueAsNumber;
            const complete = Number.isFinite(next) && next >= min;
            setDraft(complete ? null : event.target.value);
            if (complete) onChange(settle(next));
          }}
          onBlur={() => {
            const typed = draft === null || draft === '' ? Number.NaN : Number(draft);
            if (Number.isFinite(typed) && settle(typed) !== value) onChange(settle(typed));
            setDraft(null);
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
  const [draft, setDraft] = useState<string | null>(null);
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
          <input
            dir="ltr"
            aria-label={`${label} #`}
            className="field w-[5.5rem] min-w-0 px-2 py-1.5 font-mono text-xs uppercase"
            value={draft ?? value ?? ''}
            placeholder="—"
            maxLength={7}
            spellCheck={false}
            onChange={(event) => {
              const text = event.target.value.trim();
              setDraft(text);
              const digits = /^#?([0-9a-f]{6})$/i.exec(text)?.[1];
              if (digits) onChange(`#${digits.toLowerCase()}`);
            }}
            onBlur={() => setDraft(null)}
          />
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
      className={`grid size-9 shrink-0 place-items-center rounded-[10px] transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
        active ? 'foil' : 'text-ink-300 hover:bg-ink-700 hover:text-ink-100'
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
    primary: 'foil font-semibold',
    outline: 'border border-ink-600 bg-ink-850 text-ink-100 hover:border-ink-500 hover:bg-ink-700',
    ghost: 'text-ink-300 hover:bg-ink-800 hover:text-ink-100',
  } as const;
  return (
    <button
      type={type}
      data-testid={testId}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex h-9 items-center justify-center gap-2 rounded-[10px] px-3 text-sm font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${styles[variant]}`}
    >
      {children}
    </button>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  testIdPrefix,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string; icon?: ReactNode }[];
  onChange: (value: T) => void;
  testIdPrefix?: string;
}) {
  return (
    <div className="flex items-center gap-0.5 rounded-xl border border-ink-700 bg-black/20 p-0.5" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          aria-label={option.label}
          data-testid={testIdPrefix && `${testIdPrefix}-${option.value}`}
          onClick={() => onChange(option.value)}
          className={`flex h-8 items-center gap-1.5 rounded-[10px] px-2.5 text-sm transition-colors ${value === option.value ? 'lit' : 'text-ink-300 hover:text-ink-100'}`}
        >
          {option.icon}
          <span className={option.icon ? 'hidden lg:inline' : undefined}>{option.label}</span>
        </button>
      ))}
    </div>
  );
}
