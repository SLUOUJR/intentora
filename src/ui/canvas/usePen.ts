import type Konva from 'konva';
import { useCallback, useRef } from 'react';
import { createId } from '../../model/factory';
import type { Ink, InkNote } from '../../model/schema';
import { distanceToBox, noteBox, simplifyPath, touchesStroke, type Point } from '../../sketch/geometry';
import { NOTE_SIZE } from '../../sketch/pen';
import { useEditor, type Tool } from '../../store/projectStore';
import { useUi } from '../../store/uiStore';

// In screen pixels: how far a saved line may stray from the hand, and how wide the eraser is.
const SMOOTHING = 0.5;
const ERASER_REACH = 10;
const MAX_POINTS = 4000;

const round = (value: number) => Math.round(value * 10) / 10;

interface PenOptions {
  tool: Tool;
  sketch: readonly Ink[];
  zoom: number;
  toPage: (event: PointerEvent) => Point;
  onNote: (note: InkNote) => void;
}

function touches(ink: Ink, point: Point, reach: number): boolean {
  return ink.kind === 'note' ? distanceToBox(point, noteBox(ink)) <= reach : touchesStroke(ink, point, reach);
}

// Pointer events tell a stylus from a finger and report every position between
// frames. A stroke is drawn straight on its Konva line and stored once, when the
// pen is lifted, so writing never waits for React.
export function usePen({ tool, sketch, zoom, toPage, onNote }: PenOptions) {
  const liveRef = useRef<Konva.Line>(null);
  const strokeRef = useRef<{ pointerId: number; points: Point[] } | null>(null);
  const erasedRef = useRef<{ pointerId: number; ids: Set<string> } | null>(null);
  const inkNodes = useRef(new Map<string, Konva.Node>());
  const lastPointer = useRef('mouse');
  // Once a stylus is used, a finger or the palm on the screen no longer draws.
  const stylusRef = useRef(false);

  const registerInk = useCallback((id: string, node: Konva.Node | null) => {
    if (node) inkNodes.current.set(id, node);
    else inkNodes.current.delete(id);
  }, []);

  const showLive = (points: readonly Point[]) => {
    const line = liveRef.current;
    line?.points(points.flatMap(({ x, y }) => [x, y]));
    line?.getLayer()?.batchDraw();
  };

  const cancel = () => {
    strokeRef.current = null;
    showLive([]);
    for (const id of erasedRef.current?.ids ?? []) inkNodes.current.get(id)?.show();
    erasedRef.current = null;
  };

  const eraseAt = (point: Point) => {
    const erased = erasedRef.current;
    if (!erased) return;
    for (const ink of sketch) {
      if (erased.ids.has(ink.id) || !touches(ink, point, ERASER_REACH / zoom)) continue;
      erased.ids.add(ink.id);
      inkNodes.current.get(ink.id)?.hide();
    }
  };

  const onPointerDown = ({ evt, target }: Konva.KonvaEventObject<PointerEvent>) => {
    lastPointer.current = evt.pointerType;
    if (evt.pointerType === 'pen') stylusRef.current = true;
    if (evt.button !== 0 || strokeRef.current || erasedRef.current) return;
    if (evt.pointerType === 'touch' && stylusRef.current) return;
    if (tool !== 'pen' && tool !== 'eraser') return;
    // Keeps the stroke going when the pen passes over a panel.
    target.getStage()?.content.setPointerCapture(evt.pointerId);
    const point = toPage(evt);
    if (tool === 'eraser') {
      erasedRef.current = { pointerId: evt.pointerId, ids: new Set() };
      eraseAt(point);
      return;
    }
    strokeRef.current = { pointerId: evt.pointerId, points: [point] };
    showLive([point, point]);
  };

  const onPointerMove = ({ evt }: Konva.KonvaEventObject<PointerEvent>) => {
    const stroke = strokeRef.current;
    const between = evt.getCoalescedEvents();
    const events = between.length > 0 ? between : [evt];
    if (stroke?.pointerId === evt.pointerId) {
      if (stroke.points.length < MAX_POINTS) stroke.points.push(...events.map(toPage));
      showLive(stroke.points);
    }
    if (erasedRef.current?.pointerId === evt.pointerId) for (const event of events) eraseAt(toPage(event));
  };

  // A note opens on release: the press would hand focus back to the canvas.
  const openNote = (point: Point) => {
    const existing = sketch.filter((ink): ink is InkNote => ink.kind === 'note' && touches(ink, point, 0)).at(-1);
    onNote(existing ?? { kind: 'note', id: createId(), color: useUi.getState().penColor, x: round(point.x), y: round(point.y), size: round(NOTE_SIZE / zoom), text: '' });
  };

  const onPointerUp = ({ evt }: Konva.KonvaEventObject<PointerEvent>) => {
    const { putInk, eraseInk } = useEditor.getState();
    const stroke = strokeRef.current;
    if (stroke?.pointerId === evt.pointerId) {
      strokeRef.current = null;
      const { penColor, penWidth } = useUi.getState();
      const points = simplifyPath(stroke.points.slice(0, MAX_POINTS), SMOOTHING / zoom).flatMap(({ x, y }) => [round(x), round(y)]);
      putInk({ kind: 'stroke', id: createId(), color: penColor, width: round(penWidth / zoom), points });
      showLive([]);
      return;
    }
    if (erasedRef.current?.pointerId === evt.pointerId) {
      const { ids } = erasedRef.current;
      erasedRef.current = null;
      eraseInk([...ids]);
      return;
    }
    if (tool === 'note' && evt.button === 0) openNote(toPage(evt));
  };

  return {
    liveRef,
    registerInk,
    cancel,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    // True when the latest press is a hand resting on the screen, which may scroll instead.
    isResting: () => stylusRef.current && lastPointer.current === 'touch',
  };
}
