import type { Frame } from './schema';

const toGrid = (value: number, grid: number) => Math.round(value / grid) * grid;

// The grabbed element lands on the grid; the rest of the selection keeps its
// distance to it.
export function snapMove(origin: Frame, dx: number, dy: number, grid: number): { dx: number; dy: number } {
  return { dx: toGrid(origin.x + dx, grid) - origin.x, dy: toGrid(origin.y + dy, grid) - origin.y };
}

function snapSpan(start: number, size: number, grid: number, previous: { start: number; size: number } | null): { start: number; size: number } {
  const end = start + size;
  // Edges the designer did not touch stay where they are, even off the grid.
  const from = previous && Math.abs(previous.start - start) < 1 ? previous.start : toGrid(start, grid);
  const to = previous && Math.abs(previous.start + previous.size - end) < 1 ? previous.start + previous.size : toGrid(end, grid);
  return { start: from, size: Math.max(grid, to - from) };
}

export function snapFrame(frame: Frame, grid: number, previous: Frame | null = null): Frame {
  const across = snapSpan(frame.x, frame.width, grid, previous && { start: previous.x, size: previous.width });
  const down = snapSpan(frame.y, frame.height, grid, previous && { start: previous.y, size: previous.height });
  return { x: across.start, y: down.start, width: across.size, height: down.size };
}

// A divider keeps its thickness; only its position and length follow the grid.
export function snapLine(frame: Frame, grid: number): Frame {
  const snapped = snapFrame(frame, grid);
  return frame.width >= frame.height ? { ...snapped, height: frame.height } : { ...snapped, width: frame.width };
}
