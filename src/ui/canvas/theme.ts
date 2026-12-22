import type { Viewport } from '../../model/schema';
import type { Settings } from '../../settings/schema';
import { useSettings } from '../../settings/store';

interface CanvasTheme {
  holo: string[];
  guide: string;
  shell: string;
  shellInset: string;
  shellText: string;
}

// Konva draws outside the DOM, so it cannot read the CSS variables in index.css
// and appearance.css. These mirror them.
const THEMES: Record<Settings['appearance']['theme'], CanvasTheme> = {
  spectrum: { holo: ['#7df3dc', '#86d3ff', '#b9a8ff', '#ffa6d8', '#ffe2a0'], guide: '#86d3ff', shell: '#1a234d', shellInset: '#0f1738', shellText: '#bcc6df' },
  aurora: { holo: ['#8ff7c4', '#6fe7dc', '#8cc8ff', '#b8f28e', '#e9f7a3'], guide: '#6fe7dc', shell: '#0f3c40', shellInset: '#08262a', shellText: '#bcdcd8' },
  ember: { holo: ['#ffd9a0', '#ffb38a', '#ff9fc0', '#ff8f9f', '#ffe08a'], guide: '#ffb38a', shell: '#45203a', shellInset: '#2a1122', shellText: '#e3c8d4' },
  graphite: { holo: ['#dfe7ee', '#c3d0dd', '#cfcbe0', '#e3d6de', '#efe9dc'], guide: '#c3d0dd', shell: '#272c36', shellInset: '#15181e', shellText: '#c8ced8' },
};

const HOLO_POSITIONS = [0, 0.3, 0.58, 0.8, 1];

export function useCanvasTheme() {
  const theme = useSettings((state) => state.settings.appearance.theme);
  const accent = useSettings((state) => state.settings.appearance.accent);
  const colors = THEMES[theme];
  return { ...colors, guide: accent ?? colors.guide, holoStops: colors.holo.flatMap((color, index) => [HOLO_POSITIONS[index] ?? 1, color]) };
}

export const PLACEHOLDER_STROKE = '#8390b3';
export const UI_FONT = "'Readex Pro Variable', 'Noto Sans Arabic', system-ui, sans-serif";

// Screen pixels around the site. Kept constant while zooming so the shell stays
// readable; callers reserve this much room.
export const SHELL_SIZE: Record<Viewport, { top: number; side: number; bottom: number; radius: number }> = {
  desktop: { top: 34, side: 1, bottom: 1, radius: 14 },
  mobile: { top: 26, side: 9, bottom: 20, radius: 34 },
};
