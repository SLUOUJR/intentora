import type { DesignTokens, Project } from '../model/schema';
import { contrastRatio } from '../quality/check';

export type Palette = DesignTokens['colors'];
export type PaletteMode = 'dark' | 'light';

export const HARMONIES = ['complement', 'analogous', 'triad', 'mono'] as const;
export type Harmony = (typeof HARMONIES)[number];

interface Oklch {
  l: number;
  c: number;
  h: number;
}

const HARMONY_ANGLE: Record<Harmony, number> = { complement: 180, analogous: 35, triad: 120, mono: 0 };
const TEXT_CONTRAST = 4.5;
const LIGHTNESS_STEP = 0.01;
const HUE_BUCKETS = 24;
const MIN_CHROMA = 0.03;

const toLinear = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
const toGamma = (value: number) => (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055);

function rgbToOklch(red: number, green: number, blue: number): Oklch {
  const [r, g, b] = [toLinear(red / 255), toLinear(green / 255), toLinear(blue / 255)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(a, bb), h: ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360 };
}

export function hexToOklch(hex: string): Oklch {
  const value = Number.parseInt(hex.slice(1), 16);
  return rgbToOklch((value >> 16) & 255, (value >> 8) & 255, value & 255);
}

function toRgb({ l, c, h }: Oklch): [number, number, number] {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const long = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
  ];
}

// Colors outside sRGB lose chroma, not hue, so a brand color stays recognisable.
export function oklchToHex(color: Oklch): string {
  let chroma = color.c;
  let rgb = toRgb(color);
  while (chroma > 0 && rgb.some((value) => value < -0.0005 || value > 1.0005)) {
    chroma = Math.max(0, chroma - 0.004);
    rgb = toRgb({ ...color, c: chroma });
  }
  return `#${rgb
    .map((value) => Math.round(toGamma(Math.min(1, Math.max(0, value))) * 255).toString(16).padStart(2, '0'))
    .join('')}`;
}

function readable(color: Oklch, backgrounds: string[], mode: PaletteMode): string {
  const step = mode === 'dark' ? LIGHTNESS_STEP : -LIGHTNESS_STEP;
  let lightness = color.l;
  let hex = oklchToHex(color);
  while (backgrounds.some((background) => contrastRatio(hex, background) < TEXT_CONTRAST) && lightness > 0 && lightness < 1) {
    lightness = Math.min(1, Math.max(0, lightness + step));
    hex = oklchToHex({ ...color, l: lightness });
  }
  return hex;
}

// Buttons put background-colored text on primary and accent, so both are held to
// the same contrast as body text.
export function createPalette(seed: string, mode: PaletteMode, harmony: Harmony): Palette {
  const base = hexToOklch(seed);
  const neutral = Math.min(base.c, 0.02);
  const tone = (l: number, c = neutral) => oklchToHex({ l, c, h: base.h });
  const dark = mode === 'dark';
  const background = tone(dark ? 0.15 : 0.985, dark ? neutral : neutral / 3);
  const surface = tone(dark ? 0.21 : 0.955, dark ? neutral : neutral / 2);
  const both = [background, surface];
  return {
    primary: readable(base, both, mode),
    secondary: tone(dark ? 0.37 : 0.86, Math.min(base.c, 0.04)),
    accent: readable({ l: dark ? 0.76 : 0.55, c: Math.max(base.c * 0.9, harmony === 'mono' ? 0 : 0.1), h: (base.h + HARMONY_ANGLE[harmony]) % 360 }, both, mode),
    background,
    surface,
    text: tone(dark ? 0.97 : 0.2),
    muted: readable({ l: dark ? 0.7 : 0.5, c: neutral, h: base.h }, both, mode),
  };
}

// Picks the strongest hue in an image; null when the image is close to grayscale.
export function dominantColor(rgba: Uint8ClampedArray): string | null {
  const buckets = Array.from({ length: HUE_BUCKETS }, () => ({ weight: 0, r: 0, g: 0, b: 0 }));
  for (let index = 0; index + 3 < rgba.length; index += 4) {
    const [r = 0, g = 0, b = 0, alpha = 0] = rgba.subarray(index, index + 4);
    if (alpha < 128) continue;
    const color = rgbToOklch(r, g, b);
    if (color.c < MIN_CHROMA || color.l < 0.2 || color.l > 0.95) continue;
    const bucket = buckets[Math.floor((color.h / 360) * HUE_BUCKETS) % HUE_BUCKETS];
    if (!bucket) continue;
    bucket.weight += color.c;
    bucket.r += r * color.c;
    bucket.g += g * color.c;
    bucket.b += b * color.c;
  }
  const best = buckets.reduce((top, bucket) => (bucket.weight > top.weight ? bucket : top));
  if (best.weight === 0) return null;
  return `#${[best.r, best.g, best.b].map((sum) => Math.round(sum / best.weight).toString(16).padStart(2, '0')).join('')}`;
}

const FILL_ORDER: (keyof Palette)[] = ['primary', 'accent', 'surface', 'secondary', 'background', 'muted', 'text'];
const TEXT_ORDER: (keyof Palette)[] = ['text', 'muted', 'background', 'primary', 'accent', 'surface', 'secondary'];

// Elements store plain hex values, so a palette change has to carry every element
// that was using a token along with it. Custom colors stay as the designer set them.
export function applyPalette(draft: Project, palette: Palette): void {
  const previous = { ...draft.tokens.colors };
  const remap = (hex: string, order: (keyof Palette)[]) => {
    const token = order.find((name) => previous[name].toLowerCase() === hex.toLowerCase());
    return token ? palette[token] : hex;
  };
  draft.tokens.colors = { ...palette };
  for (const page of draft.pages) {
    for (const { style } of page.elements) {
      if (style.fill) style.fill = remap(style.fill, FILL_ORDER);
      if (style.stroke) style.stroke = remap(style.stroke, FILL_ORDER);
      style.textColor = remap(style.textColor, TEXT_ORDER);
    }
  }
}
