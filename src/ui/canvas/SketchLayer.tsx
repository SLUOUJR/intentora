import type Konva from 'konva';
import { memo, type RefObject } from 'react';
import { Circle, Group, Layer, Line, Rect, Text } from 'react-konva';
import { textDirectionOf } from '../../model/appearance';
import type { Ink } from '../../model/schema';
import { noteBox, wrapNote, type Point } from '../../sketch/geometry';
import { readableInk } from '../../sketch/picture';
import { useUi } from '../../store/uiStore';
import { UI_FONT } from './theme';

// A stable value: the live line is moved by hand, and a new array on each render would reset it.
const NO_POINTS: number[] = [];

type RegisterInk = (id: string, node: Konva.Node | null) => void;

const InkNode = memo(function InkNode({ ink, registerInk }: { ink: Ink; registerInk: RegisterInk }) {
  const ref = (node: Konva.Node | null) => registerInk(ink.id, node);
  if (ink.kind === 'note') {
    const box = noteBox(ink);
    return (
      <Group ref={ref} x={box.x} y={box.y}>
        <Rect width={box.width} height={box.height} cornerRadius={ink.size * 0.4} fill={ink.color} shadowColor="#02040f" shadowBlur={ink.size * 0.6} shadowOpacity={0.35} />
        <Text
          text={wrapNote(ink.text).join('\n')}
          width={box.width}
          height={box.height}
          align="center"
          verticalAlign="middle"
          wrap="none"
          lineHeight={1.35}
          fontSize={ink.size}
          fontFamily={UI_FONT}
          fill={readableInk(ink.color)}
          direction={textDirectionOf(ink.text, 'ltr')}
        />
      </Group>
    );
  }
  const [x, y] = ink.points;
  if (ink.points.length === 2) return <Circle ref={ref} x={x} y={y} radius={ink.width / 2} fill={ink.color} />;
  return <Line ref={ref} points={ink.points} stroke={ink.color} strokeWidth={ink.width} lineCap="round" lineJoin="round" />;
});

interface SketchLayerProps {
  sketch: readonly Ink[];
  offset: Point;
  zoom: number;
  width: number;
  height: number;
  liveRef: RefObject<Konva.Line | null>;
  registerInk: RegisterInk;
}

// A layer of its own, so writing repaints the ink and not the whole page.
export function SketchLayer({ sketch, offset, zoom, width, height, liveRef, registerInk }: SketchLayerProps) {
  const penColor = useUi((state) => state.penColor);
  const penWidth = useUi((state) => state.penWidth);
  return (
    <Layer listening={false}>
      <Group x={offset.x} y={offset.y} scaleX={zoom} scaleY={zoom} clipX={0} clipY={0} clipWidth={width} clipHeight={height}>
        {sketch.map((ink) => (
          <InkNode key={ink.id} ink={ink} registerInk={registerInk} />
        ))}
        <Line ref={liveRef} points={NO_POINTS} stroke={penColor} strokeWidth={penWidth / zoom} lineCap="round" lineJoin="round" />
      </Group>
    </Layer>
  );
}
