import { z } from 'zod';

// The zod schemas are the single source of truth: types are inferred from them and
// imported project files are validated against them before they reach the store.

const id = z.string().min(1).max(64);
const shortText = z.string().max(200);
const longText = z.string().max(4000);
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const ms = z.number().int().min(0).max(60_000);

export const VIEWPORTS = ['desktop', 'mobile'] as const;
export const viewportSchema = z.enum(VIEWPORTS);

export const VIEWPORT_WIDTH: Record<Viewport, number> = { desktop: 1440, mobile: 390 };
// What fits on the screen before scrolling.
export const SCREEN_HEIGHT: Record<Viewport, number> = { desktop: 900, mobile: 844 };

export const MOBILE_LAYOUTS = ['auto', 'custom'] as const;

export const SHAPE_KINDS = ['rect', 'text', 'image', 'line'] as const;

export const COMPONENT_TYPES = [
  'shape',
  'navbar',
  'hero',
  'section',
  'heading',
  'paragraph',
  'button',
  'input',
  'card',
  'list',
  'image',
  'icon',
  'modal',
  'footer',
  'divider',
] as const;

export const APPEAR_TRIGGERS = ['immediate', 'scrollIntoView', 'afterDelay', 'onEvent'] as const;
export const ANIMATIONS = ['none', 'fade', 'slideUp', 'slideDown', 'slideFromStart', 'slideFromEnd', 'scale', 'bounce'] as const;
export const EASINGS = ['ease', 'easeIn', 'easeOut', 'easeInOut', 'linear', 'spring'] as const;
export const HOVER_EFFECTS = ['none', 'lift', 'glow', 'darken', 'lighten', 'underline', 'scale', 'showTooltip'] as const;
export const CLICK_ACTIONS = ['none', 'navigate', 'openModal', 'toggle', 'submit', 'scrollTo', 'externalLink'] as const;
export const SHADOWS = ['none', 'soft', 'strong', 'glow'] as const;
export const TEXT_ALIGNS = ['auto', 'start', 'center', 'end'] as const;
export const FONT_WEIGHTS = [400, 500, 600, 700, 800] as const;
export const DEFAULT_LINE_HEIGHT = 1.25;
// From this size up, text uses the heading font.
export const HEADING_SIZE = 28;
export const CLICK_EFFECTS = ['none', 'ripple', 'press', 'pulse'] as const;

export const frameSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number().min(0).max(20_000),
  height: z.number().min(0).max(20_000),
});

export const behaviorSchema = z.object({
  appear: z.object({
    trigger: z.enum(APPEAR_TRIGGERS),
    delayMs: ms,
    event: shortText,
  }),
  animation: z.object({
    type: z.enum(ANIMATIONS),
    durationMs: ms,
    easing: z.enum(EASINGS),
  }),
  hover: z.object({
    effect: z.enum(HOVER_EFFECTS),
    note: shortText,
  }),
  click: z.object({
    action: z.enum(CLICK_ACTIONS),
    targetPageId: id.nullable(),
    target: shortText,
    effect: z.enum(CLICK_EFFECTS),
  }),
  states: z.object({
    empty: shortText,
    loading: shortText,
    error: shortText,
  }),
  notes: longText,
});

export const elementStyleSchema = z.object({
  fill: hexColor.nullable(),
  stroke: hexColor.nullable(),
  textColor: hexColor,
  fontSize: z.number().int().min(6).max(400),
  // Phones usually need smaller type; null means the same size as on desktop.
  // Defaulted so files saved before this field existed still load.
  mobileFontSize: z.number().int().min(6).max(400).nullable().default(null),
  radius: z.number().int().min(0).max(1000),
  // The fields below arrived later, so each defaults to how older files looked.
  // Runs from `fill` to `to` at a CSS angle; it has no effect without a fill.
  gradient: z.object({ to: hexColor, angle: z.number().int().min(0).max(360) }).nullable().default(null),
  // Applies to the shape or picture, and to the letters of a text element. Text
  // written inside a shape stays solid so it remains readable.
  opacity: z.number().int().min(0).max(100).default(100),
  shadow: z.enum(SHADOWS).default('none'),
  // null follows the size: headings are semibold and body text is regular.
  fontWeight: z.union(FONT_WEIGHTS.map((weight) => z.literal(weight))).nullable().default(null),
  textAlign: z.enum(TEXT_ALIGNS).default('auto'),
  lineHeight: z.number().min(0.8).max(3).default(DEFAULT_LINE_HEIGHT),
});

export const elementSchema = z.object({
  id,
  name: shortText,
  shape: z.enum(SHAPE_KINDS),
  component: z.enum(COMPONENT_TYPES),
  text: longText,
  // An absent viewport frame means the element is hidden on that viewport.
  frames: z.object({
    desktop: frameSchema.nullable(),
    mobile: frameSchema.nullable(),
  }),
  style: elementStyleSchema,
  // Uploaded images are kept inline so projects stay a single portable file.
  imageData: z
    .string()
    .max(3_000_000)
    .regex(/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/)
    .nullable(),
  groupId: id.nullable(),
  behavior: behaviorSchema,
});

export const designTokensSchema = z.object({
  colors: z.object({
    primary: hexColor,
    secondary: hexColor,
    accent: hexColor,
    background: hexColor,
    surface: hexColor,
    text: hexColor,
    muted: hexColor,
  }),
  fonts: z.object({
    heading: shortText,
    body: shortText,
  }),
  radius: z.number().int().min(0).max(64),
});

// Drawn over the page to explain it to whoever builds the site; never part of the site.
const inkBase = { id, color: hexColor };
export const inkStrokeSchema = z.object({
  ...inkBase,
  kind: z.literal('stroke'),
  width: z.number().min(0.5).max(200),
  // x and y in turn, in page pixels.
  points: z
    .array(z.number().min(-20_000).max(20_000))
    .min(2)
    .max(8000)
    .refine((points) => points.length % 2 === 0),
});
export const inkNoteSchema = z.object({ ...inkBase, kind: z.literal('note'), x: z.number(), y: z.number(), size: z.number().min(6).max(200), text: z.string().min(1).max(500) });
export const inkSchema = z.discriminatedUnion('kind', [inkStrokeSchema, inkNoteSchema]);
export const MAX_INK_PER_SKETCH = 3000;
const inkListSchema = z.array(inkSchema).max(MAX_INK_PER_SKETCH);

export const pageSchema = z.object({
  id,
  name: shortText.min(1),
  path: z.string().max(200).regex(/^\/[A-Za-z0-9\-_/]*$/),
  purpose: longText,
  canvasHeight: z.object({
    desktop: z.number().int().min(200).max(20_000),
    mobile: z.number().int().min(200).max(20_000),
  }),
  // 'auto' rebuilds the mobile frames from desktop on every edit; the first edit
  // on the mobile canvas turns it into 'custom'. Older files were laid out by hand.
  mobileLayout: z.enum(MOBILE_LAYOUTS).default('custom'),
  // What search engines and shared links show. Empty falls back to the page name and site description.
  seo: z.object({ title: shortText, description: z.string().max(320) }).default({ title: '', description: '' }),
  sketch: z.object({ desktop: inkListSchema, mobile: inkListSchema }).default({ desktop: [], mobile: [] }),
  elements: z.array(elementSchema).max(2000),
});

export const SITE_DIRECTIONS = ['ltr', 'rtl'] as const;

export const projectSchema = z.object({
  schemaVersion: z.literal(1),
  id,
  name: shortText.min(1),
  description: longText,
  siteLanguage: z.string().min(2).max(35),
  siteDirection: z.enum(SITE_DIRECTIONS),
  tokens: designTokensSchema,
  pages: z.array(pageSchema).min(1).max(100),
  updatedAt: z.string().max(40),
});

export type Viewport = z.infer<typeof viewportSchema>;

export function fontSizeFor(style: { fontSize: number; mobileFontSize: number | null }, viewport: Viewport): number {
  return viewport === 'mobile' && style.mobileFontSize !== null ? style.mobileFontSize : style.fontSize;
}
export type Frame = z.infer<typeof frameSchema>;
export type Behavior = z.infer<typeof behaviorSchema>;
export type ElementStyle = z.infer<typeof elementStyleSchema>;
export type CanvasElement = z.infer<typeof elementSchema>;
export type ShapeKind = (typeof SHAPE_KINDS)[number];
export type ComponentType = (typeof COMPONENT_TYPES)[number];
export type DesignTokens = z.infer<typeof designTokensSchema>;
export type InkStroke = z.infer<typeof inkStrokeSchema>;
export type InkNote = z.infer<typeof inkNoteSchema>;
export type Ink = z.infer<typeof inkSchema>;
export type Page = z.infer<typeof pageSchema>;
export type Project = z.infer<typeof projectSchema>;
export type AppearTrigger = (typeof APPEAR_TRIGGERS)[number];
export type Animation = (typeof ANIMATIONS)[number];
export type HoverEffect = (typeof HOVER_EFFECTS)[number];
export type ClickAction = (typeof CLICK_ACTIONS)[number];
export type Shadow = (typeof SHADOWS)[number];
export type TextAlign = (typeof TEXT_ALIGNS)[number];
export type FontWeight = (typeof FONT_WEIGHTS)[number];
export type ClickEffect = (typeof CLICK_EFFECTS)[number];
