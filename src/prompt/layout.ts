import { VIEWPORT_WIDTH, type CanvasElement, type Frame, type Page, type Viewport } from '../model/schema';

export interface LayoutNode {
  element: CanvasElement;
  frame: Frame;
  children: LayoutNode[];
}

const CONTAINER_SHAPES = new Set(['rect', 'image']);

function contains(outer: Frame, inner: Frame): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height &&
    outer.width * outer.height > inner.width * inner.height
  );
}

function readingOrder(a: LayoutNode, b: LayoutNode, direction: 'ltr' | 'rtl'): number {
  // Elements whose tops are within a row tolerance are read side by side.
  const rowTolerance = Math.min(a.frame.height, b.frame.height) / 2;
  if (Math.abs(a.frame.y - b.frame.y) > rowTolerance) return a.frame.y - b.frame.y;
  const aStart = direction === 'rtl' ? -(a.frame.x + a.frame.width) : a.frame.x;
  const bStart = direction === 'rtl' ? -(b.frame.x + b.frame.width) : b.frame.x;
  return aStart - bStart;
}

// Nesting is inferred from geometry: an element drawn fully inside a larger shape
// is treated as its child, which is how designers think about sketches.
export function buildLayoutTree(page: Page, viewport: Viewport, direction: 'ltr' | 'rtl'): LayoutNode[] {
  const nodes: LayoutNode[] = page.elements.flatMap((element) => {
    const frame = element.frames[viewport];
    return frame ? [{ element, frame, children: [] }] : [];
  });

  const roots: LayoutNode[] = [];
  for (const node of nodes) {
    let parent: LayoutNode | null = null;
    for (const candidate of nodes) {
      if (candidate === node || !CONTAINER_SHAPES.has(candidate.element.shape)) continue;
      if (!contains(candidate.frame, node.frame)) continue;
      if (!parent || candidate.frame.width * candidate.frame.height < parent.frame.width * parent.frame.height) parent = candidate;
    }
    (parent ? parent.children : roots).push(node);
  }

  const sortTree = (list: LayoutNode[]) => {
    list.sort((a, b) => readingOrder(a, b, direction));
    for (const node of list) sortTree(node.children);
  };
  sortTree(roots);
  return roots;
}

export function flattenTree(nodes: LayoutNode[]): LayoutNode[] {
  return nodes.flatMap((node) => [node, ...flattenTree(node.children)]);
}

export function describePlacement(frame: Frame, viewport: Viewport, direction: 'ltr' | 'rtl'): string {
  const canvasWidth = VIEWPORT_WIDTH[viewport];
  const widthPercent = Math.round((frame.width / canvasWidth) * 100);
  const size = `${Math.round(frame.width)}×${Math.round(frame.height)}px`;
  if (widthPercent >= 92) return `full width, ${Math.round(frame.height)}px tall`;

  const center = frame.x + frame.width / 2;
  const third = canvasWidth / 3;
  const physical = center < third ? 'left' : center > third * 2 ? 'right' : 'center';
  const logical =
    physical === 'center' ? 'centered' : (physical === 'left') === (direction === 'ltr') ? 'aligned to the start side' : 'aligned to the end side';
  return `${size} (~${widthPercent}% of the viewport width), ${logical}`;
}
