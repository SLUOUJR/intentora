import type { CSSProperties } from 'react';

const GAP = 14;
const EDGE = 12;

export type Side = 'bottom' | 'top' | 'right' | 'left' | 'center';

export interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface Placement {
  side: Side;
  callout: CSSProperties;
  arrow: CSSProperties | null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

// Puts the callout on the side of the target with the most room and points the
// arrow at the target's centre.
export function placeCallout(target: Box | null, size: { width: number; height: number }, screen: { width: number; height: number }): Placement {
  const { width, height } = size;
  if (!target) return { side: 'center', callout: { top: (screen.height - height) / 2, left: (screen.width - width) / 2 }, arrow: null };
  const centerX = target.left + target.width / 2;
  const centerY = target.top + target.height / 2;
  const room: Record<Exclude<Side, 'center'>, number> = {
    bottom: screen.height - (target.top + target.height) - GAP - EDGE - height,
    top: target.top - GAP - EDGE - height,
    right: screen.width - (target.left + target.width) - GAP - EDGE - width,
    left: target.left - GAP - EDGE - width,
  };
  const side = (['bottom', 'top', 'right', 'left'] as const).find((candidate) => room[candidate] >= 0);
  if (!side) {
    return { side: 'center', callout: { top: clamp(centerY - height / 2, EDGE, screen.height - height - EDGE), left: clamp(centerX - width / 2, EDGE, screen.width - width - EDGE) }, arrow: null };
  }
  if (side === 'bottom' || side === 'top') {
    const left = clamp(centerX - width / 2, EDGE, screen.width - width - EDGE);
    const top = side === 'bottom' ? target.top + target.height + GAP : target.top - GAP - height;
    return { side, callout: { top, left }, arrow: { left: clamp(centerX - left, 18, width - 18) } };
  }
  const top = clamp(centerY - height / 2, EDGE, screen.height - height - EDGE);
  const left = side === 'right' ? target.left + target.width + GAP : target.left - GAP - width;
  return { side, callout: { top, left }, arrow: { top: clamp(centerY - top, 18, height - 18) } };
}
