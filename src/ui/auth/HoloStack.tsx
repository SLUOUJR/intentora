import { useLocaleStore, LOCALES, useT, type MessageKey } from '../../i18n';

const NOTES: { key: MessageKey; className: string }[] = [
  { key: 'auth.noteAppear', className: 'start-8 top-[31%]' },
  { key: 'auth.noteHover', className: 'start-[38%] top-[49%]' },
  { key: 'auth.noteClick', className: 'end-5 top-[74%]' },
];

const PROMPT_LINES = ['w-2/5', 'w-4/5', 'w-3/4', 'w-1/3', 'w-5/6', 'w-2/3', 'w-3/5'];

// One page seen as the three layers Intentora keeps together: layout at the
// back, behavior in the middle, the build prompt in front. The sheets part once
// when the page opens and lean with the light.
export function HoloStack() {
  const t = useT();
  const rtl = useLocaleStore((state) => LOCALES[state.locale].dir) === 'rtl';
  const sheet = 'holo-sheet absolute inset-0 rounded-[26px]';
  return (
    <div className="holo-scene" aria-hidden="true">
      <div className={`holo-stack ${rtl ? 'holo-stack-rtl' : ''}`}>
        <div className={`${sheet} holo-sheet-1 flex flex-col gap-3 p-6`}>
          <span className="flex h-7 items-center gap-2 rounded-lg bg-white/12 px-3">
            <i className="size-2.5 rounded-full bg-white/50" />
            <i className="ms-auto h-1.5 w-8 rounded bg-white/40" />
            <i className="h-1.5 w-8 rounded bg-white/40" />
          </span>
          <span className="flex flex-1 flex-col justify-end gap-2 rounded-xl bg-white/8 p-4">
            <i className="h-4 w-3/4 rounded bg-white/45" />
            <i className="h-4 w-1/2 rounded bg-white/45" />
            <i className="mt-2 h-7 w-24 rounded-lg bg-white/70" />
          </span>
          <span className="grid h-24 grid-cols-3 gap-3">
            <i className="rounded-xl bg-white/12" />
            <i className="rounded-xl bg-white/12" />
            <i className="rounded-xl bg-white/25" />
          </span>
        </div>
        <div className={`${sheet} holo-sheet-2`}>
          {NOTES.map((note) => (
            <span key={note.key} className={`foil absolute rounded-full px-3 py-1.5 text-[13px] font-medium whitespace-nowrap ${note.className}`}>
              {t(note.key)}
            </span>
          ))}
        </div>
        <div className={`${sheet} holo-sheet-3 flex flex-col gap-3.5 p-7`}>
          {PROMPT_LINES.map((width, index) => (
            <i key={index} className={`h-1.5 rounded bg-white/55 ${width} ${index === 0 || index === 3 ? 'mt-1.5 h-2.5 bg-white/85' : ''}`} />
          ))}
        </div>
      </div>
    </div>
  );
}
