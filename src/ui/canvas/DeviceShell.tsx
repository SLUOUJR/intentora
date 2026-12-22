import { Circle, Group, Line, Rect, Text } from 'react-konva';
import type { Viewport } from '../../model/schema';
import { GUIDE, HOLO_STOPS, SHELL, SHELL_SIZE, SHELL_INSET, SHELL_TEXT, UI_FONT } from './theme';

interface DeviceShellProps {
  viewport: Viewport;
  width: number;
  height: number;
  zoom: number;
  path: string;
}

export function DeviceShell({ viewport, width, height, zoom, path }: DeviceShellProps) {
  const px = 1 / zoom;
  const { top, side, bottom, radius } = SHELL_SIZE[viewport];
  const outer = { x: -side * px, y: -top * px, width: width + side * 2 * px, height: height + (top + bottom) * px };
  const pill = Math.min(320, (width * zoom) / 2) * px;
  return (
    <Group listening={false}>
      <Rect
        {...outer}
        cornerRadius={viewport === 'desktop' ? [radius * px, radius * px, 4 * px, 4 * px] : radius * px}
        fill={SHELL}
        strokeWidth={1.5 * px}
        strokeLinearGradientStartPoint={{ x: 0, y: 0 }}
        strokeLinearGradientEndPoint={{ x: outer.width, y: Math.min(outer.height, outer.width * 1.2) }}
        strokeLinearGradientColorStops={HOLO_STOPS}
        shadowColor="#02040f"
        shadowBlur={50}
        shadowOpacity={0.55}
        shadowOffsetY={18}
      />
      {viewport === 'desktop' ? (
        <>
          {[0, 1, 2].map((index) => (
            <Circle key={index} x={(16 + index * 13) * px} y={(-top / 2) * px} radius={3.5 * px} stroke={SHELL_TEXT} strokeWidth={px} opacity={0.6} />
          ))}
          <Rect x={(width - pill) / 2} y={-(top - 6) * px} width={pill} height={(top - 12) * px} cornerRadius={11 * px} fill={SHELL_INSET} />
          <Text text={path} x={(width - pill) / 2} y={-(top - 6) * px} width={pill} height={(top - 12) * px} align="center" verticalAlign="middle" fontSize={11 * px} fontFamily={UI_FONT} fill={SHELL_TEXT} wrap="none" ellipsis />
        </>
      ) : (
        <>
          <Rect x={width / 2 - 28 * px} y={-(top / 2 + 3) * px} width={56 * px} height={6 * px} cornerRadius={3 * px} fill={SHELL_INSET} />
          <Rect x={width / 2 - 44 * px} y={height + (bottom / 2 - 1) * px} width={88 * px} height={3 * px} cornerRadius={2 * px} fill={SHELL_TEXT} opacity={0.5} />
        </>
      )}
    </Group>
  );
}

export function FirstScreenGuide({ y, width, zoom, label, direction }: { y: number; width: number; zoom: number; label: string; direction: 'ltr' | 'rtl' }) {
  const px = 1 / zoom;
  const tag = 92 * px;
  const x = direction === 'rtl' ? 0 : width - tag;
  return (
    <Group listening={false} opacity={0.85}>
      <Line points={[0, y, width, y]} stroke={GUIDE} strokeWidth={px} dash={[4 * px, 5 * px]} />
      <Rect x={x} y={y - 18 * px} width={tag} height={18 * px} fill={SHELL} opacity={0.85} />
      <Text text={label} x={x} y={y - 18 * px} width={tag} height={18 * px} align="center" verticalAlign="middle" fontSize={10.5 * px} fontFamily={UI_FONT} fill={SHELL_TEXT} direction={direction} />
    </Group>
  );
}
