import { applyComponent } from '../model/components';
import { createElement, createId } from '../model/factory';
import { VIEWPORTS, type Behavior, type CanvasElement, type ComponentType, type Frame, type Page, type Project, type ShapeKind, type Viewport } from '../model/schema';
import { blockCopy } from './blockCopy';
import type { Block } from './blockSchema';
import { mirrorFrame } from './mirror';

export const BUILT_IN_BLOCKS = ['navbar', 'hero', 'features', 'pricing', 'testimonials', 'faq', 'contact', 'gallery', 'callToAction', 'footer'] as const;
export type BuiltInBlock = (typeof BUILT_IN_BLOCKS)[number];

interface Part {
  slot: string;
  shape: ShapeKind;
  component: ComponentType;
  desktop: [x: number, y: number, width: number, height: number];
  mobile: [x: number, y: number, width: number, height: number] | null;
  size?: [desktop: number, mobile: number];
  behavior?: (behavior: Behavior) => void;
}

interface Recipe {
  height: Record<Viewport, number>;
  parts: Part[];
}

const reveal = (type: Behavior['animation']['type'], durationMs = 450) => (behavior: Behavior) => {
  behavior.appear.trigger = 'scrollIntoView';
  behavior.animation = { type, durationMs, easing: 'easeOut' };
};

const liftingCard = (behavior: Behavior) => {
  reveal('slideUp')(behavior);
  behavior.hover.effect = 'lift';
};

const title: Part = { slot: 'title', shape: 'text', component: 'heading', desktop: [120, 64, 1200, 56], mobile: [16, 40, 358, 44], size: [40, 28], behavior: reveal('fade') };

const columns = (component: ComponentType, shape: ShapeKind, height: number, mobileHeight: number, behavior: (behavior: Behavior) => void): Part[] =>
  ['one', 'two', 'three'].map((slot, index) => ({
    slot,
    shape,
    component,
    desktop: [120 + index * 408, 152, 384, height],
    mobile: [16, 108 + index * (mobileHeight + 16), 358, mobileHeight],
    behavior,
  }));

const field = (slot: string, y: number, mobileY: number, height: number, error: string): Part => ({
  slot,
  shape: 'rect',
  component: 'input',
  desktop: [120, y, 640, height],
  mobile: [16, mobileY, 358, height],
  behavior: (behavior) => {
    behavior.states.error = error;
    behavior.notes = 'Visible label above the field.';
  },
});

const RECIPES: Record<BuiltInBlock, Recipe> = {
  navbar: {
    height: { desktop: 72, mobile: 64 },
    parts: [
      {
        slot: 'bar', shape: 'rect', component: 'navbar', desktop: [0, 0, 1440, 72], mobile: [0, 0, 390, 64], size: [16, 14],
        behavior: (behavior) => {
          behavior.notes = 'Sticky at the top. Gains a backdrop blur and a hairline border after 80px of scroll. Collapses into a menu button on mobile.';
        },
      },
    ],
  },
  hero: {
    height: { desktop: 600, mobile: 620 },
    parts: [
      { slot: 'section', shape: 'rect', component: 'hero', desktop: [0, 0, 1440, 600], mobile: [0, 0, 390, 620] },
      {
        slot: 'title', shape: 'text', component: 'heading', desktop: [120, 140, 600, 150], mobile: [16, 48, 358, 130], size: [56, 34],
        behavior: (behavior) => {
          behavior.animation = { type: 'slideUp', durationMs: 500, easing: 'easeOut' };
        },
      },
      {
        slot: 'body', shape: 'text', component: 'paragraph', desktop: [120, 310, 560, 64], mobile: [16, 190, 358, 72], size: [20, 17],
        behavior: (behavior) => {
          behavior.appear = { trigger: 'afterDelay', delayMs: 150, event: '' };
          behavior.animation = { type: 'fade', durationMs: 500, easing: 'easeOut' };
        },
      },
      {
        slot: 'action', shape: 'rect', component: 'button', desktop: [120, 410, 200, 56], mobile: [16, 280, 358, 52],
        behavior: (behavior) => {
          behavior.hover.effect = 'lift';
          behavior.click = { ...behavior.click, action: 'scrollTo', target: 'the next section', effect: 'ripple' };
        },
      },
      {
        slot: 'media', shape: 'image', component: 'image', desktop: [780, 110, 540, 380], mobile: [16, 360, 358, 220],
        behavior: (behavior) => {
          behavior.appear = { trigger: 'afterDelay', delayMs: 250, event: '' };
          behavior.animation = { type: 'scale', durationMs: 600, easing: 'easeOut' };
        },
      },
    ],
  },
  features: { height: { desktop: 440, mobile: 632 }, parts: [title, ...columns('card', 'rect', 224, 148, liftingCard)] },
  pricing: {
    height: { desktop: 600, mobile: 780 },
    parts: [
      title,
      ...columns('card', 'rect', 384, 196, liftingCard),
      {
        slot: 'action', shape: 'rect', component: 'button', desktop: [560, 456, 320, 52], mobile: [32, 456, 326, 48],
        behavior: (behavior) => {
          behavior.hover.effect = 'glow';
          behavior.click = { ...behavior.click, action: 'openModal', target: 'Checkout for the Pro plan', effect: 'press' };
          behavior.states = { empty: '', loading: 'Spinner while checkout opens; the button is disabled.', error: 'Short message with a retry action.' };
        },
      },
    ],
  },
  testimonials: {
    height: { desktop: 440, mobile: 400 },
    parts: [
      title,
      {
        slot: 'list', shape: 'rect', component: 'list', desktop: [120, 152, 1200, 224], mobile: [16, 108, 358, 240],
        behavior: (behavior) => {
          reveal('fade', 500)(behavior);
          behavior.states = { empty: 'Hide the whole section when there are no testimonials.', loading: 'Skeleton cards.', error: 'Hide the section.' };
          behavior.notes = 'Three cards on desktop. On mobile a swipeable carousel with dots; it never advances on its own.';
        },
      },
    ],
  },
  faq: {
    height: { desktop: 480, mobile: 400 },
    parts: [
      title,
      ...['one', 'two', 'three'].map((slot, index): Part => ({
        slot, shape: 'rect', component: 'card', desktop: [120, 152 + index * 88, 1200, 72], mobile: [16, 108 + index * 84, 358, 68],
        behavior: (behavior) => {
          behavior.hover.effect = 'lighten';
          behavior.click = { ...behavior.click, action: 'toggle', target: 'the answer below the question' };
          behavior.notes = 'Accordion item with a chevron that rotates. Opening one item closes the others.';
        },
      })),
    ],
  },
  contact: {
    height: { desktop: 560, mobile: 520 },
    parts: [
      title,
      field('name', 152, 108, 52, 'Inline message: enter your name.'),
      field('email', 220, 176, 52, 'Inline message: enter a valid email address.'),
      field('message', 288, 244, 140, 'Inline message: write a short message.'),
      {
        slot: 'action', shape: 'rect', component: 'button', desktop: [120, 452, 200, 52], mobile: [16, 408, 358, 52],
        behavior: (behavior) => {
          behavior.hover.effect = 'lift';
          behavior.click = { ...behavior.click, action: 'submit', target: 'the contact form', effect: 'press' };
          behavior.states = { empty: '', loading: 'Spinner in the button; the form is disabled.', error: 'Keep the typed text and show a retry message.' };
          behavior.notes = 'On success, replace the form with a thank-you message.';
        },
      },
    ],
  },
  gallery: { height: { desktop: 520, mobile: 860 }, parts: [title, ...columns('image', 'image', 304, 220, (behavior) => {
    reveal('scale')(behavior);
    behavior.hover.effect = 'scale';
    behavior.click = { ...behavior.click, action: 'openModal', target: 'Lightbox with the full image and next/previous controls' };
  })] },
  callToAction: {
    height: { desktop: 320, mobile: 280 },
    parts: [
      { slot: 'section', shape: 'rect', component: 'section', desktop: [0, 0, 1440, 320], mobile: [0, 0, 390, 280], behavior: reveal('fade') },
      { ...title, desktop: [120, 80, 800, 60], mobile: [16, 64, 358, 44] },
      {
        slot: 'action', shape: 'rect', component: 'button', desktop: [120, 176, 240, 56], mobile: [16, 148, 358, 52],
        behavior: (behavior) => {
          behavior.hover.effect = 'lift';
          behavior.click = { ...behavior.click, action: 'openModal', target: 'Sign-up form', effect: 'ripple' };
        },
      },
    ],
  },
  footer: {
    height: { desktop: 180, mobile: 160 },
    parts: [{ slot: 'bar', shape: 'rect', component: 'footer', desktop: [0, 0, 1440, 180], mobile: [0, 0, 390, 160], size: [16, 14] }],
  },
};

const frameOf = ([x, y, width, height]: [number, number, number, number]): Frame => ({ x, y, width, height });

export function createBuiltInBlock(kind: BuiltInBlock, project: Project): Block {
  const { height, parts } = RECIPES[kind];
  const copy = blockCopy(project.siteLanguage)[kind];
  const elements = parts.map((part): CanvasElement => {
    const element = createElement(part.shape, frameOf(part.desktop), 'desktop', project.tokens);
    element.frames.mobile = part.mobile && frameOf(part.mobile);
    applyComponent(element, part.component, project.tokens);
    element.name = copy[part.slot]?.name ?? '';
    element.text = copy[part.slot]?.text ?? '';
    if (part.size) [element.style.fontSize, element.style.mobileFontSize] = part.size;
    part.behavior?.(element.behavior);
    return element;
  });
  return { name: kind, direction: 'ltr', height: { ...height }, elements };
}

function topOf(elements: CanvasElement[], viewport: Viewport): number {
  return Math.min(...elements.flatMap((element) => element.frames[viewport]?.y ?? []));
}

function bottomOf(elements: CanvasElement[], viewport: Viewport): number {
  return Math.max(0, ...elements.flatMap((element) => (element.frames[viewport] ? [element.frames[viewport].y + element.frames[viewport].height] : [])));
}

export function blockFromElements(name: string, elements: CanvasElement[], project: Project): Block {
  const copies = structuredClone(elements);
  const height = { desktop: 0, mobile: 0 };
  for (const viewport of VIEWPORTS) {
    const top = topOf(copies, viewport);
    if (!Number.isFinite(top)) continue;
    height[viewport] = bottomOf(copies, viewport) - top;
    for (const element of copies) {
      const frame = element.frames[viewport];
      if (frame) frame.y -= top;
    }
  }
  return { name, direction: project.siteDirection, height, elements: copies };
}

// Sections stack: a navbar goes on top, everything else goes at the end but
// above an existing footer. Content below the insertion point moves down.
function insertionPoint(page: Page, block: Block, viewport: Viewport): number {
  if (block.elements.some((element) => element.component === 'navbar')) return 0;
  const footer = page.elements.find((element) => element.component === 'footer')?.frames[viewport];
  const isFooter = block.elements.some((element) => element.component === 'footer');
  return footer && !isFooter ? footer.y : bottomOf(page.elements, viewport);
}

export function insertBlock(draft: Project, pageId: string, block: Block): string[] {
  const page = draft.pages.find((candidate) => candidate.id === pageId);
  if (!page) return [];
  const pageIds = new Set(draft.pages.map((candidate) => candidate.id));
  const elements = structuredClone(block.elements);
  const groups = new Map<string, string>();
  for (const element of elements) {
    element.id = createId();
    const { click } = element.behavior;
    // A block saved in another project can link to a page that does not exist here.
    if (click.targetPageId && !pageIds.has(click.targetPageId)) click.targetPageId = null;
    if (element.groupId) {
      if (!groups.has(element.groupId)) groups.set(element.groupId, createId());
      element.groupId = groups.get(element.groupId) ?? null;
    }
  }
  for (const viewport of VIEWPORTS) {
    const top = insertionPoint(page, block, viewport);
    for (const { frames } of page.elements) {
      const frame = frames[viewport];
      if (frame && frame.y >= top) frame.y += block.height[viewport];
    }
    for (const { frames } of elements) {
      const frame = frames[viewport];
      if (!frame) continue;
      const placed = block.direction === draft.siteDirection ? frame : mirrorFrame(frame, viewport);
      frames[viewport] = { ...placed, y: placed.y + top };
    }
  }
  page.elements.push(...elements);
  for (const viewport of VIEWPORTS) page.canvasHeight[viewport] = Math.min(20_000, Math.max(page.canvasHeight[viewport], Math.ceil(bottomOf(page.elements, viewport))));
  return elements.map((element) => element.id);
}
