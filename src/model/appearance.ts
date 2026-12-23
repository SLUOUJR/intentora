import { HEADING_SIZE, type CanvasElement, type ElementStyle, type Project, type Shadow } from './schema';

// One reading of an element's style, shared by the canvas, the previews and the
// compiled site so all three look the same.

export function withOpacity(hex: string, percent: number): string {
  if (percent >= 100) return hex;
  return `${hex}${Math.round((percent / 100) * 255).toString(16).padStart(2, '0')}`;
}

export function fontWeightOf(style: ElementStyle): number {
  return style.fontWeight ?? (style.fontSize >= HEADING_SIZE ? 600 : 400);
}

// The first letter decides, as `dir="auto"` does in a browser, so an English
// sentence on an Arabic page keeps its full stop at the end.
export function textDirectionOf(text: string, site: Project['siteDirection']): 'ltr' | 'rtl' {
  const letter = /\p{L}/u.exec(text)?.[0];
  if (!letter) return site;
  return /[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(letter) ? 'rtl' : 'ltr';
}

// Physical, not logical: a Latin word on an Arabic page still starts on the right.
export function textAlignOf(element: CanvasElement, direction: Project['siteDirection']): 'left' | 'center' | 'right' {
  const { textAlign } = element.style;
  const align = textAlign === 'auto' ? (element.shape === 'text' ? 'start' : 'center') : textAlign;
  if (align === 'center') return 'center';
  return (align === 'start') === (direction === 'rtl') ? 'right' : 'left';
}

export interface ShadowSpec {
  y: number;
  blur: number;
  color: string;
}

const SHADOW: Record<Exclude<Shadow, 'none' | 'glow'>, ShadowSpec> = {
  soft: { y: 10, blur: 30, color: '#00000047' },
  strong: { y: 28, blur: 64, color: '#00000080' },
};

export function shadowOf(style: ElementStyle): ShadowSpec | null {
  if (style.shadow === 'none') return null;
  if (style.shadow === 'glow') return { y: 0, blur: 56, color: withOpacity(style.fill ?? style.stroke ?? style.textColor, 55) };
  return SHADOW[style.shadow];
}

// The end points of a CSS linear-gradient at this angle, for drawing it on a canvas.
export function gradientLine(angle: number, width: number, height: number) {
  const radians = (angle * Math.PI) / 180;
  const [dx, dy] = [Math.sin(radians), -Math.cos(radians)];
  const half = (Math.abs(width * dx) + Math.abs(height * dy)) / 2;
  const [cx, cy] = [width / 2, height / 2];
  return { start: { x: cx - dx * half, y: cy - dy * half }, end: { x: cx + dx * half, y: cy + dy * half } };
}
