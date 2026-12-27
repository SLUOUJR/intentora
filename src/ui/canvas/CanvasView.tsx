import type Konva from 'konva';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Group, Layer, Line, Rect, Stage, Transformer } from 'react-konva';
import { LOCALES, useLocaleStore, useT } from '../../i18n';
import { limitMove } from '../../model/bounds';
import { alignToOthers, boundsOf, type Guide } from '../../model/guides';
import { fontSizeFor, SCREEN_HEIGHT, VIEWPORT_WIDTH, type CanvasElement, type Frame, type InkNote, type ShapeKind } from '../../model/schema';
import { snapFrame, snapLine, snapMove } from '../../model/snap';
import { hasBehavior } from '../../prompt/describe';
import { prefersReducedMotion } from '../../settings/motion';
import type { Settings } from '../../settings/schema';
import { useSettings } from '../../settings/store';
import { findPage, isInkTool, useEditor, type DrawTool } from '../../store/projectStore';
import { IconButton } from '../controls';
import { icons } from '../icons';
import { useUi } from '../../store/uiStore';
import { useCompactLayout } from '../useCompactLayout';
import { DeviceShell, FirstScreenGuide } from './DeviceShell';
import { ElementNode, type PreviewState } from './ElementNode';
import { useFontVersion, useSiteFonts } from './fonts';
import { fitTextFrame } from './text';
import { NoteEditor } from './NoteEditor';
import { SketchLayer } from './SketchLayer';
import { TextEditor } from './TextEditor';
import { SHELL_SIZE, useCanvasTheme } from './theme';
import { usePen } from './usePen';
import { lerp, lerpFrame, useViewportMorph } from './useViewportMorph';

const TOAST_MS = 2200;

const ARTBOARD_MARGIN = 48;
// Leaves space under the site for the button that makes the page longer.
const ARTBOARD_BOTTOM = 76;
const PAGE_STEP = 600;
const MAX_PAGE_HEIGHT = 20_000;
// How close, in screen pixels, a dragged edge must be to line up with another.
const GUIDE_REACH = 6;
// Room for the floating controls: the toolbar sits above the site on desktop and
// below it on phones, where the zoom control takes the top corner.
const CONTROLS_TOP = 78;
const COMPACT_CONTROLS_TOP = 68;
const COMPACT_ARTBOARD_BOTTOM = 112;
const COMPACT_PREVIEW_BOTTOM = 84;
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 3;
const DRAG_THRESHOLD = 4;
const TAP_SLOP = 8;

const BACKGROUND: Record<Settings['canvas']['grid'], string> = {
  dots: '[background-image:radial-gradient(rgb(255_255_255/0.09)_1px,transparent_1px)] [background-size:20px_20px]',
  lines: '[background-image:linear-gradient(rgb(255_255_255/0.05)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/0.05)_1px,transparent_1px)] [background-size:32px_32px]',
  none: '',
};

const DEFAULT_SIZE: Record<ShapeKind, { width: number; height: number }> = {
  rect: { width: 240, height: 120 },
  text: { width: 320, height: 48 },
  image: { width: 320, height: 200 },
  line: { width: 320, height: 2 },
};

interface Point {
  x: number;
  y: number;
}

type TouchGesture =
  | { kind: 'pan'; pointer: Point; scroll: Point }
  | { kind: 'pinch'; distance: number; anchor: Point; zoom: number };

function touchPoints(event: TouchEvent, container: HTMLElement): [Point, Point] | null {
  const [first, second] = [event.touches.item(0), event.touches.item(1)];
  if (!first || !second) return null;
  const box = container.getBoundingClientRect();
  return [
    { x: first.clientX - box.left, y: first.clientY - box.top },
    { x: second.clientX - box.left, y: second.clientY - box.top },
  ];
}

function isTouch(event: MouseEvent | TouchEvent): event is TouchEvent {
  return 'touches' in event;
}

function normalize(start: Point, end: Point): Frame {
  return {
    x: Math.round(Math.min(start.x, end.x)),
    y: Math.round(Math.min(start.y, end.y)),
    width: Math.round(Math.abs(end.x - start.x)),
    height: Math.round(Math.abs(end.y - start.y)),
  };
}

// The corner follows the longer side of the drag, wherever it is heading.
function squareCorner(start: Point, end: Point): Point {
  const side = Math.max(Math.abs(end.x - start.x), Math.abs(end.y - start.y));
  return { x: start.x + (end.x < start.x ? -side : side), y: start.y + (end.y < start.y ? -side : side) };
}

function frameForShape(shape: ShapeKind, start: Point, end: Point): Frame {
  const dragged = Math.abs(end.x - start.x) > DRAG_THRESHOLD || Math.abs(end.y - start.y) > DRAG_THRESHOLD;
  if (!dragged) return { x: Math.round(start.x), y: Math.round(start.y), ...DEFAULT_SIZE[shape] };
  const frame = normalize(start, end);
  if (shape !== 'line') return frame;
  // Lines are dividers: snap to the dominant axis.
  return frame.width >= frame.height ? { ...frame, height: 2 } : { ...frame, width: 2 };
}

function intersects(a: Frame, b: Frame): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function CanvasView() {
  const theme = useCanvasTheme();
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  const project = useEditor((state) => state.project);
  const activePageId = useEditor((state) => state.activePageId);
  const viewport = useEditor((state) => state.viewport);
  const editorTool = useEditor((state) => state.tool);
  const previewing = useUi((state) => state.previewing);
  const previewRun = useUi((state) => state.previewRun);
  const tool = previewing ? 'select' : editorTool;
  const inking = isInkTool(tool);
  const sketchVisible = useUi((state) => state.sketchVisible);
  const selectedIds = useEditor((state) => state.selectedIds);
  const canvasSettings = useSettings((state) => state.settings.canvas);
  const grid = canvasSettings.snap ? canvasSettings.gridSize : null;
  const { select, selectOnly, addElement, moveElements, setFrame, setPageHeight } = useEditor.getState();
  useSiteFonts(project.tokens.fonts);
  const fontVersion = useFontVersion();
  const page = findPage(project, activePageId);
  const sketch = page.sketch[viewport];
  const compact = useCompactLayout();
  const artboardTop = (compact ? COMPACT_CONTROLS_TOP : CONTROLS_TOP) + SHELL_SIZE[viewport].top;
  const artboardBottom = compact ? (previewing ? COMPACT_PREVIEW_BOTTOM : COMPACT_ARTBOARD_BOTTOM) : ARTBOARD_BOTTOM;

  const containerRef = useRef<HTMLDivElement>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const nodesRef = useRef(new Map<string, Konva.Group>());
  const dragOriginRef = useRef<Map<string, Frame> | null>(null);
  const pannedRef = useRef(false);
  const gestureRef = useRef<TouchGesture | null>(null);

  const [size, setSize] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const [scroll, setScroll] = useState<Point>({ x: 0, y: 0 });
  // How far the site is scrolled inside the device while previewing.
  const [pageScroll, setPageScroll] = useState(0);
  const [draft, setDraft] = useState<{ start: Point; end: Point; mode: 'draw' | 'marquee'; square?: boolean } | null>(null);
  const [noteDraft, setNoteDraft] = useState<InkNote | null>(null);
  const [guides, setGuides] = useState<Guide[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);

  const siteWidth = VIEWPORT_WIDTH[viewport];
  const siteHeight = page.canvasHeight[viewport];

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    // The observer reports after the first paint, and a press before that would miss the canvas.
    const { width, height } = container.getBoundingClientRect();
    setSize({ width, height });
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const margin = compact ? ARTBOARD_MARGIN / 3 : ARTBOARD_MARGIN;
  const widthZoom = (size.width - margin * 2) / siteWidth;
  // On a phone the real screen is the device, so the preview fills it.
  const roomBelow = size.height - artboardTop - artboardBottom;
  const deviceHeight = compact ? Math.min(SCREEN_HEIGHT[viewport], roomBelow / Math.max(widthZoom, MIN_ZOOM)) : SCREEN_HEIGHT[viewport];
  const fitZoom = () => {
    // The whole first screen of the device stays visible where there is room for it.
    const heightZoom = compact ? 1 : roomBelow / SCREEN_HEIGHT[viewport];
    return Math.min(1, Math.max(MIN_ZOOM, Math.min(widthZoom, viewport === 'mobile' || previewing ? heightZoom : 1)));
  };

  const hasSize = size.width > 0;
  // Refit only when the artboard changes, not on every resize, so manual zoom sticks.
  const artboardKey = `${viewport}:${activePageId}:${previewing ? 'preview' : 'edit'}`;
  const [fittedKey, setFittedKey] = useState<string | null>(null);
  if (hasSize && fittedKey !== artboardKey) {
    setFittedKey(artboardKey);
    setZoom(fitZoom());
    setScroll({ x: 0, y: 0 });
    setPageScroll(0);
  }

  const reducedMotion = prefersReducedMotion();
  const morph = useViewportMorph(viewport, zoom, hasSize && !reducedMotion);
  const morphing = morph.progress < 1;
  const shownZoom = lerp(morph.fromZoom, zoom, morph.progress);
  const artboardWidth = lerp(VIEWPORT_WIDTH[morph.from], siteWidth, morph.progress);
  const artboardHeight = previewing ? deviceHeight : lerp(page.canvasHeight[morph.from], siteHeight, morph.progress);
  const maxPageScroll = previewing ? Math.max(0, siteHeight - deviceHeight) : 0;

  const contentWidth = artboardWidth * shownZoom;
  const offset: Point = {
    x: contentWidth + margin * 2 <= size.width ? (size.width - contentWidth) / 2 : margin - scroll.x,
    y: artboardTop - scroll.y,
  };

  const clampScroll = (next: Point, nextZoom = zoom): Point => ({
    x: Math.min(Math.max(0, next.x), Math.max(0, artboardWidth * nextZoom + margin * 2 - size.width)),
    y: Math.min(Math.max(0, next.y), Math.max(0, artboardHeight * nextZoom + artboardTop + artboardBottom - size.height)),
  });

  const applyZoom = (nextZoom: number) => {
    const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZoom));
    setZoom(clamped);
    setScroll((current) => clampScroll(current, clamped));
  };

  useEffect(() => {
    const transformer = transformerRef.current;
    if (!transformer) return;
    const nodes = selectedIds.map((id) => nodesRef.current.get(id)).filter((node): node is Konva.Group => Boolean(node));
    transformer.nodes(tool === 'select' && !previewing && !morphing ? nodes : []);
    transformer.getLayer()?.batchDraw();
  }, [selectedIds, tool, page, viewport, previewing, morphing]);

  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const handlePreviewAction = (element: CanvasElement) => {
    // Lifting the finger after a scroll is not a tap.
    if (pannedRef.current) return;
    const { action, target, targetPageId } = element.behavior.click;
    if (action === 'none') return;
    if (action === 'navigate') {
      if (targetPageId && project.pages.some((candidate) => candidate.id === targetPageId)) {
        useEditor.getState().setActivePage(targetPageId);
        useUi.getState().replayPreview();
      }
      return;
    }
    setToast(t(`preview.${action}`, { target: target.trim() || t('preview.unset') }));
  };

  const registerNode = useCallback((id: string, node: Konva.Group | null) => {
    if (node) nodesRef.current.set(id, node);
    else nodesRef.current.delete(id);
  }, []);

  const toArtboard = (stage: Konva.Stage): Point | null => {
    const pointer = stage.getPointerPosition();
    if (!pointer) return null;
    return {
      x: Math.min(Math.max(0, (pointer.x - offset.x) / zoom), siteWidth),
      // A page grows downwards, so drawing may continue below its end.
      y: Math.min(Math.max(0, (pointer.y - offset.y) / zoom), MAX_PAGE_HEIGHT),
    };
  };

  const pen = usePen({
    tool,
    sketch,
    zoom,
    toPage: (event) => {
      const box = containerRef.current?.getBoundingClientRect();
      return {
        x: Math.min(Math.max(0, (event.clientX - (box?.left ?? 0) - offset.x) / zoom), siteWidth),
        y: Math.min(Math.max(0, (event.clientY - (box?.top ?? 0) - offset.y) / zoom), siteHeight),
      };
    },
    onNote: setNoteDraft,
  });

  const drawnFrame = (drawTool: DrawTool, start: Point, end: Point, square: boolean): Frame => {
    const shape = drawTool === 'circle' ? 'rect' : drawTool;
    const isSquare = drawTool === 'circle' || (square && shape !== 'line');
    const frame = frameForShape(shape, start, isSquare ? squareCorner(start, end) : end);
    if (isSquare) frame.width = frame.height = Math.min(frame.width, frame.height);
    if (!grid) return frame;
    return shape === 'line' ? snapLine(frame, grid) : snapFrame(frame, grid);
  };

  // Two fingers always zoom and pan; one finger on the empty canvas pans, since
  // a touch marquee would fight with scrolling.
  const startPinch = (event: TouchEvent): boolean => {
    const container = containerRef.current;
    const points = container && !previewing ? touchPoints(event, container) : null;
    if (!points) return false;
    const [a, b] = points;
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    for (const node of nodesRef.current.values()) if (node.isDragging()) node.stopDrag();
    setDraft(null);
    pen.cancel();
    gestureRef.current = {
      kind: 'pinch',
      distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
      anchor: { x: (middle.x - offset.x) / zoom, y: (middle.y - offset.y) / zoom },
      zoom,
    };
    return true;
  };

  const moveGesture = (event: TouchEvent): boolean => {
    const gesture = gestureRef.current;
    const container = containerRef.current;
    if (!gesture || !container) return false;
    if (gesture.kind === 'pan') {
      const touch = event.touches.item(0);
      if (!touch) return true;
      const box = container.getBoundingClientRect();
      const dx = touch.clientX - box.left - gesture.pointer.x;
      const dy = touch.clientY - box.top - gesture.pointer.y;
      if (Math.hypot(dx, dy) > TAP_SLOP) pannedRef.current = true;
      if (previewing) setPageScroll(Math.min(maxPageScroll, Math.max(0, gesture.scroll.y - dy / zoom)));
      else setScroll(clampScroll({ x: gesture.scroll.x - dx, y: gesture.scroll.y - dy }));
      return true;
    }
    const points = touchPoints(event, container);
    if (!points) return true;
    const [a, b] = points;
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, gesture.zoom * (Math.hypot(a.x - b.x, a.y - b.y) / gesture.distance)));
    // Keep the artboard point that started under the fingers under them.
    const next = { x: margin - (middle.x - gesture.anchor.x * nextZoom), y: artboardTop - (middle.y - gesture.anchor.y * nextZoom) };
    setZoom(nextZoom);
    setScroll(clampScroll(next, nextZoom));
    return true;
  };

  const handleStagePointerDown = (event: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    const stage = event.target.getStage();
    if (!stage) return;
    const point = toArtboard(stage);
    if (!point) return;
    if (previewing) {
      const pointer = stage.getPointerPosition();
      pannedRef.current = false;
      if (pointer && isTouch(event.evt)) gestureRef.current = { kind: 'pan', pointer, scroll: { x: 0, y: pageScroll } };
      return;
    }
    if (inking) {
      const pointer = stage.getPointerPosition();
      if (pointer && isTouch(event.evt) && pen.isResting()) gestureRef.current = { kind: 'pan', pointer, scroll };
      return;
    }
    if (tool !== 'select') {
      setDraft({ start: point, end: point, mode: 'draw' });
      return;
    }
    const clickedBackground = event.target === stage || event.target.name() === 'artboard';
    if (clickedBackground && isTouch(event.evt)) {
      const pointer = stage.getPointerPosition();
      select([]);
      if (pointer) gestureRef.current = { kind: 'pan', pointer, scroll };
      return;
    }
    if (clickedBackground) {
      setDraft({ start: point, end: point, mode: 'marquee' });
      const additive = 'shiftKey' in event.evt && event.evt.shiftKey;
      if (!additive) select([]);
    }
  };

  const handleStagePointerMove = (event: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (isTouch(event.evt) && moveGesture(event.evt)) return;
    if (!draft) return;
    const stage = event.target.getStage();
    const point = stage ? toArtboard(stage) : null;
    if (point) setDraft({ ...draft, end: point, square: 'shiftKey' in event.evt && event.evt.shiftKey });
  };

  const handleStagePointerUp = (event: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (gestureRef.current) {
      if (!isTouch(event.evt) || event.evt.touches.length === 0) gestureRef.current = null;
      return;
    }
    if (!draft) return;
    setDraft(null);
    if (draft.mode === 'draw' && tool !== 'select' && !inking) {
      addElement(tool, drawnFrame(tool, draft.start, draft.end, draft.square ?? false));
      // New text is ready to type; on phones the edit sheet does that job.
      if (tool === 'text' && !compact) setEditingId(useEditor.getState().selectedIds[0] ?? null);
      return;
    }
    const area = normalize(draft.start, draft.end);
    if (area.width < DRAG_THRESHOLD && area.height < DRAG_THRESHOLD) return;
    const hits = page.elements.filter((element) => {
      const frame = element.frames[viewport];
      return frame && intersects(area, { ...frame, width: Math.max(frame.width, 1), height: Math.max(frame.height, 1) });
    });
    select(
      hits.map((element) => element.id),
      'shiftKey' in event.evt && event.evt.shiftKey,
    );
  };

  const handleElementPointerDown = (event: Konva.KonvaEventObject<MouseEvent | TouchEvent>, id: string) => {
    if (tool !== 'select' || previewing) return;
    event.cancelBubble = true;
    // On a phone the first tap only selects; the finger then scrolls the canvas,
    // so a swipe never drags an element by accident.
    if (isTouch(event.evt) && !selectedIds.includes(id)) {
      select([id]);
      const pointer = event.target.getStage()?.getPointerPosition();
      if (pointer) gestureRef.current = { kind: 'pan', pointer, scroll };
      return;
    }
    const additive = 'shiftKey' in event.evt && event.evt.shiftKey;
    if (additive) {
      select(selectedIds.includes(id) ? selectedIds.filter((selected) => selected !== id) : [...selectedIds, id]);
    } else if (!selectedIds.includes(id)) {
      select([id]);
    }
  };

  // Dragging one selected element moves the whole selection; the store is only
  // updated on drop so a drag is a single undo step.
  const handleDragStart = (id: string) => {
    const ids = useEditor.getState().selectedIds.includes(id) ? useEditor.getState().selectedIds : [id];
    const origins = new Map<string, Frame>();
    for (const elementId of ids) {
      const frame = page.elements.find((element) => element.id === elementId)?.frames[viewport];
      if (frame) origins.set(elementId, frame);
    }
    dragOriginRef.current = origins;
  };

  const handleDragMove = (id: string, x: number, y: number) => {
    const origins = dragOriginRef.current;
    const origin = origins?.get(id);
    if (!origins || !origin) return;
    const frames = [...origins.values()];
    const wanted = grid ? snapMove(origin, x - origin.x, y - origin.y, grid) : { dx: x - origin.x, dy: y - origin.y };
    if (canvasSettings.guides && !grid) {
      const box = boundsOf(frames);
      const others = page.elements.flatMap((element) => (element.frames[viewport] && !origins.has(element.id) ? [element.frames[viewport]] : []));
      const site: Frame = { x: 0, y: 0, width: siteWidth, height: 0 };
      const aligned = alignToOthers({ ...box, x: box.x + wanted.dx, y: box.y + wanted.dy }, [site, ...others], GUIDE_REACH / zoom);
      wanted.dx += aligned.dx;
      wanted.dy += aligned.dy;
      setGuides(aligned.guides);
    }
    const move = limitMove(frames, wanted.dx, wanted.dy, viewport);
    for (const [elementId, start] of origins) {
      nodesRef.current.get(elementId)?.position({ x: start.x + move.dx, y: start.y + move.dy });
    }
  };

  const handleDragEnd = (id: string, x: number, y: number) => {
    const origins = dragOriginRef.current;
    const origin = origins?.get(id);
    dragOriginRef.current = null;
    setGuides([]);
    if (!origins || !origin) {
      const frame = page.elements.find((element) => element.id === id)?.frames[viewport];
      if (frame) nodesRef.current.get(id)?.position({ x: frame.x, y: frame.y });
      return;
    }
    moveElements([...origins.keys()], x - origin.x, y - origin.y);
  };

  const handleTransformEnd = (id: string, node: Konva.Group) => {
    const element = page.elements.find((candidate) => candidate.id === id);
    const frame = element?.frames[viewport];
    if (!element || !frame) return;
    const width = Math.max(element.shape === 'line' ? 1 : 8, Math.round(frame.width * node.scaleX()));
    const height = Math.max(element.shape === 'line' ? 1 : 8, Math.round(frame.height * node.scaleY()));
    node.scale({ x: 1, y: 1 });
    const resized = { x: Math.round(node.x()), y: Math.round(node.y()), width, height };
    const next = grid && element.shape !== 'line' ? snapFrame(resized, grid, frame) : resized;
    const fitted = fitTextFrame(element, next, viewport, project.tokens);
    // React skips props that end up unchanged, so the node is moved back by hand.
    node.position({ x: fitted.x, y: fitted.y });
    setFrame(id, fitted, selectedIds.length > 1 ? `resize:${selectedIds.join()}` : undefined);
  };

  const handleEditText = (id: string) => {
    if (previewing || inking) return;
    selectOnly(id);
    const element = page.elements.find((candidate) => candidate.id === id);
    if (!element || element.shape === 'image' || element.shape === 'line') return;
    if (compact) requestAnimationFrame(() => document.getElementById('element-text-input')?.focus());
    else setEditingId(id);
  };

  const finishEditing = () => {
    setEditingId(null);
    const { project: current, deleteSelected } = useEditor.getState();
    const element = findPage(current, activePageId).elements.find((candidate) => candidate.id === editingId);
    if (element?.shape !== 'text' || element.text.trim()) return;
    selectOnly(element.id);
    deleteSelected();
  };

  const handleWheel = (event: Konva.KonvaEventObject<WheelEvent>) => {
    event.evt.preventDefault();
    if (event.evt.ctrlKey || event.evt.metaKey) {
      applyZoom(zoom * (event.evt.deltaY > 0 ? 0.92 : 1.08));
      return;
    }
    if (previewing) {
      setPageScroll((current) => Math.min(maxPageScroll, Math.max(0, current + event.evt.deltaY / zoom)));
      return;
    }
    setScroll((current) => clampScroll({ x: current.x + (event.evt.shiftKey ? event.evt.deltaY : event.evt.deltaX), y: current.y + (event.evt.shiftKey ? 0 : event.evt.deltaY) }));
  };

  const draftFrame = draft ? (draft.mode === 'draw' && tool !== 'select' && !inking ? drawnFrame(tool, draft.start, draft.end, draft.square ?? false) : normalize(draft.start, draft.end)) : null;
  const previewFor = (frame: Frame): PreviewState | null =>
    previewing
      ? { run: previewRun, inView: frame.y - pageScroll < deviceHeight * 0.92, reducedMotion, onAction: handlePreviewAction }
      : null;
  const editing = previewing || morphing ? undefined : page.elements.find((element) => element.id === editingId);
  const editingFrame = editing?.frames[viewport];
  const visibleElements = page.elements.flatMap((element) => {
    const frame = element.frames[viewport];
    return frame ? [{ element, frame: lerpFrame(element.frames[morph.from] ?? frame, frame, morph.progress) }] : [];
  });

  return (
    <div
      ref={containerRef}
      className={`relative h-full w-full touch-none overflow-hidden ${BACKGROUND[canvasSettings.grid]} md:rounded-[20px] ${tool === 'select' ? '' : tool === 'eraser' ? 'cursor-cell' : 'cursor-crosshair'}`}
      data-testid="canvas"
      // Pinches are taken before Konva sees them; otherwise it starts dragging
      // the element under a finger and swallows the rest of the gesture.
      onTouchStartCapture={(event) => {
        if (event.nativeEvent.touches.length >= 2 && startPinch(event.nativeEvent)) event.stopPropagation();
      }}
      onTouchMoveCapture={(event) => {
        if (gestureRef.current?.kind === 'pinch' && moveGesture(event.nativeEvent)) event.stopPropagation();
      }}
      onTouchEndCapture={(event) => {
        if (gestureRef.current?.kind === 'pinch' && event.nativeEvent.touches.length === 0) gestureRef.current = null;
      }}
      onTouchCancelCapture={() => {
        gestureRef.current = null;
      }}
      aria-label={t('tools.label')}
    >
      {hasSize && (
        <Stage
          width={size.width}
          height={size.height}
          onMouseDown={handleStagePointerDown}
          onTouchStart={handleStagePointerDown}
          onMouseMove={handleStagePointerMove}
          onTouchMove={handleStagePointerMove}
          onMouseUp={handleStagePointerUp}
          onTouchEnd={handleStagePointerUp}
          onWheel={handleWheel}
          onPointerDown={pen.onPointerDown}
          onPointerMove={pen.onPointerMove}
          onPointerUp={pen.onPointerUp}
          onPointerCancel={pen.cancel}
        >
          <Layer>
            <Group x={offset.x} y={offset.y} scaleX={shownZoom} scaleY={shownZoom}>
              <DeviceShell viewport={viewport} width={artboardWidth} height={artboardHeight} zoom={shownZoom} path={page.path} />
              <Group clipX={0} clipY={0} clipWidth={artboardWidth} clipHeight={artboardHeight}>
              <Group y={-pageScroll}>
              <Rect
                name="artboard"
                width={artboardWidth}
                height={Math.max(artboardHeight, siteHeight)}
                fill={project.tokens.colors.background}
              />
              {visibleElements.map(({ element, frame }) => (
                <ElementNode
                  key={element.id}
                  element={element}
                  frame={frame}
                  fontSize={lerp(fontSizeFor(element.style, morph.from), fontSizeFor(element.style, viewport), morph.progress)}
                  tokens={project.tokens}
                  fontVersion={fontVersion}
                  direction={project.siteDirection}
                  uiDirection={LOCALES[locale].dir}
                  siteWidth={artboardWidth}
                  zoom={shownZoom}
                  selected={selectedIds.includes(element.id)}
                  componentLabel={element.component === 'shape' ? null : t(`component.${element.component}`)}
                  hasBehavior={hasBehavior(element, project)}
                  draggable={tool === 'select' && !morphing && (!compact || selectedIds.includes(element.id))}
                  registerNode={registerNode}
                  onPointerDown={handleElementPointerDown}
                  onDragStart={handleDragStart}
                  onDragMove={handleDragMove}
                  onDragEnd={handleDragEnd}
                  onTransformEnd={handleTransformEnd}
                  onEditText={handleEditText}
                  preview={previewFor(frame)}
                  editing={element.id === editing?.id}
                />
              ))}
              {!previewing && siteHeight > SCREEN_HEIGHT[viewport] && (
                <FirstScreenGuide y={SCREEN_HEIGHT[viewport]} width={artboardWidth} zoom={shownZoom} label={t('canvas.firstScreen')} direction={LOCALES[locale].dir} />
              )}
              {guides.map(({ axis, at, from, to }) => (
                <Line key={axis} points={axis === 'x' ? [at, from, at, to] : [from, at, to, at]} stroke={theme.holo[3] ?? theme.guide} strokeWidth={1 / zoom} listening={false} />
              ))}
              {draftFrame && (
                <Rect
                  {...draftFrame}
                  height={Math.max(draftFrame.height, 1)}
                  cornerRadius={draft?.mode === 'draw' && tool === 'circle' ? draftFrame.width / 2 : 0}
                  fill={draft?.mode === 'marquee' ? 'rgba(134,211,255,0.14)' : 'rgba(185,168,255,0.16)'}
                  stroke={theme.guide}
                  strokeWidth={1 / zoom}
                  dash={[6 / zoom, 4 / zoom]}
                  listening={false}
                />
              )}
              </Group>
              </Group>
            </Group>
            <Transformer
              ref={transformerRef}
              rotateEnabled={false}
              flipEnabled={false}
              keepRatio={false}
              ignoreStroke
              borderStroke={theme.guide}
              borderStrokeWidth={1.5}
              anchorStroke={theme.shellInset}
              anchorFill="#f5f8ff"
              anchorSize={compact ? 14 : 9}
              anchorCornerRadius={compact ? 7 : 3}
              boundBoxFunc={(_, box) => {
                const left = Math.max(offset.x, box.x);
                const top = Math.max(offset.y, box.y);
                const right = Math.min(offset.x + siteWidth * zoom, box.x + box.width);
                return { ...box, x: left, y: top, width: right - left, height: box.y + box.height - top };
              }}
            />
          </Layer>
          {!previewing && !morphing && (sketchVisible || inking) && (
            <SketchLayer sketch={sketch.filter((ink) => ink.id !== noteDraft?.id)} offset={offset} zoom={zoom} width={siteWidth} height={siteHeight} liveRef={pen.liveRef} registerInk={pen.registerInk} />
          )}
        </Stage>
      )}

      {editing && editingFrame && (
        <TextEditor
          key={editing.id}
          element={editing}
          project={project}
          viewport={viewport}
          box={{ x: offset.x + editingFrame.x * zoom, y: offset.y + editingFrame.y * zoom, width: editingFrame.width * zoom, height: editingFrame.height * zoom }}
          zoom={zoom}
          onDone={finishEditing}
        />
      )}

      {noteDraft && inking && <NoteEditor key={noteDraft.id} note={noteDraft} left={offset.x + noteDraft.x * zoom} top={offset.y + noteDraft.y * zoom} maxLeft={size.width} onDone={() => setNoteDraft(null)} />}

      {!compact && !previewing && !morphing && hasSize && siteHeight < MAX_PAGE_HEIGHT && (viewport === 'desktop' || page.mobileLayout === 'custom') && (
        <button
          type="button"
          data-testid="extend-page"
          onClick={() => setPageHeight(siteHeight + PAGE_STEP)}
          className="glass-strong absolute flex h-9 -translate-x-1/2 items-center gap-2 rounded-xl px-3 text-[13px] font-medium whitespace-nowrap text-ink-200 hover:text-ink-100"
          style={{ left: offset.x + (siteWidth * zoom) / 2, top: offset.y + siteHeight * zoom + 20 }}
        >
          {icons.plus}
          {t('canvas.extend')}
        </button>
      )}

      {toast && (
        <p role="status" className="pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 glass-menu rounded-xl px-3 py-2 text-sm font-medium" dir="auto">
          {toast}
        </p>
      )}

      {visibleElements.length === 0 && sketch.length === 0 && (
        <p className="pointer-events-none absolute inset-x-0 top-1/2 text-center text-sm text-ink-400">{t(inking ? 'pen.hint' : 'canvas.empty')}</p>
      )}

      <div className="glass-strong absolute end-4 bottom-4 flex items-center gap-1 rounded-2xl p-1 max-md:end-3 max-md:top-3 max-md:bottom-auto">
        <span className="contents max-md:hidden">
          <IconButton label={t('tools.zoomOut')} onClick={() => applyZoom(zoom / 1.2)}>
            {icons.zoomOut}
          </IconButton>
        </span>
        <span dir="ltr" className="w-12 text-center text-xs text-ink-300 tabular-nums">
          {Math.round(zoom * 100)}%
        </span>
        <span className="contents max-md:hidden">
          <IconButton label={t('tools.zoomIn')} onClick={() => applyZoom(zoom * 1.2)}>
            {icons.zoomIn}
          </IconButton>
        </span>
        {sketch.length > 0 && !inking && !previewing && (
          <IconButton label={t(sketchVisible ? 'pen.hide' : 'pen.show')} onClick={() => useUi.getState().setSketchVisible(!sketchVisible)} testId="sketch-toggle">
            {sketchVisible ? icons.eye : icons.eyeOff}
          </IconButton>
        )}
        <IconButton
          label={t('tools.zoomFit')}
          testId="zoom-fit"
          onClick={() => {
            setZoom(fitZoom());
            setScroll({ x: 0, y: 0 });
          }}
        >
          {icons.fit}
        </IconButton>
      </div>
    </div>
  );
}
