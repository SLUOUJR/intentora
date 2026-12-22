import type { DesignTokens, Project } from '../../model/schema';
import { contrastRatio } from '../../quality/check';

export const MOODS = ['midnight', 'luxury', 'calm', 'nature', 'energetic', 'minimal', 'holographic', 'warm'] as const;
export type Mood = (typeof MOODS)[number];

type Colors = DesignTokens['colors'];

interface MoodTheme {
  colors: Colors;
  radius: number;
  fonts: { en: DesignTokens['fonts']; ar: DesignTokens['fonts'] };
}

const SANS = { en: { heading: 'Inter', body: 'Inter' }, ar: { heading: 'IBM Plex Sans Arabic', body: 'IBM Plex Sans Arabic' } };
const ROUND = { en: { heading: 'Sora', body: 'Inter' }, ar: { heading: 'Tajawal', body: 'Tajawal' } };
const EDITORIAL = { en: { heading: 'Playfair Display', body: 'Inter' }, ar: { heading: 'El Messiri', body: 'IBM Plex Sans Arabic' } };

export const MOOD_THEMES: Record<Mood, MoodTheme> = {
  midnight: { colors: { primary: '#7c9cff', secondary: '#33405f', accent: '#5eead4', background: '#0a0e1a', surface: '#141b2d', text: '#f1f5ff', muted: '#a3b0cc' }, radius: 14, fonts: SANS },
  luxury: { colors: { primary: '#d4af6a', secondary: '#4a3f2a', accent: '#f0d9a8', background: '#0e0c09', surface: '#1a1712', text: '#f8f3e9', muted: '#b9ad97' }, radius: 4, fonts: EDITORIAL },
  calm: { colors: { primary: '#2f6f73', secondary: '#c4d8d6', accent: '#b4552d', background: '#f4f8f7', surface: '#e6efed', text: '#17302f', muted: '#4d6664' }, radius: 18, fonts: SANS },
  nature: { colors: { primary: '#3d6b35', secondary: '#c9d6bd', accent: '#a34e1c', background: '#f8f7ef', surface: '#ebeedd', text: '#1f2b1a', muted: '#55624c' }, radius: 16, fonts: EDITORIAL },
  energetic: { colors: { primary: '#ff6b35', secondary: '#5a2b3f', accent: '#ffd23f', background: '#1a0f1f', surface: '#2a1a31', text: '#fff6f0', muted: '#cdb4c4' }, radius: 20, fonts: ROUND },
  minimal: { colors: { primary: '#18181b', secondary: '#d4d4d8', accent: '#1d4ed8', background: '#ffffff', surface: '#f4f4f5', text: '#18181b', muted: '#5b5b64' }, radius: 8, fonts: SANS },
  holographic: { colors: { primary: '#b79cff', secondary: '#3b3566', accent: '#6ff0ff', background: '#0b0a1a', surface: '#17152d', text: '#f5f2ff', muted: '#b3acd3' }, radius: 22, fonts: ROUND },
  warm: { colors: { primary: '#9a3f1d', secondary: '#e6cdb8', accent: '#7a5a00', background: '#fdf6ee', surface: '#f6e7d8', text: '#33190e', muted: '#75503d' }, radius: 14, fonts: EDITORIAL },
};

// Picks the candidate that reads best on the given background.
export function readableOn(background: string, candidates: string[]): string {
  return candidates.reduce((best, candidate) => (contrastRatio(candidate, background) > contrastRatio(best, background) ? candidate : best));
}

function mix(from: string, to: string, amount: number): string {
  const channelAt = (hex: string, shift: number) => (Number.parseInt(hex.slice(1), 16) >> shift) & 255;
  const blended = [16, 8, 0].map((shift) => Math.round(channelAt(from, shift) + (channelAt(to, shift) - channelAt(from, shift)) * amount));
  return `#${blended.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

// A new background makes the old text and surface colors wrong, so they are
// derived again unless the request also set them.
export function completeColors(current: Colors, changes: Partial<Colors>): Colors {
  const next = { ...current, ...changes };
  if (changes.background) {
    const ink = readableOn(changes.background, ['#ffffff', '#111114']);
    if (!changes.surface) next.surface = mix(changes.background, ink, 0.07);
    if (!changes.text) next.text = mix(changes.background, ink, 0.95);
    if (!changes.muted) next.muted = mix(changes.background, ink, 0.7);
    if (!changes.secondary) next.secondary = mix(changes.background, ink, 0.25);
  }
  return next;
}

// Elements store plain colors, so changing tokens has to repaint every element
// that used the old value.
export function applyColors(project: Project, colors: Colors): void {
  const previous = project.tokens.colors;
  const keys = Object.keys(previous) as (keyof Colors)[];
  const repaint = (hex: string, order: (keyof Colors)[]): string => {
    const key = order.find((candidate) => previous[candidate].toLowerCase() === hex.toLowerCase());
    return key ? colors[key] : hex;
  };
  const inkFirst: (keyof Colors)[] = ['text', 'muted', ...keys];
  const fillFirst: (keyof Colors)[] = ['surface', 'background', ...keys];
  for (const page of project.pages) {
    for (const { style } of page.elements) {
      if (style.fill) style.fill = repaint(style.fill, fillFirst);
      if (style.stroke) style.stroke = repaint(style.stroke, keys);
      style.textColor = repaint(style.textColor, inkFirst);
      const behind = style.fill;
      if (behind && contrastRatio(style.textColor, behind) < 4.5) style.textColor = readableOn(behind, [colors.text, colors.background, '#ffffff', '#111114']);
    }
  }
  project.tokens.colors = { ...colors };
}

const COLOR_WORDS: [RegExp, string][] = [
  [/navy|كحلي/, '#1e3a6e'],
  [/turquoise|teal|تركواز|فيروزي/, '#14b8a6'],
  [/sky|سماوي/, '#38bdf8'],
  [/blue|ازرق|زرقا/, '#3b82f6'],
  [/burgundy|maroon|عنابي|خمري/, '#7f1d3a'],
  [/red|احمر|حمرا/, '#e5484d'],
  [/olive|زيتي|زيتوني/, '#66752c'],
  [/green|اخضر|خضرا/, '#22a565'],
  [/gold|ذهبي/, '#d4af37'],
  [/yellow|اصفر|صفرا/, '#facc15'],
  [/orange|برتقالي/, '#f97316'],
  [/purple|violet|بنفسجي|موف/, '#8b5cf6'],
  [/pink|زهري|وردي/, '#ec4899'],
  [/brown|بني/, '#8a5a34'],
  [/beige|بيج/, '#f3e9dc'],
  [/silver|فضي/, '#c0c5ce'],
  [/gr[ae]y|رمادي/, '#71717a'],
  [/black|اسود|سودا/, '#0b0b0d'],
  [/white|ابيض|بيضا/, '#ffffff'],
];

export function parseColor(text: string): string | null {
  const hex = /#([0-9a-f]{6}|[0-9a-f]{3})\b/i.exec(text)?.[1];
  if (hex) return `#${hex.length === 3 ? hex.replace(/./g, '$&$&') : hex}`.toLowerCase();
  const plain = text.toLowerCase().replace(/[أإآ]/g, 'ا');
  for (const [pattern, color] of COLOR_WORDS) if (new RegExp(`(^|[^\\p{L}])(ال|بال|لل|ب|ل|و)?(${pattern.source})`, 'u').test(plain)) return color;
  return null;
}
