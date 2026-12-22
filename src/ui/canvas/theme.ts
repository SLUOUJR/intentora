import type { Viewport } from '../../model/schema';

// Konva draws outside the DOM, so it cannot read the CSS variables in index.css.
export const HOLO_STOPS = [0, '#7df3dc', 0.3, '#86d3ff', 0.58, '#b9a8ff', 0.8, '#ffa6d8', 1, '#ffe2a0'];
export const GUIDE = '#86d3ff';
export const SHELL = '#1a234d';
export const SHELL_INSET = '#0f1738';
export const SHELL_TEXT = '#bcc6df';
export const PLACEHOLDER_STROKE = '#8390b3';
export const UI_FONT = "'Readex Pro Variable', 'Noto Sans Arabic', system-ui, sans-serif";

// Screen pixels around the site. Kept constant while zooming so the shell stays
// readable; callers reserve this much room.
export const SHELL_SIZE: Record<Viewport, { top: number; side: number; bottom: number; radius: number }> = {
  desktop: { top: 34, side: 1, bottom: 1, radius: 14 },
  mobile: { top: 26, side: 9, bottom: 20, radius: 34 },
};
