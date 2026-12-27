import { z } from 'zod';
import { ANIMATIONS, APPEAR_TRIGGERS, CLICK_ACTIONS, CLICK_EFFECTS, EASINGS, HOVER_EFFECTS } from '../../model/schema';
import { MOODS } from './themes';

// The complete list of things the assistant can do. The built-in skills and any
// connected model both produce these, and nothing else reaches the project.

export const SECTION_KINDS = ['navbar', 'hero', 'features', 'steps', 'products', 'pricing', 'gallery', 'testimonials', 'team', 'faq', 'contact', 'cta', 'footer'] as const;
export type SectionKind = (typeof SECTION_KINDS)[number];

const short = z.string().max(200);
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const sectionSchema = z.object({
  kind: z.enum(SECTION_KINDS),
  title: short.optional(),
  text: z.string().max(600).optional(),
  button: z.string().max(60).optional(),
  items: z.array(z.object({ title: short, text: z.string().max(400).optional(), price: z.string().max(40).optional() })).max(12).optional(),
});
export type SectionContent = z.infer<typeof sectionSchema>;

const pageContentSchema = z.object({ name: short.min(1), purpose: z.string().max(400).optional(), sections: z.array(sectionSchema).max(12) });
export type PageContent = z.infer<typeof pageContentSchema>;

// "selected", "buttons", "headings", "cards", "images" or an element name.
const target = short.min(1);

export const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('buildSite'), name: short.min(1), description: z.string().max(600).optional(), language: z.enum(['ar', 'en']).optional(), mood: z.enum(MOODS).optional(), pages: z.array(pageContentSchema).min(1).max(8) }),
  z.object({ type: z.literal('addPage'), name: short.min(1), purpose: z.string().max(400).optional(), sections: z.array(sectionSchema).max(12).optional() }),
  z.object({ type: z.literal('removePage'), page: short.min(1) }),
  z.object({ type: z.literal('addSection'), page: short.optional(), section: sectionSchema }),
  z.object({ type: z.literal('moveSection'), section: target, direction: z.enum(['up', 'down']) }),
  z.object({ type: z.literal('removeElement'), target }),
  z.object({ type: z.literal('editElement'), target, text: z.string().max(4000).optional(), name: short.optional(), fill: hex.optional(), textColor: hex.optional(), scaleText: z.number().min(0.5).max(2).optional() }),
  z.object({
    type: z.literal('setBehavior'),
    page: short.optional(),
    target,
    appear: z.enum(APPEAR_TRIGGERS).optional(),
    delayMs: z.number().int().min(0).max(60_000).optional(),
    animation: z.enum(ANIMATIONS).optional(),
    durationMs: z.number().int().min(0).max(10_000).optional(),
    easing: z.enum(EASINGS).optional(),
    hover: z.enum(HOVER_EFFECTS).optional(),
    click: z.enum(CLICK_ACTIONS).optional(),
    clickTarget: short.optional(),
    clickEffect: z.enum(CLICK_EFFECTS).optional(),
  }),
  z.object({
    type: z.literal('setTheme'),
    mood: z.enum(MOODS).optional(),
    primary: hex.optional(),
    accent: hex.optional(),
    background: hex.optional(),
    text: hex.optional(),
    radius: z.number().int().min(0).max(64).optional(),
    font: z.string().max(60).optional(),
  }),
  z.object({ type: z.literal('setSite'), name: short.optional(), description: z.string().max(600).optional(), language: z.enum(['ar', 'en']).optional() }),
  z.object({ type: z.literal('animatePage'), style: z.enum(['none', 'subtle', 'lively']), wholeSite: z.boolean().optional() }),
  z.object({ type: z.literal('arrangeMobile'), wholeSite: z.boolean().optional() }),
  z.object({ type: z.literal('fixIssues') }),
  z.object({ type: z.literal('open'), what: z.enum(['run', 'prompt', 'check', 'model', 'export']) }),
]);
export type AssistantAction = z.infer<typeof actionSchema>;

export const MAX_ACTIONS = 12;
export const modelReplySchema = z.object({ reply: z.string().max(2000), actions: z.array(actionSchema).max(MAX_ACTIONS) });
export type ModelReply = z.infer<typeof modelReplySchema>;
