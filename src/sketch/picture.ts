import { fontWeightOf } from '../model/appearance';
import { fontSizeFor, VIEWPORT_WIDTH, VIEWPORTS, type CanvasElement, type Frame, type Ink, type Page, type Project, type Viewport } from '../model/schema';
import { fileSlug } from '../persistence/projectFile';
import { boxOf, noteBox, toPoints, wrapNote } from './geometry';

// Models scale larger pictures down to about this size anyway.
const MAX_SIDE = 1568;
const CONTEXT = 0.12;
const FONT = "'Segoe UI', 'Noto Sans Arabic', Tahoma, sans-serif";

function escapeXml(text: string): string {
  // Control characters are not allowed in XML at all, even escaped.
  return text.replace(/\p{Cc}/gu, ' ').replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

export function readableInk(hex: string): string {
  const value = Number.parseInt(hex.slice(1), 16);
  const brightness = 0.299 * ((value >> 16) & 255) + 0.587 * ((value >> 8) & 255) + 0.114 * (value & 255);
  return brightness > 150 ? '#111318' : '#ffffff';
}

function elementSvg(element: CanvasElement, frame: Frame, viewport: Viewport): string {
  const { style, shape } = element;
  const box = `x="${frame.x}" y="${frame.y}" width="${frame.width}" height="${Math.max(frame.height, 1)}"`;
  const radius = Math.min(style.radius, frame.width / 2, frame.height / 2);
  const fill = shape === 'line' ? (style.stroke ?? '#888888') : shape === 'image' ? '#8888884d' : (style.fill ?? 'none');
  const parts = shape === 'text' ? [] : [`<rect ${box} rx="${radius}" fill="${fill}" stroke="${style.stroke ?? '#88888866'}"/>`];
  const words = (element.text || (shape === 'image' ? element.name : '')).replace(/\s+/g, ' ').trim();
  if (words && shape !== 'line') {
    const size = Math.min(fontSizeFor(style, viewport), Math.max(frame.height * 0.8, 8));
    const shown = words.slice(0, Math.max(3, Math.floor(frame.width / (size * 0.5))));
    parts.push(
      `<text x="${frame.x + frame.width / 2}" y="${frame.y + frame.height / 2}" font-size="${size}" font-weight="${fontWeightOf(style)}" fill="${style.textColor}" text-anchor="middle" dominant-baseline="central">${escapeXml(shown)}${shown.length < words.length ? '…' : ''}</text>`,
    );
  }
  return parts.join('');
}

function inkSvg(ink: Ink): string {
  if (ink.kind === 'stroke') {
    const points = toPoints(ink.points);
    const [first] = points;
    if (points.length === 1 && first) return `<circle cx="${first.x}" cy="${first.y}" r="${ink.width / 2}" fill="${ink.color}"/>`;
    return `<polyline points="${ink.points.join(' ')}" fill="none" stroke="${ink.color}" stroke-width="${ink.width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  const box = noteBox(ink);
  const lines = wrapNote(ink.text);
  const spans = lines.map((line, index) => `<text x="${ink.x}" y="${box.y + (box.height * (index + 1)) / (lines.length + 1)}" font-size="${ink.size}" fill="${readableInk(ink.color)}" text-anchor="middle" dominant-baseline="central">${escapeXml(line)}</text>`);
  return `<rect x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" rx="${ink.size * 0.4}" fill="${ink.color}"/>${spans.join('')}`;
}

// The full page width, cut to the rows that were drawn on so the ink stays legible.
export function sketchArea(page: Page, viewport: Viewport): Frame {
  const boxes = page.sketch[viewport].map((ink) => (ink.kind === 'note' ? noteBox(ink) : boxOf(toPoints(ink.points))));
  const width = VIEWPORT_WIDTH[viewport];
  const top = Math.max(0, Math.min(...boxes.map((box) => box.y)) - width * CONTEXT);
  const bottom = Math.min(page.canvasHeight[viewport], Math.max(...boxes.map((box) => box.y + box.height)) + width * CONTEXT);
  return { x: 0, y: top, width, height: Math.max(bottom - top, width / 4) };
}

export function sketchSvg(project: Project, page: Page, viewport: Viewport): string {
  const area = sketchArea(page, viewport);
  const scale = Math.min(2, MAX_SIDE / Math.max(area.width, area.height));
  const elements = page.elements.map((element) => (element.frames[viewport] ? elementSvg(element, element.frames[viewport], viewport) : ''));
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(area.width * scale)}" height="${Math.round(area.height * scale)}" viewBox="${area.x} ${area.y} ${area.width} ${area.height}" font-family="${FONT}">`,
    `<rect x="${area.x}" y="${area.y}" width="${area.width}" height="${area.height}" fill="${project.tokens.colors.background}"/>`,
    ...elements,
    ...page.sketch[viewport].map(inkSvg),
    '</svg>',
  ].join('');
}

export interface SketchPicture {
  page: Page;
  viewport: Viewport;
  fileName: string;
}

export function sketchPictures(project: Project, pageIds: readonly string[]): SketchPicture[] {
  return project.pages.flatMap((page, index) =>
    pageIds.includes(page.id) ? VIEWPORTS.filter((viewport) => page.sketch[viewport].length > 0).map((viewport) => ({ page, viewport, fileName: `drawing-${index + 1}-${fileSlug(page.name)}-${viewport}.png` })) : [],
  );
}

export async function renderSketch(project: Project, { page, viewport }: SketchPicture): Promise<Blob> {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sketchSvg(project, page, viewport))}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  canvas.getContext('2d')?.drawImage(image, 0, 0);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not draw the picture'))), 'image/png');
  });
}

// The base64 body of a PNG, as model APIs expect it.
async function encodeSketch(project: Project, picture: SketchPicture): Promise<string> {
  const bytes = new Uint8Array(await (await renderSketch(project, picture)).arrayBuffer());
  let binary = '';
  for (let start = 0; start < bytes.length; start += 0x8000) binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  return btoa(binary);
}

// Enough for a whole small site without making the request too large.
const MAX_PICTURES = 4;

export async function encodeSketches(project: Project, pageIds: readonly string[] = project.pages.map((page) => page.id)): Promise<string[]> {
  return Promise.all(sketchPictures(project, pageIds).slice(0, MAX_PICTURES).map((picture) => encodeSketch(project, picture)));
}
