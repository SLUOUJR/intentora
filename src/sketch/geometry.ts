import type { Frame, InkNote, InkStroke } from '../model/schema';

export interface Point {
  x: number;
  y: number;
}

const NOTE_LINE_CHARS = 30;
const NOTE_LINE_HEIGHT = 1.35;
const NOTE_PADDING = 0.55;
// Average letter width against the font size, for sizing a note without a canvas.
const LETTER_WIDTH = 0.56;

export function toPoints(flat: readonly number[]): Point[] {
  const points: Point[] = [];
  for (let index = 0; index + 1 < flat.length; index += 2) points.push({ x: flat[index] ?? 0, y: flat[index + 1] ?? 0 });
  return points;
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function pathLength(points: readonly Point[]): number {
  return points.reduce((total, point, index) => total + (index === 0 ? 0 : distance(point, points[index - 1] ?? point)), 0);
}

export function boxOf(points: readonly Point[]): Frame {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { x, y } of points) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

export function centerOf(box: Frame): Point {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

export function diagonal(box: Frame): number {
  return Math.hypot(box.width, box.height);
}

// Zero inside the box.
export function distanceToBox(point: Point, box: Frame): number {
  const dx = Math.max(box.x - point.x, 0, point.x - box.x - box.width);
  const dy = Math.max(box.y - point.y, 0, point.y - box.y - box.height);
  return Math.hypot(dx, dy);
}

export function boxGap(a: Frame, b: Frame): number {
  const dx = Math.max(a.x - b.x - b.width, 0, b.x - a.x - a.width);
  const dy = Math.max(a.y - b.y - b.height, 0, b.y - a.y - a.height);
  return Math.hypot(dx, dy);
}

export function distanceToSegment(point: Point, a: Point, b: Point): number {
  const length = distance(a, b);
  if (length === 0) return distance(point, a);
  const along = Math.max(0, Math.min(1, ((point.x - a.x) * (b.x - a.x) + (point.y - a.y) * (b.y - a.y)) / length ** 2));
  return distance(point, { x: a.x + along * (b.x - a.x), y: a.y + along * (b.y - a.y) });
}

export function distanceToPath(point: Point, path: readonly Point[]): number {
  const [only] = path;
  if (path.length === 1 && only) return distance(point, only);
  return path.reduce((nearest, current, index) => {
    const previous = path[index - 1];
    return previous ? Math.min(nearest, distanceToSegment(point, previous, current)) : nearest;
  }, Infinity);
}

// Sampled along the path, because a straight line is stored as its two ends only.
export function pathToBox(path: readonly Point[], box: Frame, step: number): number {
  return path.reduce((nearest, point, index) => {
    const from = path[index - 1] ?? point;
    const count = Math.max(1, Math.ceil(distance(from, point) / step));
    const samples = Array.from({ length: count }, (_, sample) => distanceToBox({ x: from.x + ((point.x - from.x) * (sample + 1)) / count, y: from.y + ((point.y - from.y) * (sample + 1)) / count }, box));
    return Math.min(nearest, ...samples);
  }, Infinity);
}

export function polygonArea(points: readonly Point[]): number {
  const sum = points.reduce((total, point, index) => {
    const next = points[(index + 1) % points.length] ?? point;
    return total + point.x * next.y - next.x * point.y;
  }, 0);
  return Math.abs(sum) / 2;
}

// Ramer-Douglas-Peucker: drops the points a pen reports that do not change the line.
// Iterative, since one long scribble can hold thousands of points.
export function simplifyPath(points: readonly Point[], tolerance: number): Point[] {
  if (points.length <= 2) return [...points];
  const kept = new Set([0, points.length - 1]);
  const ranges: [number, number][] = [[0, points.length - 1]];
  for (let range = ranges.pop(); range; range = ranges.pop()) {
    const [from, to] = range;
    const [start, end] = [points[from], points[to]];
    if (!start || !end) continue;
    let [farthest, reach] = [-1, tolerance];
    for (let index = from + 1; index < to; index += 1) {
      const point = points[index];
      const away = point ? distanceToSegment(point, start, end) : 0;
      if (away > reach) [farthest, reach] = [index, away];
    }
    if (farthest < 0) continue;
    kept.add(farthest);
    ranges.push([from, farthest], [farthest, to]);
  }
  return points.filter((_, index) => kept.has(index));
}

export function wrapNote(text: string): string[] {
  return text.split('\n').flatMap((paragraph) => {
    const lines = [''];
    for (const word of paragraph.trim().split(/\s+/)) {
      const line = lines.at(-1) ?? '';
      if (line && line.length + word.length + 1 > NOTE_LINE_CHARS) lines.push(word);
      else lines[lines.length - 1] = line ? `${line} ${word}` : word;
    }
    return lines;
  });
}

// The tag a note is drawn on. Its center is where the designer tapped.
export function noteBox(note: Pick<InkNote, 'x' | 'y' | 'size' | 'text'>): Frame {
  const lines = wrapNote(note.text);
  const width = (Math.max(...lines.map((line) => line.length)) * LETTER_WIDTH + NOTE_PADDING * 2) * note.size;
  const height = (lines.length * NOTE_LINE_HEIGHT + NOTE_PADDING * 2) * note.size;
  return { x: note.x - width / 2, y: note.y - height / 2, width, height };
}

export function touchesStroke(stroke: InkStroke, point: Point, reach: number): boolean {
  return distanceToPath(point, toPoints(stroke.points)) <= reach + stroke.width / 2;
}
