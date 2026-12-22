import { buildLayoutTree, type LayoutNode } from '../prompt/layout';
import { boundsOf } from './guides';
import { VIEWPORT_WIDTH, type CanvasElement, type Frame, type Page, type Project } from './schema';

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
const RECT_TEXT_PADDING = 24;
const COLUMN_GAP = 32;
const CAPTION_GAP = 40;
const MIN_TYPE = 11;
// Two elements that share this much of the smaller one were drawn as one picture.
const OVERLAP_SHARE = 0.1;

const FULL_WIDTH_COMPONENTS = new Set<CanvasElement['component']>(['button', 'input', 'card', 'section', 'hero', 'list', 'modal', 'image', 'heading', 'paragraph']);

function mobileType(fontSize: number): number {
  return fontSize <= LARGE_TYPE ? fontSize : Math.round(LARGE_TYPE + (fontSize - LARGE_TYPE) * 0.35);
}

function textHeight({ text, style }: CanvasElement, fontSize: number, width: number): number {
  const perLine = Math.max(1, Math.floor(width / (fontSize * GLYPH_RATIO)));
  const lines = text.split('\n').reduce((total, line) => total + Math.max(1, Math.ceil(line.length / perLine)), 0);
  return Math.ceil(lines * fontSize * style.lineHeight);
}

// One element, or several that overlap and have to keep their composition.
interface Block {
  frame: Frame;
  nodes: LayoutNode[];
}

const right = (frame: Frame) => frame.x + frame.width;
const bottom = (frame: Frame) => frame.y + frame.height;
const isBand = (node: LayoutNode) => node.frame.width >= VIEWPORT_WIDTH.desktop * 0.9;

function overlaps(a: Frame, b: Frame): boolean {
  const width = Math.min(right(a), right(b)) - Math.max(a.x, b.x);
  const height = Math.min(bottom(a), bottom(b)) - Math.max(a.y, b.y);
  return width > 0 && height > 0 && width * height >= Math.min(a.width * a.height, b.width * b.height) * OVERLAP_SHARE;
}

function toBlocks(nodes: LayoutNode[]): Block[] {
  const blocks: LayoutNode[][] = [];
  for (const node of nodes) {
    const touching = isBand(node) ? [] : blocks.filter((block) => block.some((other) => !isBand(other) && overlaps(other.frame, node.frame)));
    for (const block of touching) blocks.splice(blocks.indexOf(block), 1);
    blocks.push([...touching.flat(), node]);
  }
  return blocks.map((block) => ({ nodes: block, frame: boundsOf(block.map((node) => node.frame)) }));
}

// Blocks whose vertical ranges overlap by half are one row on desktop.
function toRows(blocks: Block[]): Block[][] {
  const rows: Block[][] = [];
  for (const block of [...blocks].sort((a, b) => a.frame.y - b.frame.y)) {
    const row = rows.at(-1);
    const extent = row && boundsOf(row.map((other) => other.frame));
    const shared = extent ? Math.min(bottom(extent), bottom(block.frame)) - block.frame.y : 0;
    if (row && extent && shared >= Math.min(extent.height, block.frame.height) / 2) row.push(block);
    else rows.push([block]);
  }
  return rows;
}

// Blocks of a row that sit above each other, such as a title, its text and its
// buttons beside a picture, are read together before the next column.
function toColumns(row: Block[], direction: Project['siteDirection']): Block[][] {
  const columns: Block[][] = [];
  for (const block of [...row].sort((a, b) => a.frame.x - b.frame.x)) {
    const column = columns.at(-1);
    if (column && block.frame.x < Math.max(...column.map((other) => right(other.frame)))) column.push(block);
    else columns.push([block]);
  }
  return direction === 'rtl' ? columns.reverse() : columns;
}

const isLoose = (block: Block) => block.nodes.every(({ element }) => element.shape === 'text' || element.shape === 'line');

function sharesColumns(above: Block[], below: Block[], direction: Project['siteDirection']): boolean {
  const [a, b] = [toColumns(above, direction), toColumns(below, direction)].map((columns) => columns.map((column) => boundsOf(column.map((block) => block.frame))));
  return Boolean(a && b && a.length > 1 && a.length === b.length && a.every((column, index) => b.every((other, at) => (column.x < right(other) && other.x < right(column)) === (at === index))));
}

// Questions above their answers, or pictures above their captions, form columns
// even though each line is a row of its own. Rows of cards stay rows.
function joinCaptions(rows: Block[][], direction: Project['siteDirection']): Block[][] {
  const joined: Block[][] = [];
  for (const row of rows) {
    const above = joined.at(-1);
    const gap = above ? Math.min(...row.map((block) => block.frame.y)) - Math.max(...above.map((block) => bottom(block.frame))) : 0;
    if (above && gap <= CAPTION_GAP && row.every(isLoose) && sharesColumns(above, row, direction)) above.push(...row);
    else joined.push([...row]);
  }
  return joined;
}

function scaleInto(nodes: LayoutNode[], from: Frame, x: number, y: number, scale: number): void {
  for (const { element, frame, children } of nodes) {
    element.frames.mobile = {
      x: Math.round(x + (frame.x - from.x) * scale),
      y: Math.round(y + (frame.y - from.y) * scale),
      width: Math.round(frame.width * scale),
      height: Math.max(1, Math.round(frame.height * scale)),
    };
    if (element.text) element.style.mobileFontSize = scale === 1 ? null : Math.max(MIN_TYPE, Math.round(element.style.fontSize * scale));
    scaleInto(children, from, x, y, scale);
  }
}

function place(node: LayoutNode, x: number, y: number, width: number, direction: Project['siteDirection']): number {
  const { element, frame } = node;
  const fontSize = mobileType(element.style.fontSize);
  if (element.text) element.style.mobileFontSize = fontSize === element.style.fontSize ? null : fontSize;

  let height = frame.height;
  if (element.shape === 'image') height = Math.round(frame.height * (width / Math.max(frame.width, 1)));
  if (element.shape === 'text') height = textHeight(element, fontSize, width);
  if (element.shape === 'rect' && element.text) height = Math.max(Math.min(height, 320), textHeight(element, fontSize, width - RECT_TEXT_PADDING) + RECT_TEXT_PADDING);
  if (element.component === 'button' || element.component === 'input') height = Math.max(MIN_TAP_HEIGHT, height);

  if (node.children.length > 0) {
    const top = Math.min(...node.children.map((child) => child.frame.y)) - frame.y;
    const bottom = frame.y + frame.height - Math.max(...node.children.map((child) => child.frame.y + child.frame.height));
    const inner = width - GUTTER * 2;
    const contentHeight = stack(toBlocks(node.children), x + GUTTER, y + Math.min(top, MAX_GAP), inner, direction);
    height = Math.min(top, MAX_GAP) + contentHeight + Math.min(bottom, MAX_GAP);
  }
  element.frames.mobile = { x, y, width, height };
  return height;
}

function placeBlock(block: Block, x: number, y: number, width: number, direction: Project['siteDirection']): number {
  const [node, ...others] = block.nodes;
  const isFullWidth = x === 0;
  const available = isFullWidth ? width - GUTTER * 2 : width;
  const start = isFullWidth ? GUTTER : x;
  const alignTo = (blockWidth: number) => Math.round(direction === 'rtl' ? start + available - blockWidth : start);
  if (node && others.length === 0) {
    if (isFullWidth && isBand(node)) return place(node, 0, y, width, direction);
    const fills = node.frame.width > available || FULL_WIDTH_COMPONENTS.has(node.element.component);
    const nodeWidth = fills ? available : node.frame.width;
    return place(node, alignTo(nodeWidth), y, nodeWidth, direction);
  }
  const scale = Math.min(1, available / block.frame.width);
  scaleInto(block.nodes, block.frame, start + (available - block.frame.width * scale) / 2, y, scale);
  return Math.round(block.frame.height * scale);
}

function stack(blocks: Block[], x: number, y: number, width: number, direction: Project['siteDirection']): number {
  let cursor = y;
  let previousBottom: number | null = null;
  for (const row of joinCaptions(toRows(blocks), direction)) {
    const extent = boundsOf(row.map((block) => block.frame));
    if (previousBottom !== null) cursor += Math.min(MAX_GAP, Math.max(0, extent.y - previousBottom));
    previousBottom = bottom(extent);

    const columns = toColumns(row, direction);
    const natural = columns.reduce((total, [block]) => total + (block?.frame.width ?? 0), 0) + STACK_GAP * (columns.length - 1);
    if (columns.length > 1 && columns.every((column) => column.length === 1) && natural <= width) {
      // A short row, such as a logo and links, still fits side by side.
      const gap = (width - natural) / (columns.length - 1) + STACK_GAP;
      let offset = 0;
      let height = 0;
      for (const block of columns.flat()) {
        const left = Math.round(direction === 'rtl' ? x + width - offset - block.frame.width : x + offset);
        const [node] = block.nodes;
        if (node && block.nodes.length === 1) height = Math.max(height, place(node, left, cursor, block.frame.width, direction));
        else {
          scaleInto(block.nodes, block.frame, left, cursor, 1);
          height = Math.max(height, block.frame.height);
        }
        offset += block.frame.width + gap;
      }
      cursor += height;
      continue;
    }
    // A lone column cannot be split any further, so its blocks simply follow each other.
    const groups = columns.length > 1 ? columns : row.map((block) => [block]);
    for (const [index, group] of groups.entries()) {
      if (index > 0) cursor += groups.some((other) => other.length > 1) ? COLUMN_GAP : STACK_GAP;
      const [block, ...others] = group;
      if (block) cursor += others.length > 0 ? stack(group, x, cursor, width, direction) : placeBlock(block, x, cursor, width, direction);
    }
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
  const height = stack(toBlocks(tree), 0, top, PHONE_WIDTH, direction);
  page.canvasHeight.mobile = Math.max(PHONE_SCREEN_HEIGHT, Math.round(top + height + GUTTER));
}
