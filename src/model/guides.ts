import type { Frame } from './schema';

export interface Guide {
  axis: 'x' | 'y';
  at: number;
  from: number;
  to: number;
}

interface Match {
  shift: number;
  guide: Guide;
}

const lines = (start: number, size: number) => [start, start + size / 2, start + size];

function closest(axis: Guide['axis'], moving: Frame, targets: readonly Frame[], reach: number): Match | null {
  const span = (frame: Frame) => (axis === 'x' ? lines(frame.x, frame.width) : lines(frame.y, frame.height));
  const across = (frame: Frame): [number, number] => (axis === 'x' ? [frame.y, frame.y + frame.height] : [frame.x, frame.x + frame.width]);
  let best: Match | null = null;
  for (const target of targets) {
    for (const at of span(target)) {
      for (const edge of span(moving)) {
        const shift = at - edge;
        if (Math.abs(shift) > reach || (best && Math.abs(shift) >= Math.abs(best.shift))) continue;
        const [a, b] = [across(moving), across(target)];
        best = { shift, guide: { axis, at, from: Math.min(a[0], b[0]), to: Math.max(a[1], b[1]) } };
      }
    }
  }
  return best;
}

export function boundsOf(frames: readonly Frame[]): Frame {
  const x = Math.min(...frames.map((frame) => frame.x));
  const y = Math.min(...frames.map((frame) => frame.y));
  return {
    x,
    y,
    width: Math.max(...frames.map((frame) => frame.x + frame.width)) - x,
    height: Math.max(...frames.map((frame) => frame.y + frame.height)) - y,
  };
}

// Pulls a dragged box onto the nearest edge or center of another element.
export function alignToOthers(moving: Frame, targets: readonly Frame[], reach: number): { dx: number; dy: number; guides: Guide[] } {
  const x = closest('x', moving, targets, reach);
  const y = closest('y', moving, targets, reach);
  return { dx: x?.shift ?? 0, dy: y?.shift ?? 0, guides: [x?.guide, y?.guide].filter((guide) => guide !== undefined) };
}
