import { VIEWPORTS, fontSizeFor, type CanvasElement, type Frame, type Page, type Project } from '../../model/schema';
import { buildLayoutTree, type LayoutNode } from '../../prompt/layout';
import { fitCanvas, shiftBelow, textHeight } from './sections';

const WIDTH = 390;
const PADDING = 20;
const GAP = 16;
const MAX_MOBILE_TEXT = 36;

const isWide = (frame: Frame) => frame.width >= 1300;

// Rebuilds the mobile layout from the desktop one: a single column in reading
// order, with readable type and touch-sized controls.
export function arrangeMobile(project: Project, page: Page): number {
  const place = (node: LayoutNode, x: number, y: number, width: number): number => {
    const { element, frame, children } = node;
    const isText = element.shape === 'text';
    if (element.style.fontSize > MAX_MOBILE_TEXT) element.style.mobileFontSize = MAX_MOBILE_TEXT;
    let height: number;
    if (children.length > 0) {
      const padding = isWide(frame) ? PADDING : GAP;
      let cursor = y + (isWide(frame) ? 48 : GAP);
      for (const child of children) {
        // A picture drawn at the very top of a card stays attached to its edges.
        const flush = child.element.shape === 'image' && !isWide(frame) && child.frame.width >= frame.width * 0.95;
        cursor = place(child, flush ? x : x + padding, flush && child === children[0] ? y : cursor, flush ? width : width - padding * 2) + GAP;
      }
      height = cursor - GAP - y + (isWide(frame) ? 48 : GAP);
    } else if (isText) height = textHeight(element.text || ' ', width, fontSizeFor(element.style, 'mobile'));
    else if (element.shape === 'image') height = Math.min(320, Math.round((frame.height / Math.max(frame.width, 1)) * width));
    else if (element.shape === 'line') height = Math.max(1, Math.min(frame.height, 4));
    else if (element.component === 'button' || (element.component === 'input' && frame.height <= 90)) height = 52;
    else if (element.component === 'navbar') height = 64;
    else height = Math.max(Math.min(frame.height, 480), element.text ? textHeight(element.text, width - 24, fontSizeFor(element.style, 'mobile')) + 24 : 0);
    element.frames.mobile = { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
    return y + height;
  };

  let y = 0;
  let moved = 0;
  const popups: CanvasElement[] = [];
  for (const node of buildLayoutTree(page, 'desktop', project.siteDirection)) {
    // Popups float above the page, so they do not take part in the column.
    if (node.element.component === 'modal' || node.element.behavior.appear.trigger === 'afterDelay') {
      popups.push(node.element);
      continue;
    }
    const wide = isWide(node.frame);
    y = place(node, wide ? 0 : PADDING, y + (wide || y === 0 ? 0 : GAP), wide ? WIDTH : WIDTH - PADDING * 2);
    moved += 1;
  }
  for (const element of popups) {
    const frame = element.frames.mobile;
    if (frame) element.frames.mobile = { ...frame, x: PADDING, width: Math.min(frame.width, WIDTH - PADDING * 2) };
  }
  fitCanvas(page);
  return moved;
}

export interface Block {
  root: CanvasElement;
  members: Set<string>;
}

// A block is a full-width shape with everything drawn on top of it.
export function pageBlocks(page: Page): Block[] {
  const roots = page.elements
    .filter((element) => element.frames.desktop && isWide(element.frames.desktop) && element.shape !== 'text' && element.component !== 'modal')
    .filter((element, _, all) => !all.some((other) => other !== element && covers(other, element)))
    .sort((a, b) => (a.frames.desktop?.y ?? 0) - (b.frames.desktop?.y ?? 0));
  return roots.map((root) => ({ root, members: new Set(page.elements.filter((element) => element === root || covers(root, element)).map((element) => element.id)) }));
}

function covers(outer: CanvasElement, inner: CanvasElement): boolean {
  return VIEWPORTS.some((viewport) => {
    const [a, b] = [outer.frames[viewport], inner.frames[viewport]];
    if (!a || !b || (viewport === 'mobile' && outer.frames.desktop && inner.frames.desktop)) return false;
    const middle = b.y + b.height / 2;
    return middle >= a.y && middle < a.y + a.height && b.height < a.height;
  });
}

export function removeBlock(page: Page, block: Block): void {
  page.elements = page.elements.filter((element) => !block.members.has(element.id));
  for (const viewport of VIEWPORTS) {
    const frame = block.root.frames[viewport];
    if (frame) shiftBelow(page, viewport, frame.y, -frame.height);
  }
  fitCanvas(page);
}

export function moveBlock(page: Page, block: Block, direction: 'up' | 'down'): boolean {
  const blocks = pageBlocks(page).filter(({ root }) => root.component !== 'navbar' && root.component !== 'footer');
  const index = blocks.findIndex(({ root }) => root.id === block.root.id);
  const other = blocks[direction === 'up' ? index - 1 : index + 1];
  if (index < 0 || !other) return false;
  const [upper, lower] = direction === 'up' ? [other, block] : [block, other];
  for (const viewport of VIEWPORTS) {
    const [a, b] = [upper.root.frames[viewport], lower.root.frames[viewport]];
    if (!a || !b) continue;
    const [upBy, downBy] = [b.y - a.y, b.y + b.height - (a.y + a.height)];
    for (const element of page.elements) {
      const frame = element.frames[viewport];
      if (!frame) continue;
      if (lower.members.has(element.id)) frame.y -= upBy;
      else if (upper.members.has(element.id)) frame.y += downBy;
    }
  }
  return true;
}
