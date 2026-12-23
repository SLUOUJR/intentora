import type { Animation, Behavior, CanvasElement, Page } from '../model/schema';
import { buildLayoutTree, flattenTree } from '../prompt/layout';

export type MotionLane = 'load' | 'scroll' | 'event';

export interface MotionTrack {
  element: CanvasElement;
  lane: MotionLane;
  startMs: number;
  durationMs: number;
}

export const MOTION_STYLES = ['calm', 'crisp', 'playful', 'cinematic', 'still'] as const;
export type MotionStyle = (typeof MOTION_STYLES)[number];

interface MotionRecipe {
  heading: Animation;
  body: Animation;
  action: Animation;
  durationMs: number;
  staggerMs: number;
  easing: Behavior['animation']['easing'];
}

const RECIPES: Record<Exclude<MotionStyle, 'still'>, MotionRecipe> = {
  calm: { heading: 'fade', body: 'fade', action: 'fade', durationMs: 600, staggerMs: 120, easing: 'easeOut' },
  crisp: { heading: 'slideUp', body: 'slideUp', action: 'fade', durationMs: 240, staggerMs: 50, easing: 'easeOut' },
  playful: { heading: 'bounce', body: 'scale', action: 'bounce', durationMs: 520, staggerMs: 90, easing: 'spring' },
  cinematic: { heading: 'slideUp', body: 'fade', action: 'slideUp', durationMs: 900, staggerMs: 180, easing: 'easeInOut' },
};

// Roughly what a visitor sees before scrolling on a desktop screen.
const FOLD = 900;
// Later than this, the delay is part of the idea (a promo, a reminder), not an entrance.
const DELIBERATE_DELAY_MS = 1500;
export const TIMELINE_STEP_MS = 50;
const FIXED_COMPONENTS = new Set(['navbar', 'footer', 'divider']);

function laneOf({ trigger }: Behavior['appear']): MotionLane {
  if (trigger === 'scrollIntoView') return 'scroll';
  return trigger === 'onEvent' ? 'event' : 'load';
}

export function motionTracks(page: Page): MotionTrack[] {
  return page.elements
    .filter(({ behavior }) => behavior.animation.type !== 'none' || behavior.appear.trigger !== 'immediate')
    .map((element) => {
      const { appear, animation } = element.behavior;
      return {
        element,
        lane: laneOf(appear),
        startMs: appear.trigger === 'afterDelay' ? appear.delayMs : 0,
        durationMs: animation.type === 'none' ? 0 : animation.durationMs,
      };
    })
    .sort((a, b) => a.startMs - b.startMs);
}

export function setTrackStart(behavior: Behavior, startMs: number): void {
  const delayMs = Math.min(60_000, Math.max(0, Math.round(startMs / TIMELINE_STEP_MS) * TIMELINE_STEP_MS));
  behavior.appear = { ...behavior.appear, trigger: delayMs === 0 ? 'immediate' : 'afterDelay', delayMs };
}

export function setTrackDuration(behavior: Behavior, durationMs: number): void {
  behavior.animation.durationMs = Math.min(10_000, Math.max(TIMELINE_STEP_MS, Math.round(durationMs / TIMELINE_STEP_MS) * TIMELINE_STEP_MS));
}

function isDeliberate({ appear }: Behavior): boolean {
  return appear.trigger === 'onEvent' || (appear.trigger === 'afterDelay' && appear.delayMs >= DELIBERATE_DELAY_MS);
}

function animationFor(element: CanvasElement, recipe: MotionRecipe): Animation {
  if (element.component === 'heading') return recipe.heading;
  if (element.component === 'button') return recipe.action;
  return recipe.body;
}

// Gives a page one consistent rhythm: what is visible first enters in reading
// order, the rest waits until it is scrolled into view.
export function applyMotionStyle(page: Page, style: MotionStyle, direction: 'ltr' | 'rtl'): void {
  let order = 0;
  for (const node of flattenTree(buildLayoutTree(page, 'desktop', direction))) {
    const { behavior, component } = node.element;
    if (FIXED_COMPONENTS.has(component) || isDeliberate(behavior)) continue;
    if (style === 'still') {
      behavior.appear = { trigger: 'immediate', delayMs: 0, event: '' };
      behavior.animation = { ...behavior.animation, type: 'none' };
      continue;
    }
    const recipe = RECIPES[style];
    behavior.animation = { type: animationFor(node.element, recipe), durationMs: recipe.durationMs, easing: recipe.easing };
    if (node.frame.y >= FOLD) {
      behavior.appear = { trigger: 'scrollIntoView', delayMs: 0, event: '' };
    } else {
      setTrackStart(behavior, Math.min(order * recipe.staggerMs, DELIBERATE_DELAY_MS - TIMELINE_STEP_MS));
      order += 1;
    }
  }
}
