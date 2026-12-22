import { buildLayoutTree, type LayoutNode } from '../prompt/layout';
import { VIEWPORT_WIDTH, type CanvasElement, type Page, type Project } from './schema';

const PHONE_WIDTH = VIEWPORT_WIDTH.mobile;
const PHONE_SCREEN_HEIGHT = 844;
const GUTTER = 16;
const STACK_GAP = 16;
const MAX_GAP = 56;
const MIN_TAP_HEIGHT = 44;
const LARGE_TYPE = 24;
// Average glyph width relative to the font size, used to estimate wrapping
// without a canvas so the result is the same on every machine.
const GLYPH_RATIO = 0.56;
const LINE_HEIGHT = 1.25;
const RECT_TEXT_PADDING = 24;

const FULL_WIDTH_COMPONENTS = new Set<CanvasElement['component']>(['button', 'input', 'card', 'section', 'hero', 'list', 'modal', 'image', 'heading', 'paragraph']);

function mobileType(fontSize: number): number {
  return fontSize <= LARGE_TYPE ? fontSize : Math.round(LARGE_TYPE + (fontSize - LARGE_TYPE) * 0.35);
}

function textHeight(text: string, fontSize: number, width: number): number {
  const perLine = Math.max(1, Math.floor(width / (fontSize * GLYPH_RATIO)));
  const lines = text.split('\n').reduce((total, line) => total + Math.max(1, Math.ceil(line.length / perLine)), 0);
  return Math.ceil(lines * fontSize * LINE_HEIGHT);
}

// Siblings whose vertical ranges overlap by half are one row on desktop.
function toRows(nodes: LayoutNode[]): LayoutNode[][] {
  const rows: LayoutNode[][] = [];
  for (const node of [...nodes].sort((a, b) => a.frame.y - b.frame.y)) {
    const row = rows.at(-1);
    const first = row?.[0];
    const overlap = first ? Math.min(first.frame.y + first.frame.height, node.frame.y + node.frame.height) - node.frame.y : 0;
    if (row && first && overlap >= Math.min(first.frame.height, node.frame.height) / 2) row.push(node);
    else rows.push([node]);
  }
  return rows;
}

function rowBottom(row: LayoutNode[]): number {
  return Math.max(...row.map((node) => node.frame.y + node.frame.height));
}

function place(node: LayoutNode, x: number, y: number, width: number, direction: Project['siteDirection']): number {
  const { element, frame } = node;
  const fontSize = mobileType(element.style.fontSize);
  if (element.text) element.style.mobileFontSize = fontSize === element.style.fontSize ? null : fontSize;

  let height = frame.height;
  if (element.shape === 'image') height = Math.round(frame.height * (width / Math.max(frame.width, 1)));
  if (element.shape === 'text') height = textHeight(element.text, fontSize, width);
  if (element.shape === 'rect' && element.text) height = Math.max(Math.min(height, 320), textHeight(element.text, fontSize, width - RECT_TEXT_PADDING) + RECT_TEXT_PADDING);
  if (element.component === 'button' || element.component === 'input') height = Math.max(MIN_TAP_HEIGHT, height);

  if (node.children.length > 0) {
    const top = Math.min(...node.children.map((child) => child.frame.y)) - frame.y;
    const bottom = frame.y + frame.height - Math.max(...node.children.map((child) => child.frame.y + child.frame.height));
    const inner = width - GUTTER * 2;
    const contentHeight = stack(node.children, x + GUTTER, y + Math.min(top, MAX_GAP), inner, direction);
    height = Math.min(top, MAX_GAP) + contentHeight + Math.min(bottom, MAX_GAP);
  }
  element.frames.mobile = { x, y, width, height };
  return height;
}

function stack(nodes: LayoutNode[], x: number, y: number, width: number, direction: Project['siteDirection']): number {
  let cursor = y;
  let previousBottom: number | null = null;
  for (const row of toRows(nodes)) {
    const top = Math.min(...row.map((node) => node.frame.y));
    if (previousBottom !== null) cursor += Math.min(MAX_GAP, Math.max(0, top - previousBottom));
    previousBottom = rowBottom(row);

    const ordered = [...row].sort((a, b) => (direction === 'rtl' ? b.frame.x - a.frame.x : a.frame.x - b.frame.x));
    const natural = ordered.reduce((total, node) => total + node.frame.width, 0) + STACK_GAP * (ordered.length - 1);
    if (ordered.length > 1 && natural <= width) {
      // A short row, such as a logo and links, still fits side by side.
      const gap = (width - natural) / (ordered.length - 1) + STACK_GAP;
      let offset = 0;
      let height = 0;
      for (const node of ordered) {
        const left = direction === 'rtl' ? x + width - offset - node.frame.width : x + offset;
        height = Math.max(height, place(node, Math.round(left), cursor, node.frame.width, direction));
        offset += node.frame.width + gap;
      }
      cursor += height;
      continue;
    }
    ordered.forEach((node, index) => {
      if (index > 0) cursor += STACK_GAP;
      const bleeds = x === 0 && node.frame.width >= VIEWPORT_WIDTH.desktop * 0.9;
      const available = x === 0 && !bleeds ? width - GUTTER * 2 : width;
      const fills = bleeds || node.frame.width > available || FULL_WIDTH_COMPONENTS.has(node.element.component);
      const nodeWidth = fills ? available : node.frame.width;
      const start = x === 0 && !bleeds ? GUTTER : x;
      const left = direction === 'rtl' ? start + available - nodeWidth : start;
      cursor += place(node, left, cursor, nodeWidth, direction);
    });
  }
  return cursor - y;
}

// Rebuilds the phone layout from the desktop one: rows become a single column in
// reading order, full-width bands stay full width and large type shrinks.
// Elements hidden on either viewport keep their state.
export function arrangeMobile(page: Page, direction: Project['siteDirection']): void {
  const elements = page.elements.filter((element) => element.frames.desktop && element.frames.mobile);
  if (elements.length === 0) return;
  const tree = buildLayoutTree({ ...page, elements }, 'desktop', direction);
  const first = Math.min(...tree.map((node) => node.frame.y));
  const top = Math.min(first, MAX_GAP);
  const height = stack(tree, 0, top, PHONE_WIDTH, direction);
  page.canvasHeight.mobile = Math.max(PHONE_SCREEN_HEIGHT, Math.round(top + height + GUTTER));
}
