import { useEffect, useRef, useState } from 'react';
import { useT, type MessageKey } from '../../i18n';
import { useUi } from '../../store/uiStore';
import { useCompactLayout } from '../useCompactLayout';
import { markTourDone } from './flags';
import { placeCallout, type Box, type Side } from './placement';

type StepId = 'welcome' | 'tools' | 'canvas' | 'pages' | 'layers' | 'inspector' | 'viewport' | 'check' | 'ai' | 'generate' | 'build' | 'more' | 'mobileNav';

const DESKTOP_STEPS: StepId[] = ['welcome', 'tools', 'canvas', 'pages', 'layers', 'inspector', 'viewport', 'check', 'ai', 'generate', 'build'];
const COMPACT_STEPS: StepId[] = ['welcome', 'tools', 'canvas', 'mobileNav', 'viewport', 'generate', 'build', 'more'];

const PAD = 6;
const CALLOUT_WIDTH = 320;

function findTarget(step: StepId): Element | null {
  return step === 'welcome' ? null : document.querySelector(`[data-tour="${step}"]`);
}

// Physical sides: the placement is computed in screen coordinates.
const ARROW_CLASS: Record<Exclude<Side, 'center'>, string> = {
  bottom: '-top-[7px] -translate-x-1/2 border-l border-t',
  top: '-bottom-[7px] -translate-x-1/2 border-r border-b',
  right: '-left-[7px] -translate-y-1/2 border-l border-b',
  left: '-right-[7px] -translate-y-1/2 border-r border-t',
};

export function Tour() {
  const t = useT();
  const compact = useCompactLayout();
  const setTouring = useUi((state) => state.setTouring);
  // Resolved after the first frame: the tour can mount in the same commit as
  // the editor, before its targets exist.
  const [steps, setSteps] = useState<StepId[]>(['welcome']);
  const [index, setIndex] = useState(0);
  const [target, setTarget] = useState<Box | null>(null);
  const [calloutSize, setCalloutSize] = useState({ width: CALLOUT_WIDTH, height: 180 });
  const [screen, setScreen] = useState({ width: window.innerWidth, height: window.innerHeight });
  const calloutRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const step = steps[index] ?? 'welcome';
  const last = index === steps.length - 1;

  const finish = () => {
    markTourDone();
    setTouring(false);
  };

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        setSteps((current) => (current.length > 1 ? current : (compact ? COMPACT_STEPS : DESKTOP_STEPS).filter((candidate) => candidate === 'welcome' || findTarget(candidate))));
        const box = findTarget(step)?.getBoundingClientRect();
        setTarget(box ? { top: box.top - PAD, left: box.left - PAD, width: box.width + PAD * 2, height: box.height + PAD * 2 } : null);
        setScreen({ width: window.innerWidth, height: window.innerHeight });
        const callout = calloutRef.current;
        if (callout) setCalloutSize({ width: callout.offsetWidth, height: callout.offsetHeight });
      });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', measure);
    };
  }, [step, compact]);

  useEffect(() => {
    nextRef.current?.focus();
  }, [index]);

  const go = (delta: number) => {
    const next = index + delta;
    if (next >= steps.length) finish();
    else setIndex(Math.max(0, next));
  };

  const placement = placeCallout(target, calloutSize, screen);
  const titleKey = `tour.${step}.title` as MessageKey;
  const bodyKey = `tour.${step}.body` as MessageKey;

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tour-title"
      aria-describedby="tour-body"
      data-testid="tour"
      onKeyDown={(event) => {
        if (event.key === 'Escape') finish();
      }}
    >
      <div className="absolute inset-0" aria-hidden="true" />
      {target ? (
        <div
          className="pointer-events-none absolute rounded-xl shadow-[0_0_0_9999px_rgba(0,0,0,0.62)] ring-2 ring-signal transition-all duration-300 ease-out"
          style={{ top: target.top, left: target.left, width: target.width, height: target.height }}
          aria-hidden="true"
        />
      ) : (
        <div className="pointer-events-none absolute inset-0 bg-black/60" aria-hidden="true" />
      )}
      <div
        ref={calloutRef}
        className="absolute w-[min(320px,calc(100vw-24px))] rounded-xl border border-signal/50 bg-ink-850 p-4 text-ink-100 shadow-2xl shadow-black/60 transition-[top,left] duration-300 ease-out"
        style={placement.callout}
        data-side={placement.side}
      >
        {placement.side !== 'center' && placement.arrow && (
          <span className={`absolute size-3 rotate-45 border-signal/50 bg-ink-850 ${ARROW_CLASS[placement.side]}`} style={placement.arrow} aria-hidden="true" />
        )}
        <p className="text-[11px] font-medium tracking-wide text-signal tabular-nums">{t('tour.step', { n: index + 1, total: steps.length })}</p>
        <h2 id="tour-title" className="mt-1 text-base font-semibold">
          {t(titleKey)}
        </h2>
        <p id="tour-body" className="mt-1.5 text-sm leading-relaxed text-ink-300">
          {t(bodyKey)}
        </p>
        <div className="mt-4 flex items-center gap-2">
          {!last && (
            <button type="button" onClick={finish} className="me-auto text-sm text-ink-400 hover:text-ink-100" data-testid="tour-skip">
              {t('tour.skip')}
            </button>
          )}
          {last && <span className="me-auto" />}
          {index > 0 && (
            <button type="button" onClick={() => go(-1)} className="h-8 rounded-lg px-3 text-sm text-ink-200 hover:bg-ink-800">
              {t('tour.back')}
            </button>
          )}
          <button ref={nextRef} type="button" onClick={() => go(1)} className="h-8 rounded-lg bg-signal px-3 text-sm font-semibold text-ink-950 hover:brightness-110" data-testid="tour-next">
            {last ? t('tour.done') : t('tour.next')}
          </button>
        </div>
      </div>
    </div>
  );
}
