import { z } from 'zod';
import { SITE_DIRECTIONS } from '../model/schema.js';
import { PROMPT_TARGETS } from '../prompt/targets.js';

export const THEMES = ['spectrum', 'aurora', 'ember', 'graphite'] as const;
export const UI_SCALES = ['compact', 'normal', 'large'] as const;
export const MOTION_LEVELS = ['system', 'full', 'reduced'] as const;
export const START_VIEWPORTS = ['auto', 'desktop', 'mobile'] as const;
export const GRID_STYLES = ['dots', 'lines', 'none'] as const;

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);

function section<Shape extends z.ZodRawShape>(shape: Shape) {
  const schema = z.object(shape);
  return schema.catch(() => schema.parse({}));
}

// Every field falls back on its own, so one unreadable value from an older or
// newer version never discards the rest of the user's settings.
export const settingsSchema = z.object({
  appearance: section({
    accent: hexColor.nullable().catch(null),
    scale: z.enum(UI_SCALES).catch('normal'),
    motion: z.enum(MOTION_LEVELS).catch('system'),
    theme: z.enum(THEMES).catch('spectrum'),
    // Below 30% the panels stop being readable over a bright site.
    glassOpacity: z.number().int().min(30).max(100).catch(58),
    glassBlur: z.number().int().min(0).max(40).catch(22),
    hologram: z.number().int().min(0).max(100).catch(100),
  }),
  canvas: section({
    grid: z.enum(GRID_STYLES).catch('dots'),
    snap: z.boolean().catch(false),
    guides: z.boolean().catch(true),
    gridSize: z.number().int().min(2).max(64).catch(8),
    nudge: z.number().int().min(1).max(100).catch(1),
    nudgeLarge: z.number().int().min(1).max(500).catch(10),
    startViewport: z.enum(START_VIEWPORTS).catch('auto'),
  }),
  prompt: section({
    target: z.enum(PROMPT_TARGETS).catch('claudeCode'),
    scope: z.enum(['all', 'page']).catch('all'),
    houseRules: z.string().max(4000).catch(''),
    flow: z.boolean().catch(true),
    accessibility: z.boolean().catch(true),
    checklist: z.boolean().catch(true),
    saveVersionOnCopy: z.boolean().catch(true),
  }),
  newProject: section({
    siteLanguage: z.string().min(2).max(35).catch('en'),
    siteDirection: z.enum(SITE_DIRECTIONS).catch('ltr'),
    headingFont: z.string().min(1).max(200).catch('Inter'),
    bodyFont: z.string().min(1).max(200).catch('Inter'),
    radius: z.number().int().min(0).max(64).catch(12),
    seedColor: hexColor.nullable().catch(null),
    colorMode: z.enum(['dark', 'light']).catch('dark'),
  }),
  shortcuts: z.record(z.string().max(40), z.string().max(40)).catch({}),
});

export type Settings = z.infer<typeof settingsSchema>;

export function defaultSettings(): Settings {
  return settingsSchema.parse({});
}

export function parseSettings(input: unknown): Settings {
  const parsed = settingsSchema.safeParse(input);
  return parsed.success ? parsed.data : defaultSettings();
}
