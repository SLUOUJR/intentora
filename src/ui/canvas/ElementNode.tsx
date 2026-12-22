import Konva from 'konva';
import { useEffect, useRef, useState } from 'react';
import { Circle, Group, Image as KonvaImage, Label, Line, Rect, Tag, Text } from 'react-konva';
import type { Animation, CanvasElement, DesignTokens, Frame } from '../../model/schema';
import { PLACEHOLDER_STROKE, UI_FONT, useCanvasTheme } from './theme';

const LINE_HIT_PADDING = 6;
const MARK_INSET = 12;
const ENTRANCE_OFFSET = 32;
const GHOST_OPACITY = 0.15;

type EasingName = 'EaseInOut' | 'EaseIn' | 'EaseOut' | 'Linear' | 'BackEaseOut' | 'BounceEaseOut';

const EASING: Record<CanvasElement['behavior']['animation']['easing'], EasingName> = {
  ease: 'EaseInOut',
  easeIn: 'EaseIn',
  easeOut: 'EaseOut',
  easeInOut: 'EaseInOut',
  linear: 'Linear',
  spring: 'BackEaseOut',
};

function easingFunction(name: EasingName) {
  return (t: number, b: number, c: number, d: number): number => Number(Konva.Easings[name](t, b, c, d));
}

function entranceStart(animation: Animation, direction: 'ltr' | 'rtl', reducedMotion: boolean) {
  const start = { dx: 0, dy: 0, scale: 1 };
  if (reducedMotion) return start;
  const fromStart = direction === 'ltr' ? -ENTRANCE_OFFSET : ENTRANCE_OFFSET;
  switch (animation) {
    case 'slideUp':
    case 'bounce':
      start.dy = ENTRANCE_OFFSET;
      break;
    case 'slideDown':
      start.dy = -ENTRANCE_OFFSET;
      break;
    case 'slideFromStart':
      start.dx = fromStart;
      break;
    case 'slideFromEnd':
      start.dx = -fromStart;
      break;
    case 'scale':
      start.scale = 0.92;
      break;
    case 'none':
    case 'fade':
      break;
  }
  return start;
}

export interface PreviewState {
  run: number;
  inView: boolean;
  reducedMotion: boolean;
  onAction: (element: CanvasElement) => void;
}

// Plays the element's entrance once per preview run, at the moment its
// appearance trigger fires, so designers can feel the timing before building.
function useEntrance(node: Konva.Group | null, element: CanvasElement, frame: Frame, direction: 'ltr' | 'rtl', preview: PreviewState | null) {
  const playedRun = useRef<number | null>(null);
  const run = preview?.run ?? null;
  const inView = preview?.inView ?? false;
  const reducedMotion = preview?.reducedMotion ?? false;
  const { appear, animation } = element.behavior;
  const centerX = frame.x + frame.width / 2;
  const centerY = frame.y + frame.height / 2;

  useEffect(() => {
    if (!node) return;
    if (run === null) {
      playedRun.current = null;
      node.opacity(1);
      node.scale({ x: 1, y: 1 });
      return;
    }
    if (playedRun.current === run) return;
    if (appear.trigger === 'onEvent') {
      node.opacity(GHOST_OPACITY);
      return;
    }
    const animated = animation.type !== 'none' || appear.trigger !== 'immediate';
    if (!animated) {
      playedRun.current = run;
      return;
    }
    const start = entranceStart(animation.type, direction, reducedMotion);
    node.opacity(0);
    node.position({ x: centerX + start.dx, y: centerY + start.dy });
    node.scale({ x: start.scale, y: start.scale });
    if (appear.trigger === 'scrollIntoView' && !inView) return;

    playedRun.current = run;
    const delay = appear.trigger === 'afterDelay' ? appear.delayMs : 0;
    const easing = easingFunction(animation.type === 'bounce' && !reducedMotion ? 'BounceEaseOut' : EASING[animation.easing]);
    let tween: Konva.Tween | null = null;
    const timer = setTimeout(() => {
      tween = new Konva.Tween({
        node,
        duration: Math.max(animation.type === 'none' ? 150 : animation.durationMs, 1) / 1000,
        easing,
        opacity: 1,
        x: centerX,
        y: centerY,
        scaleX: 1,
        scaleY: 1,
      });
      tween.play();
    }, delay);
    return () => {
      clearTimeout(timer);
      tween?.destroy();
      if (playedRun.current === run && !tween) playedRun.current = null;
    };
  }, [node, run, inView, reducedMotion, appear.trigger, appear.delayMs, animation.type, animation.durationMs, animation.easing, centerX, centerY, direction]);
}

function useHtmlImage(src: string | null): HTMLImageElement | null {
  const [loaded, setLoaded] = useState<{ src: string; image: HTMLImageElement } | null>(null);
  useEffect(() => {
    if (!src) return;
    const img = new window.Image();
    img.onload = () => setLoaded({ src, image: img });
    img.src = src;
    return () => {
      img.onload = null;
    };
  }, [src]);
  return loaded && loaded.src === src ? loaded.image : null;
}

function coverCrop(image: HTMLImageElement, frame: Frame) {
  const frameRatio = frame.width / Math.max(frame.height, 1);
  const imageRatio = image.width / Math.max(image.height, 1);
  if (imageRatio > frameRatio) {
    const width = image.height * frameRatio;
    return { x: (image.width - width) / 2, y: 0, width, height: image.height };
  }
  const height = image.width / frameRatio;
  return { x: 0, y: (image.height - height) / 2, width: image.width, height };
}

interface ElementNodeProps {
  element: CanvasElement;
  frame: Frame;
  fontSize: number;
  tokens: DesignTokens;
  direction: 'ltr' | 'rtl';
  uiDirection: 'ltr' | 'rtl';
  zoom: number;
  selected: boolean;
  componentLabel: string | null;
  hasBehavior: boolean;
  draggable: boolean;
  registerNode: (id: string, node: Konva.Group | null) => void;
  onPointerDown: (event: Konva.KonvaEventObject<MouseEvent | TouchEvent>, id: string) => void;
  onDragStart: (id: string) => void;
  onDragMove: (id: string, x: number, y: number) => void;
  onDragEnd: (id: string, x: number, y: number) => void;
  onTransformEnd: (id: string, node: Konva.Group) => void;
  onEditText: (id: string) => void;
  preview: PreviewState | null;
}

export function ElementNode({
  element,
  frame,
  fontSize,
  tokens,
  direction,
  uiDirection,
  zoom,
  selected,
  componentLabel,
  hasBehavior,
  draggable,
  registerNode,
  onPointerDown,
  onDragStart,
  onDragMove,
  onDragEnd,
  onTransformEnd,
  onEditText,
  preview,
}: ElementNodeProps) {
  const theme = useCanvasTheme();
  const image = useHtmlImage(element.imageData);
  const groupRef = useRef<Konva.Group | null>(null);
  const [node, setNode] = useState<Konva.Group | null>(null);
  const [hovered, setHovered] = useState(false);
  const previewing = preview !== null;
  const { hover, click } = element.behavior;
  useEntrance(node, element, frame, direction, preview);

  const tweenScale = (target: Konva.Group, scale: number, lift: number) => {
    target.to({ scaleX: scale, scaleY: scale, y: frame.y + frame.height / 2 - lift, duration: 0.15, easing: easingFunction('EaseOut') });
  };

  const handleHover = (entering: boolean) => {
    setHovered(entering);
    if (!previewing) return;
    const target = groupRef.current;
    const stage = target?.getStage();
    if (stage) stage.container().style.cursor = entering && click.action !== 'none' ? 'pointer' : '';
    if (!target || preview.reducedMotion) return;
    if (hover.effect === 'scale') tweenScale(target, entering ? 1.03 : 1, 0);
    if (hover.effect === 'lift') tweenScale(target, 1, entering ? 4 : 0);
  };

  const handlePreviewClick = () => {
    const target = groupRef.current;
    if (!previewing || !target) return;
    if (click.effect === 'press' || click.effect === 'pulse') {
      const scale = click.effect === 'press' ? 0.96 : 1.05;
      target.to({ scaleX: scale, scaleY: scale, duration: 0.08, onFinish: () => target.to({ scaleX: 1, scaleY: 1, duration: 0.12 }) });
    }
    if (click.effect === 'ripple') {
      const pointer = target.getRelativePointerPosition();
      const ripple = new Konva.Circle({ x: pointer?.x ?? frame.width / 2, y: pointer?.y ?? frame.height / 2, radius: 4, fill: '#ffffff', opacity: 0.35, listening: false });
      target.add(ripple);
      ripple.to({ radius: Math.max(frame.width, frame.height), opacity: 0, duration: 0.5, onFinish: () => ripple.destroy() });
    }
    preview.onAction(element);
  };
  const px = 1 / zoom;
  // Marks sit inside the element so nothing spills over the edge of the site.
  const labelInside = frame.y * zoom < 20;
  const markInset = Math.min(MARK_INSET * px, frame.width / 2);
  const { style } = element;
  const isLine = element.shape === 'line';
  const fontFamily = `${fontSize >= 28 ? tokens.fonts.heading : tokens.fonts.body}, Inter, 'Noto Sans Arabic', system-ui, sans-serif`;
  const align = element.shape === 'text' ? (direction === 'rtl' ? 'right' : 'left') : 'center';

  return (
    <Group
      ref={(group) => {
        groupRef.current = group;
        registerNode(element.id, group);
        if (group !== node) setNode(group);
      }}
      id={element.id}
      name="element"
      // Preview animates around the center; editing keeps the top-left origin the transformer expects.
      x={previewing ? frame.x + frame.width / 2 : frame.x}
      y={previewing ? frame.y + frame.height / 2 : frame.y}
      offsetX={previewing ? frame.width / 2 : 0}
      offsetY={previewing ? frame.height / 2 : 0}
      draggable={draggable && !previewing}
      onMouseEnter={() => handleHover(true)}
      onMouseLeave={() => handleHover(false)}
      onClick={handlePreviewClick}
      onTap={handlePreviewClick}
      onMouseDown={(event) => onPointerDown(event, element.id)}
      onTouchStart={(event) => onPointerDown(event, element.id)}
      onDragStart={() => onDragStart(element.id)}
      onDragMove={(event) => onDragMove(element.id, event.target.x(), event.target.y())}
      onDragEnd={(event) => onDragEnd(element.id, event.target.x(), event.target.y())}
      onTransformEnd={() => groupRef.current && onTransformEnd(element.id, groupRef.current)}
      onDblClick={() => onEditText(element.id)}
      onDblTap={() => onEditText(element.id)}
    >
      <Rect
        name="hit"
        x={isLine ? -LINE_HIT_PADDING : 0}
        y={isLine ? -LINE_HIT_PADDING : 0}
        width={frame.width + (isLine ? LINE_HIT_PADDING * 2 : 0)}
        height={frame.height + (isLine ? LINE_HIT_PADDING * 2 : 0)}
        fill="transparent"
      />

      {element.shape === 'rect' && (
        <Rect
          width={frame.width}
          height={frame.height}
          cornerRadius={Math.min(style.radius, frame.width / 2, frame.height / 2)}
          fill={style.fill ?? undefined}
          stroke={style.stroke ?? (style.fill ? undefined : PLACEHOLDER_STROKE)}
          strokeWidth={1}
          dash={style.fill || style.stroke ? undefined : [6, 4]}
          listening={false}
        />
      )}

      {element.shape === 'image' &&
        (image ? (
          <KonvaImage image={image} width={frame.width} height={frame.height} crop={coverCrop(image, frame)} cornerRadius={style.radius} listening={false} />
        ) : (
          <>
            <Rect width={frame.width} height={frame.height} fill={tokens.colors.surface} stroke={style.stroke ?? PLACEHOLDER_STROKE} strokeWidth={1} cornerRadius={style.radius} listening={false} />
            <Line points={[0, 0, frame.width, frame.height]} stroke={PLACEHOLDER_STROKE} strokeWidth={1} listening={false} />
            <Line points={[frame.width, 0, 0, frame.height]} stroke={PLACEHOLDER_STROKE} strokeWidth={1} listening={false} />
          </>
        ))}

      {isLine && <Rect width={Math.max(frame.width, 1)} height={Math.max(frame.height, 1)} fill={style.stroke ?? PLACEHOLDER_STROKE} listening={false} />}

      {element.text && element.shape !== 'image' && !isLine && (
        <Text
          text={element.text}
          width={frame.width}
          height={frame.height}
          padding={element.shape === 'text' ? 0 : 12}
          fontSize={fontSize}
          fontFamily={fontFamily}
          fontStyle={fontSize >= 28 ? '600' : 'normal'}
          lineHeight={1.25}
          fill={style.textColor}
          align={align}
          verticalAlign={element.shape === 'text' ? 'top' : 'middle'}
          direction={direction}
          wrap="word"
          ellipsis
          listening={false}
        />
      )}

      {previewing && hovered && (hover.effect === 'glow' || hover.effect === 'darken' || hover.effect === 'lighten') && (
        <Rect
          width={frame.width}
          height={frame.height}
          cornerRadius={Math.min(style.radius, frame.width / 2, frame.height / 2)}
          fill={hover.effect === 'darken' ? '#000000' : hover.effect === 'lighten' ? '#ffffff' : tokens.colors.accent}
          opacity={hover.effect === 'glow' ? 0.18 : 0.14}
          shadowColor={hover.effect === 'glow' ? tokens.colors.accent : undefined}
          shadowBlur={hover.effect === 'glow' ? 24 : 0}
          listening={false}
        />
      )}
      {previewing && hovered && hover.effect === 'underline' && (
        <Rect y={frame.height - 2} width={frame.width} height={2} fill={style.textColor} listening={false} />
      )}
      {previewing && hovered && hover.effect === 'showTooltip' && (
        <Label y={-32} listening={false}>
          <Tag fill="#f5f8ff" cornerRadius={4} />
          <Text
            text={hover.note || element.name || element.text}
            padding={6}
            fontSize={13}
            fill={theme.shellInset}
            fontFamily={UI_FONT}
            direction={direction}
          />
        </Label>
      )}

      {!previewing && hovered && !selected && <Rect width={frame.width} height={frame.height} stroke={theme.guide} strokeWidth={1.5 * px} listening={false} />}

      {/* Not while selected: the label would stretch the resize box, which measures the whole group. */}
      {componentLabel && !previewing && hovered && !selected && (
        <Label x={labelInside && direction === 'rtl' ? MARK_INSET * 2 * px : 0} y={labelInside ? 0 : -20 * px} listening={false}>
          <Tag fill={theme.shell} cornerRadius={5 * px} />
          <Text text={componentLabel} padding={4 * px} fontSize={11 * px} direction={uiDirection} fontFamily={UI_FONT} fill="#f5f8ff" />
        </Label>
      )}

      {hasBehavior && !previewing && (
        <Circle
          x={direction === 'rtl' ? markInset : frame.width - markInset}
          y={Math.min(MARK_INSET * px, frame.height / 2)}
          radius={5 * px}
          stroke={theme.shellInset}
          strokeWidth={1.5 * px}
          fillLinearGradientStartPoint={{ x: -5 * px, y: -5 * px }}
          fillLinearGradientEndPoint={{ x: 5 * px, y: 5 * px }}
          fillLinearGradientColorStops={theme.holoStops}
          listening={false}
        />
      )}
    </Group>
  );
}
