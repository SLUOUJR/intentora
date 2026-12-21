import { defaultBehavior } from './factory';
import type { Behavior } from './schema';

export const BEHAVIOR_PRESETS = ['primaryAction', 'stickyNav', 'delayedPromo', 'revealOnScroll', 'asyncList', 'formField', 'modalTrigger'] as const;
export type BehaviorPreset = (typeof BEHAVIOR_PRESETS)[number];

// Common interaction patterns, so designers start from a sensible baseline
// instead of filling every field by hand.
export function presetBehavior(preset: BehaviorPreset, current: Behavior): Behavior {
  const next = { ...defaultBehavior(), notes: current.notes, click: { ...defaultBehavior().click, targetPageId: current.click.targetPageId, target: current.click.target } };
  switch (preset) {
    case 'primaryAction':
      next.hover = { effect: 'lift', note: '' };
      next.click = { ...next.click, action: current.click.targetPageId ? 'navigate' : current.click.action, effect: 'ripple' };
      next.states.loading = 'Show a spinner and disable the button while the action runs.';
      break;
    case 'stickyNav':
      next.notes = [current.notes, 'Sticky at the top. Adds a backdrop blur and a hairline border after the page scrolls. Collapses into a menu button on mobile.']
        .filter(Boolean)
        .join('\n');
      break;
    case 'delayedPromo':
      next.appear = { trigger: 'afterDelay', delayMs: 4000, event: '' };
      next.animation = { type: 'slideFromEnd', durationMs: 400, easing: 'spring' };
      next.click = { ...next.click, action: 'openModal', effect: 'press' };
      next.notes = [current.notes, 'Show once per visitor with a close button; remember dismissal.'].filter(Boolean).join('\n');
      break;
    case 'revealOnScroll':
      next.appear = { trigger: 'scrollIntoView', delayMs: 0, event: '' };
      next.animation = { type: 'slideUp', durationMs: 500, easing: 'easeOut' };
      break;
    case 'asyncList':
      next.appear = { trigger: 'scrollIntoView', delayMs: 0, event: '' };
      next.animation = { type: 'fade', durationMs: 300, easing: 'easeOut' };
      next.states = { empty: 'Friendly empty message with a next step.', loading: 'Skeleton placeholders matching the item layout.', error: 'Short error message with a retry button.' };
      break;
    case 'formField':
      next.hover = { effect: 'lighten', note: '' };
      next.states = { empty: 'Placeholder text explains the expected format.', loading: '', error: 'Inline error under the field, announced to screen readers.' };
      break;
    case 'modalTrigger':
      next.hover = { effect: 'underline', note: '' };
      next.click = { ...next.click, action: 'openModal', effect: 'none' };
      break;
  }
  return next;
}
