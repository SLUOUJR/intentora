import Konva from 'konva';
import { Fragment, useEffect, useRef, useState } from 'react';
import { Circle, Group, Image as KonvaImage, Label, Line, Rect, Tag, Text } from 'react-konva';
import { fontWeightOf, gradientLine, shadowOf, textAlignOf, textDirectionOf, withOpacity } from '../../model/appearance';
import { HEADING_SIZE, type Animation, type CanvasElement, type DesignTokens, type Frame } from '../../model/schema';
import { menuLabels } from '../../site/targets';
import { canvasFont } from './fonts';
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

// Marks shrink with the page below this zoom, or they would cover it.
const FULL_MARK_ZOOM = 0.4;
const NAV_INSET = 32;
const NAV_BRAND_SCALE = 1.15;

interface ElementNodeProps {
  element: CanvasElement;
  frame: Frame;
  fontSize: number;
  tokens: DesignTokens;
  // Text measured with a fallback font keeps its old line breaks until it is drawn anew.
  // Only the text is: replacing the whole element would end a drag or a double click.
  fontVersion: number;
  direction: 'ltr' | 'rtl';
  uiDirection: 'ltr' | 'rtl';
  siteWidth: number;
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
  // The words are being typed in a field on top of the canvas.
  editing?: boolean;
}

export function ElementNode({
  element,
  frame,
  fontSize,
  tokens,
  fontVersion,
  direction,
  uiDirection,
  siteWidth,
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
  editing = false,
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
  const visible = (hex: string) => withOpacity(hex, style.opacity);
  const shadow = shadowOf(style);
  const shadowProps = shadow ? { shadowColor: shadow.color, shadowBlur: shadow.blur, shadowOffsetY: shadow.y } : {};
  const gradient = style.fill && style.gradient ? { line: gradientLine(style.gradient.angle, frame.width, frame.height), stops: [0, visible(style.fill), 1, visible(style.gradient.to)] } : null;
  const isText = element.shape === 'text';
  const textProps = {
    height: isText ? undefined : frame.height,
    verticalAlign: isText ? 'top' : 'middle',
    fontSize,
    fontFamily: canvasFont(tokens, style.fontSize >= HEADING_SIZE),
    fontStyle: String(fontWeightOf(style)),
    lineHeight: style.lineHeight,
    fill: isText ? visible(style.textColor) : style.textColor,
    direction: textDirectionOf(element.text, direction),
    listening: false,
  };
  // Text runs to the edge of its box, so its mark goes just outside unless the site ends there.
  const markSize = 5 * px * Math.min(1, zoom / FULL_MARK_ZOOM);
  const markGap = markSize * 1.8;
  const markBesideText = direction === 'rtl' ? Math.max(-markGap, markGap - frame.x) : Math.min(frame.width + markGap, siteWidth - frame.x - markGap);
  const menu = element.component === 'navbar' && element.shape === 'rect' ? menuLabels(element.text) : [];
  const startSide = direction === 'rtl' ? 'right' : 'left';
  const endSide = direction === 'rtl' ? 'left' : 'right';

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
          {...shadowProps}
          {...(gradient
            ? { fillLinearGradientStartPoint: gradient.line.start, fillLinearGradientEndPoint: gradient.line.end, fillLinearGradientColorStops: gradient.stops }
            : { fill: style.fill ? visible(style.fill) : undefined })}
          stroke={style.stroke ? visible(style.stroke) : style.fill ? undefined : PLACEHOLDER_STROKE}
          strokeWidth={1}
          dash={style.fill || style.stroke ? undefined : [6, 4]}
          listening={false}
        />
      )}

      {element.shape === 'image' &&
        (image ? (
          <KonvaImage image={image} width={frame.width} height={frame.height} crop={coverCrop(image, frame)} cornerRadius={style.radius} opacity={style.opacity / 100} {...shadowProps} listening={false} />
        ) : (
          <>
            <Rect width={frame.width} height={frame.height} fill={tokens.colors.surface} stroke={style.stroke ?? PLACEHOLDER_STROKE} strokeWidth={1} cornerRadius={style.radius} listening={false} />
            <Line points={[0, 0, frame.width, frame.height]} stroke={PLACEHOLDER_STROKE} strokeWidth={1} listening={false} />
            <Line points={[frame.width, 0, 0, frame.height]} stroke={PLACEHOLDER_STROKE} strokeWidth={1} listening={false} />
          </>
        ))}

      {isLine && <Rect width={Math.max(frame.width, 1)} height={Math.max(frame.height, 1)} fill={visible(style.stroke ?? PLACEHOLDER_STROKE)} listening={false} />}

      {element.text && element.shape !== 'image' && !isLine && !editing && menu.length === 0 && (
        <Text key={fontVersion} {...textProps} text={element.text} width={frame.width} padding={isText ? 0 : 12} align={textAlignOf(element, direction)} wrap="word" />
      )}

      {/* The running site puts the brand at the start and the links at the end. */}
      {menu.length > 0 && !editing && (
        <Fragment key={fontVersion}>
          <Text {...textProps} text={menu[0]} x={NAV_INSET} width={frame.width - NAV_INSET * 2} align={startSide} fontSize={fontSize * NAV_BRAND_SCALE} fontStyle="700" wrap="none" />
          <Text {...textProps} text={menu.slice(1).join('\u2003\u2002')} x={NAV_INSET} width={frame.width - NAV_INSET * 2} align={endSide} wrap="none" />
        </Fragment>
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
          x={isText ? markBesideText : direction === 'rtl' ? markInset : frame.width - markInset}
          y={Math.min(MARK_INSET * px, frame.height / 2)}
          radius={markSize}
          stroke={theme.shellInset}
          strokeWidth={markSize * 0.3}
          fillLinearGradientStartPoint={{ x: -markSize, y: -markSize }}
          fillLinearGradientEndPoint={{ x: markSize, y: markSize }}
          fillLinearGradientColorStops={theme.holoStops}
          listening={false}
        />
      )}
    </Group>
  );
}
