import { VIEWPORT_WIDTH, type CanvasElement, type Frame, type InkNote, type Page, type Project, type Viewport } from '../model/schema';
import { boxGap, boxOf, centerOf, diagonal, distance, distanceToBox, distanceToPath, noteBox, pathLength, pathToBox, polygonArea, simplifyPath, toPoints, type Point } from './geometry';

// Turns pen strokes into statements a builder can act on: what was circled, what
// an arrow connects and where a note sits. Handwriting is located but not read;
// that takes a model that can see the picture.

export interface DrawnShape {
  number: number;
  label: string;
  box: Frame;
  // The elements it was drawn around, when it circles something already designed.
  around: CanvasElement[];
}

export interface Area {
  row: 'top' | 'middle' | 'bottom';
  column: 'start' | 'center' | 'end';
}

export type Place = { kind: 'element'; element: CanvasElement } | { kind: 'shape'; shape: DrawnShape } | { kind: 'area'; area: Area };

export type SketchFact =
  | { kind: 'mark'; elements: CanvasElement[]; label: string }
  | { kind: 'shape'; shape: DrawnShape; at: Place }
  | { kind: 'link'; from: Place; to: Place; label: string; directed: boolean }
  | { kind: 'note'; text: string; at: Place }
  | { kind: 'freehand'; at: Place };

interface Path {
  points: Point[];
  box: Frame;
  length: number;
}

interface Arrow {
  path: Path;
  from: Point;
  to: Point;
  directed: boolean;
}

// The smallest drawing, in page pixels, that is read as a shape or an arrow
// rather than as part of a word.
const MIN_SIZE: Record<Viewport, number> = { desktop: 56, mobile: 26 };
const MAX_STROKES_IN_SHAPE = 4;

const makePath = (points: Point[]): Path => ({ points, box: boxOf(points), length: pathLength(points) });

function isLoop({ points, box, length }: Path, minSize: number): boolean {
  const [start, end] = [points[0], points.at(-1)];
  if (!start || !end || points.length < 4) return false;
  const size = diagonal(box);
  if (size < minSize || Math.min(box.width, box.height) < minSize * 0.35) return false;
  const closed = distance(start, end) <= Math.max(size * 0.22, minSize * 0.25);
  return closed && length < size * 5 && polygonArea(points) >= box.width * box.height * 0.42;
}

// Joins strokes end to end, for a box drawn as separate lines.
function joinPaths(paths: readonly Path[], gap: number): Path | null {
  let joined = paths[0]?.points ?? [];
  for (const { points } of paths.slice(1)) {
    const ends = [joined, [...joined].reverse()].flatMap((head) => [points, [...points].reverse()].map((tail) => ({ head, tail })));
    const best = ends.reduce<{ head: Point[]; tail: Point[]; gap: number } | null>((nearest, { head, tail }) => {
      const [a, b] = [head.at(-1), tail[0]];
      const between = a && b ? distance(a, b) : Infinity;
      return !nearest || between < nearest.gap ? { head, tail, gap: between } : nearest;
    }, null);
    if (!best || best.gap > gap) return null;
    joined = [...best.head, ...best.tail];
  }
  return makePath(joined);
}

function takeLoops(paths: readonly Path[], minSize: number): { loops: Path[]; rest: Path[] } {
  const loops: Path[] = [];
  const rest: Path[] = [];
  let index = 0;
  while (index < paths.length) {
    const taken = Array.from({ length: MAX_STROKES_IN_SHAPE }, (_, extra) => extra + 1).find((count) => {
      const group = paths.slice(index, index + count);
      if (group.length < count) return false;
      const size = diagonal(boxOf(group.flatMap(({ points }) => points)));
      const joined = joinPaths(group, size * 0.2);
      // Letters also close when joined, so a shape of several strokes must be larger.
      if (!joined || !isLoop(joined, count === 1 ? minSize : minSize * 1.6)) return false;
      loops.push(joined);
      return true;
    });
    const current = paths[index];
    if (!taken && current) rest.push(current);
    index += taken ?? 1;
  }
  return { loops, rest };
}

function turnAt(points: readonly Point[], index: number): number {
  const [before, corner, after] = [points[index - 1], points[index], points[index + 1]];
  if (!before || !corner || !after) return 0;
  const incoming = Math.atan2(corner.y - before.y, corner.x - before.x);
  const outgoing = Math.atan2(after.y - corner.y, after.x - corner.x);
  const turn = Math.abs(incoming - outgoing);
  return turn > Math.PI ? 2 * Math.PI - turn : turn;
}

// A line with its own head: the pen reaches the tip, then turns back sharply.
function readShaft(path: Path, minSize: number): { from: Point; to: Point; hasHead: boolean } | null {
  const points = simplifyPath(path.points, Math.min(diagonal(path.box) * 0.03, minSize * 0.15));
  const [from] = points;
  if (!from) return null;
  const tipIndex = points.reduce((best, point, index) => (distance(from, point) > distance(from, points[best] ?? from) ? index : best), 0);
  const tip = points[tipIndex];
  if (!tip) return null;
  const reach = distance(from, tip);
  if (reach < minSize || reach / pathLength(points.slice(0, tipIndex + 1)) < 0.6) return null;
  const tail = points.slice(tipIndex);
  const tailLength = pathLength(tail);
  if (tailLength < Math.min(reach * 0.06, minSize * 0.35)) return { from, to: tip, hasHead: false };
  const isHead = turnAt(points, tipIndex) > Math.PI * 0.55 && tail.every((point) => distance(point, tip) < reach * 0.5) && tailLength < reach * 1.6;
  return isHead ? { from, to: tip, hasHead: true } : null;
}

function isHeadStroke(stroke: Path, shaftLength: number, tip: Point, from: Point, minSize: number): boolean {
  if (stroke.length > shaftLength * 0.9 || stroke.length < Math.min(shaftLength * 0.04, minSize * 0.25)) return false;
  if (distanceToPath(tip, stroke.points) > Math.min(shaftLength * 0.14, minSize * 0.6)) return false;
  // The barbs of an arrow point back along its shaft.
  const middle = centerOf(stroke.box);
  return distance(middle, from) < distance(tip, from) + shaftLength * 0.02;
}

function takeArrows(paths: readonly Path[], minSize: number): { arrows: Arrow[]; rest: Path[] } {
  const arrows: Arrow[] = [];
  const rest: Path[] = [];
  let index = 0;
  while (index < paths.length) {
    const path = paths[index];
    index += 1;
    if (!path) continue;
    const shaft = readShaft(path, minSize);
    if (!shaft) {
      rest.push(path);
      continue;
    }
    if (shaft.hasHead) {
      arrows.push({ path, from: shaft.from, to: shaft.to, directed: true });
      continue;
    }
    const headsAt = (tip: Point, from: Point) => {
      let count = 0;
      for (const next of paths.slice(index, index + 2)) {
        if (!isHeadStroke(next, distance(shaft.from, shaft.to), tip, from, minSize)) break;
        count += 1;
      }
      return count;
    };
    const [atEnd, atStart] = [headsAt(shaft.to, shaft.from), headsAt(shaft.from, shaft.to)];
    index += Math.max(atEnd, atStart);
    arrows.push(atStart > atEnd ? { path, from: shaft.to, to: shaft.from, directed: true } : { path, from: shaft.from, to: shaft.to, directed: atEnd > 0 });
  }
  return { arrows, rest };
}

function clusterPaths(paths: readonly Path[], gap: number): Frame[] {
  const clusters: Frame[] = [];
  for (const { box } of paths) {
    let merged = box;
    for (let index = clusters.length - 1; index >= 0; index -= 1) {
      const other = clusters[index];
      if (!other || boxGap(other, merged) > gap) continue;
      merged = boxOf([other, merged].flatMap(({ x, y, width, height }) => [{ x, y }, { x: x + width, y: y + height }]));
      clusters.splice(index, 1);
    }
    clusters.push(merged);
  }
  return clusters;
}

const areaOf = ({ width, height }: Frame) => width * height;
const contains = (outer: Frame, point: Point) => distanceToBox(point, outer) === 0;

function overlap(a: Frame, b: Frame): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return Math.max(0, width) * Math.max(0, height);
}

export function readSketch(page: Page, viewport: Viewport, direction: Project['siteDirection']): SketchFact[] {
  const inks = page.sketch[viewport];
  if (inks.length === 0) return [];
  const minSize = MIN_SIZE[viewport];
  const siteWidth = VIEWPORT_WIDTH[viewport];
  const siteHeight = page.canvasHeight[viewport];
  const elements = page.elements.flatMap((element) => (element.frames[viewport] ? [{ element, box: element.frames[viewport] }] : [])).sort((a, b) => areaOf(a.box) - areaOf(b.box));

  const strokes = inks.flatMap((ink) => (ink.kind === 'stroke' ? [makePath(toPoints(ink.points))] : []));
  const { loops, rest } = takeLoops(strokes, minSize);
  const { arrows, rest: loose } = takeArrows(rest, minSize);
  const notes = new Set(inks.filter((ink): ink is InkNote => ink.kind === 'note'));

  const takeNotes = (matches: (note: InkNote) => boolean): string => {
    const found = [...notes].filter(matches);
    for (const note of found) notes.delete(note);
    return found.map((note) => note.text.replace(/\s+/g, ' ').trim()).join(' · ');
  };

  const byReading = loops.map(({ box }) => box).sort((a, b) => (Math.abs(a.y - b.y) > Math.min(a.height, b.height) / 2 ? a.y - b.y : direction === 'rtl' ? b.x - a.x : a.x - b.x));
  const labels = new Map(
    // Inner shapes claim their notes before the shape around them.
    [...byReading].sort((a, b) => areaOf(a) - areaOf(b)).map((box): [Frame, string] => [box, takeNotes((note) => contains(box, note))]),
  );
  let drawn = 0;
  const shapes = byReading.map((box): DrawnShape => {
    const around = elements.filter((entry) => overlap(entry.box, box) >= Math.max(areaOf(entry.box), 1) * 0.7).map(({ element }) => element);
    return { number: around.length > 0 ? 0 : (drawn += 1), label: labels.get(box) ?? '', box, around };
  });

  const areaAt = ({ x, y }: Point): Area => {
    const third = Math.min(2, Math.max(0, Math.floor((x / siteWidth) * 3)));
    const sides = direction === 'rtl' ? (['end', 'center', 'start'] as const) : (['start', 'center', 'end'] as const);
    return { row: y < siteHeight / 3 ? 'top' : y < (siteHeight * 2) / 3 ? 'middle' : 'bottom', column: sides[third] ?? 'center' };
  };

  // Shapes win over elements, small boxes over the sections that hold them.
  const placeAt = (point: Point, reach: number, skip?: DrawnShape): Place => {
    const shape = shapes.filter((candidate) => candidate !== skip && distanceToBox(point, candidate.box) <= reach).sort((a, b) => areaOf(a.box) - areaOf(b.box))[0];
    const inside = elements.find(({ box }) => contains(box, point));
    if (shape && !(inside && areaOf(inside.box) < areaOf(shape.box) && shape.around.includes(inside.element))) {
      const [only] = shape.around;
      return only && shape.around.length === 1 ? { kind: 'element', element: only } : { kind: 'shape', shape };
    }
    const near = elements.filter(({ box }) => distanceToBox(point, box) <= reach);
    // A tip just outside a button belongs to the button, not to the section under it.
    const element = near[0]?.element ?? inside?.element;
    return element ? { kind: 'element', element } : { kind: 'area', area: areaAt(point) };
  };

  const reach = minSize * 0.7;
  const samePlace = (a: Place, b: Place) => (a.kind === 'element' && b.kind === 'element' && a.element === b.element) || (a.kind === 'shape' && b.kind === 'shape' && a.shape === b.shape);

  const links = arrows.flatMap(({ path, from, to, directed }): SketchFact[] => {
    const [start, end] = [placeAt(from, reach), placeAt(to, reach)];
    const connects = start.kind !== 'area' && end.kind !== 'area' && !samePlace(start, end);
    const adrift = start.kind === 'area' && end.kind === 'area' && distance(from, to) < minSize * 2.5;
    // A plain line that joins nothing is part of a drawing, and a short one is likely a letter.
    if ((!directed && !connects) || adrift) {
      loose.push(path);
      return [];
    }
    const label = takeNotes((note) => pathToBox(path.points, noteBox(note), reach) <= reach);
    return [{ kind: 'link', from: start, to: samePlace(start, end) ? { kind: 'area', area: areaAt(to) } : end, label, directed }];
  });

  return [
    ...shapes.map((shape): SketchFact => {
      if (shape.around.length > 0) return { kind: 'mark', elements: shape.around, label: shape.label };
      return { kind: 'shape', shape, at: placeAt(centerOf(shape.box), 0, shape) };
    }),
    ...links,
    ...[...notes].map((note): SketchFact => ({ kind: 'note', text: note.text.replace(/\s+/g, ' ').trim(), at: placeAt(note, reach) })),
    ...clusterPaths(loose, minSize).map((box): SketchFact => ({ kind: 'freehand', at: placeAt(centerOf(box), reach) })),
  ];
}

export function hasSketch(page: Page): boolean {
  return page.sketch.desktop.length > 0 || page.sketch.mobile.length > 0;
}
