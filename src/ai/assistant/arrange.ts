import { VIEWPORTS, type CanvasElement, type Frame, type Page } from '../../model/schema';
import { fitCanvas, shiftBelow } from './sections';

const isWide = (frame: Frame) => frame.width >= 1300;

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
