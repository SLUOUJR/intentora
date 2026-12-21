import type Konva from 'konva';
import { useEffect, useRef, useState } from 'react';
import { Circle, Group, Image as KonvaImage, Line, Rect, Text } from 'react-konva';
import type { CanvasElement, DesignTokens, Frame } from '../../model/schema';

const PLACEHOLDER_STROKE = '#4a4a55';
const LABEL_COLOR = '#75757f';
const SIGNAL = '#f5b544';
const LINE_HIT_PADDING = 6;

function useHtmlImage(src: string | null): HTMLImageElement | null {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!src) {
      setImage(null);
      return;
    }
    const img = new window.Image();
    img.onload = () => setImage(img);
    img.src = src;
    return () => {
      img.onload = null;
    };
  }, [src]);
  return image;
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
  tokens: DesignTokens;
  direction: 'ltr' | 'rtl';
  uiDirection: 'ltr' | 'rtl';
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
}

export function ElementNode({
  element,
  frame,
  tokens,
  direction,
  uiDirection,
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
}: ElementNodeProps) {
  const image = useHtmlImage(element.imageData);
  const groupRef = useRef<Konva.Group | null>(null);
  const { style } = element;
  const isLine = element.shape === 'line';
  const fontFamily = `${style.fontSize >= 28 ? tokens.fonts.heading : tokens.fonts.body}, Inter, 'Noto Sans Arabic', system-ui, sans-serif`;
  const align = element.shape === 'text' ? (direction === 'rtl' ? 'right' : 'left') : 'center';

  return (
    <Group
      ref={(node) => {
        groupRef.current = node;
        registerNode(element.id, node);
      }}
      id={element.id}
      name="element"
      x={frame.x}
      y={frame.y}
      draggable={draggable}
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
            <Rect width={frame.width} height={frame.height} fill="#141418" stroke={style.stroke ?? PLACEHOLDER_STROKE} strokeWidth={1} cornerRadius={style.radius} listening={false} />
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
          fontSize={style.fontSize}
          fontFamily={fontFamily}
          fontStyle={style.fontSize >= 28 ? '600' : 'normal'}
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

      {componentLabel && (
        <Text
          text={componentLabel}
          y={-15}
          x={direction === 'rtl' ? frame.width - 200 : 0}
          width={200}
          align={direction === 'rtl' ? 'right' : 'left'}
          fontSize={11}
          direction={uiDirection}
          fontFamily="Inter, 'Noto Sans Arabic', system-ui, sans-serif"
          fill={LABEL_COLOR}
          listening={false}
        />
      )}

      {hasBehavior && <Circle x={direction === 'rtl' ? 0 : frame.width} y={0} radius={5} fill={SIGNAL} stroke="#0b0b0d" strokeWidth={2} listening={false} />}
    </Group>
  );
}
