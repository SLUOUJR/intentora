import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useT } from '../../i18n';
import { elementLabel } from '../../prompt/describe';
import { findPage, useEditor } from '../../store/projectStore';
import { applyMotionStyle, MOTION_STYLES, motionTracks, setTrackDuration, setTrackStart, TIMELINE_STEP_MS, type MotionTrack } from '../../studio/motion';
import { Button } from '../controls';
import { icons } from '../icons';
import { PagePreview, type PlayStep } from './PagePreview';

const MIN_SPAN_MS = 2000;
// After the load sequence, what sits lower on the page plays as if scrolled to.
const SCROLL_GAP_MS = 300;
const SCROLL_STAGGER_MS = 150;
const TICKS_MS = [500, 1000, 2000, 5000, 10_000];
const MAX_TICKS = 6;
// Past this share of the lane there is no room for the label after the bar.
const LABEL_FLIP = 0.6;

interface Drag {
  id: string;
  edge: 'start' | 'end';
  originX: number;
  msPerPixel: number;
  track: MotionTrack;
  deltaMs: number;
}

const roundToStep = (value: number) => Math.round(value / TIMELINE_STEP_MS) * TIMELINE_STEP_MS;

function schedule(tracks: MotionTrack[]): PlayStep[] {
  const load = tracks.filter((track) => track.lane === 'load');
  const loadEnd = Math.max(0, ...load.map((track) => track.startMs + track.durationMs));
  const scroll = tracks.filter((track) => track.lane === 'scroll').map((track, index) => ({ ...track, startMs: loadEnd + SCROLL_GAP_MS + index * SCROLL_STAGGER_MS }));
  return [...load, ...scroll];
}

export function MotionTab() {
  const t = useT();
  const project = useEditor((state) => state.project);
  const activePageId = useEditor((state) => state.activePageId);
  const viewport = useEditor((state) => state.viewport);
  const { mutate, updateElement } = useEditor.getState();
  const page = findPage(project, activePageId);
  const tracks = motionTracks(page);
  const timed = tracks.filter((track) => track.lane === 'load');
  const others = tracks.filter((track) => track.lane !== 'load');
  const span = Math.max(MIN_SPAN_MS, ...timed.map((track) => track.startMs + track.durationMs)) * 1.1;

  const tick = TICKS_MS.find((ms) => span / ms <= MAX_TICKS) ?? Math.ceil(span / MAX_TICKS / 1000) * 1000;

  const laneRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [play, setPlay] = useState<{ run: number; steps: PlayStep[] } | null>(null);
  const percent = (ms: number) => `${(ms / span) * 100}%`;

  const replay = () => {
    const current = findPage(useEditor.getState().project, activePageId);
    setPlay((previous) => ({ run: (previous?.run ?? 0) + 1, steps: schedule(motionTracks(current)) }));
  };

  const commit = (track: MotionTrack, edge: Drag['edge'], deltaMs: number, coalesceKey?: string) => {
    if (deltaMs === 0) return;
    updateElement(
      track.element.id,
      (element) => {
        if (edge === 'start') setTrackStart(element.behavior, track.startMs + deltaMs);
        else setTrackDuration(element.behavior, track.durationMs + deltaMs);
      },
      coalesceKey,
    );
  };

  const startDrag = (event: PointerEvent<HTMLElement>, track: MotionTrack, edge: Drag['edge']) => {
    const width = laneRef.current?.getBoundingClientRect().width ?? 0;
    if (width === 0) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    setActiveId(track.element.id);
    setDrag({ id: track.element.id, edge, originX: event.clientX, msPerPixel: span / width, track, deltaMs: 0 });
  };

  const moveDrag = (event: PointerEvent<HTMLElement>) => {
    if (drag) setDrag({ ...drag, deltaMs: roundToStep((event.clientX - drag.originX) * drag.msPerPixel) });
  };

  const endDrag = () => {
    if (!drag) return;
    setDrag(null);
    commit(drag.track, drag.edge, drag.deltaMs);
    if (drag.deltaMs !== 0) replay();
  };

  const onKeyDown = (event: KeyboardEvent, track: MotionTrack) => {
    const step = event.key === 'ArrowRight' ? TIMELINE_STEP_MS : event.key === 'ArrowLeft' ? -TIMELINE_STEP_MS : 0;
    if (!step) return;
    event.preventDefault();
    const edge = event.shiftKey ? 'end' : 'start';
    commit(track, edge, step, `motion:${track.element.id}:${edge}`);
  };

  const shown = (track: MotionTrack) => {
    const delta = drag?.id === track.element.id ? drag : null;
    return {
      startMs: Math.max(0, track.startMs + (delta?.edge === 'start' ? delta.deltaMs : 0)),
      durationMs: Math.max(TIMELINE_STEP_MS, track.durationMs + (delta?.edge === 'end' ? delta.deltaMs : 0)),
    };
  };

  return (
    <div className="flex min-h-0 flex-1 max-lg:flex-col max-lg:overflow-y-auto">
      <div className="flex min-w-0 flex-1 flex-col lg:min-h-0">
        <div className="flex flex-wrap items-center gap-2 border-b border-ink-800 px-5 py-3">
          <span className="text-xs text-ink-400">{t('motion.style')}</span>
          {MOTION_STYLES.map((style) => (
            <Button
              key={style}
              variant="outline"
              testId={`motion-${style}`}
              onClick={() => {
                mutate((draft) => applyMotionStyle(findPage(draft, activePageId), style, draft.siteDirection));
                replay();
              }}
            >
              {t(`motion.${style}`)}
            </Button>
          ))}
          <span className="ms-auto">
            <Button variant="primary" onClick={replay} testId="motion-play">
              {icons.play}
              {t('motion.play')}
            </Button>
          </span>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {tracks.length === 0 && <p className="py-10 text-center text-sm text-ink-400">{t('motion.empty')}</p>}
          {timed.length > 0 && (
            <div className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] gap-x-3 gap-y-1.5" data-testid="motion-timeline">
              <span className="text-xs text-ink-500">{t('motion.onLoad')}</span>
              <div ref={laneRef} dir="ltr" className="relative h-5 text-[11px] text-ink-500 tabular-nums">
                {Array.from({ length: Math.floor(span / tick) + 1 }, (_, index) => index * tick).map((ms) => (
                  <span key={ms} className="absolute border-s border-ink-700 ps-1" style={{ left: percent(ms) }}>
                    {ms / 1000}s
                  </span>
                ))}
              </div>
              {timed.map((track) => {
                const { startMs, durationMs } = shown(track);
                const label = track.element.name || elementLabel(track.element);
                return (
                  <div key={track.element.id} className="contents">
                    <span className="truncate py-1.5 text-sm text-ink-200" dir="auto" title={label}>
                      {label}
                    </span>
                    <div dir="ltr" className="relative h-8 rounded-md bg-ink-850">
                      <div
                        role="slider"
                        tabIndex={0}
                        aria-label={t('motion.trackLabel', { name: label })}
                        aria-valuemin={0}
                        aria-valuemax={60_000}
                        aria-valuenow={startMs}
                        aria-valuetext={t('motion.trackValue', { start: startMs, duration: durationMs })}
                        data-testid={`track-${track.element.id}`}
                        className={`absolute inset-y-1 min-w-4 cursor-grab touch-none rounded active:cursor-grabbing ${activeId === track.element.id ? 'bg-signal' : 'bg-ink-300'}`}
                        style={{ left: percent(startMs), width: percent(durationMs) }}
                        onFocus={() => setActiveId(track.element.id)}
                        onKeyDown={(event) => onKeyDown(event, track)}
                        onPointerDown={(event) => startDrag(event, track, 'start')}
                        onPointerMove={moveDrag}
                        onPointerUp={endDrag}
                        onPointerCancel={() => setDrag(null)}
                      >
                        <span
                          className="absolute inset-y-0 right-0 w-2 cursor-ew-resize rounded-e bg-ink-950/30"
                          onPointerDown={(event) => startDrag(event, track, 'end')}
                          onPointerMove={moveDrag}
                          onPointerUp={endDrag}
                          onPointerCancel={() => setDrag(null)}
                        />
                      </div>
                      <span
                        className="pointer-events-none absolute inset-y-0 flex items-center px-2 text-[11px] whitespace-nowrap text-ink-400 tabular-nums"
                        style={(startMs + durationMs) / span > LABEL_FLIP ? { right: percent(span - startMs) } : { left: percent(startMs + durationMs) }}
                      >
                        {startMs > 0 && `+${startMs} · `}
                        {durationMs}ms
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {others.length > 0 && (
            <>
              <h3 className="mt-6 mb-2 text-xs text-ink-500">{t('motion.later')}</h3>
              <ul className="flex flex-col gap-1.5">
                {others.map((track) => (
                  <li key={track.element.id} className="flex items-center justify-between gap-3 rounded-md bg-ink-850 px-3 py-2 text-sm">
                    <span className="truncate" dir="auto">
                      {track.element.name || elementLabel(track.element)}
                    </span>
                    <span className="shrink-0 text-xs text-ink-400">
                      {t(track.lane === 'scroll' ? 'appear.scrollIntoView' : 'appear.onEvent')} · {t(`animation.${track.element.behavior.animation.type}`)}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="mt-5 text-xs leading-relaxed text-ink-500">{t('motion.help')}</p>
        </div>
      </div>
      <div className="overflow-y-auto border-ink-800 bg-black/25 p-4 max-lg:border-t lg:w-96 lg:border-s">
        <PagePreview
          elements={page.elements}
          viewport={viewport}
          height={page.canvasHeight[viewport]}
          direction={project.siteDirection}
          tokens={project.tokens}
          highlightId={activeId}
          play={play}
          className={`mx-auto rounded-lg border border-ink-800 ${viewport === 'mobile' ? 'max-w-52' : ''}`}
        />
      </div>
    </div>
  );
}
