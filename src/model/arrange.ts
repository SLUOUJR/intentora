import { boundsOf } from './guides';
import type { Frame } from './schema';

export const ALIGNMENTS = ['left', 'centerX', 'right', 'top', 'centerY', 'bottom'] as const;
export type Alignment = (typeof ALIGNMENTS)[number];
export type Axis = 'x' | 'y';

// One element lines up with the site, several line up with each other.
export function alignFrames(frames: readonly Frame[], alignment: Alignment, site: Frame): Frame[] {
  const box = frames.length > 1 ? boundsOf(frames) : site;
  return frames.map((frame) => {
    switch (alignment) {
      case 'left':
        return { ...frame, x: box.x };
      case 'centerX':
        return { ...frame, x: Math.round(box.x + (box.width - frame.width) / 2) };
      case 'right':
        return { ...frame, x: box.x + box.width - frame.width };
      case 'top':
        return { ...frame, y: box.y };
      case 'centerY':
        return { ...frame, y: Math.round(box.y + (box.height - frame.height) / 2) };
      case 'bottom':
        return { ...frame, y: box.y + box.height - frame.height };
    }
  });
}

// Equal gaps between neighbours; the outer two stay where they are.
export function distributeFrames(frames: readonly Frame[], axis: Axis): Frame[] {
  if (frames.length < 3) return [...frames];
  const size = axis === 'x' ? 'width' : 'height';
  const box = boundsOf(frames);
  const gap = (box[size] - frames.reduce((total, frame) => total + frame[size], 0)) / (frames.length - 1);
  const placed = new Map<Frame, number>();
  let cursor = box[axis];
  for (const frame of [...frames].sort((a, b) => a[axis] - b[axis])) {
    placed.set(frame, Math.round(cursor));
    cursor += frame[size] + gap;
  }
  return frames.map((frame) => ({ ...frame, [axis]: placed.get(frame) ?? frame[axis] }));
}
