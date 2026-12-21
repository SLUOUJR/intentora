import type {
  Animation,
  CanvasElement,
  ClickEffect,
  ComponentType,
  DesignTokens,
  HoverEffect,
  Project,
} from '../model/schema';

export const COMPONENT_LABEL: Record<ComponentType, string> = {
  shape: 'Box',
  navbar: 'Navbar',
  hero: 'Hero section',
  section: 'Section',
  heading: 'Heading',
  paragraph: 'Paragraph',
  button: 'Button',
  input: 'Input field',
  card: 'Card',
  list: 'List',
  image: 'Image',
  icon: 'Icon',
  modal: 'Modal',
  footer: 'Footer',
  divider: 'Divider',
};

const ANIMATION_TEXT: Record<Animation, string> = {
  none: '',
  fade: 'fades in',
  slideUp: 'slides up into place',
  slideDown: 'slides down into place',
  slideFromStart: 'slides in from the inline-start side',
  slideFromEnd: 'slides in from the inline-end side',
  scale: 'scales in from 95% to 100%',
  bounce: 'enters with a short bounce',
};

const HOVER_TEXT: Record<HoverEffect, string> = {
  none: '',
  lift: 'lifts by 2–4px with a soft shadow',
  glow: 'gets a soft glow in the accent color',
  darken: 'darkens slightly',
  lighten: 'lightens slightly',
  underline: 'shows an underline',
  scale: 'grows to about 103%',
  showTooltip: 'shows a tooltip',
};

const CLICK_EFFECT_TEXT: Record<ClickEffect, string> = {
  none: '',
  ripple: 'a ripple from the pointer position',
  press: 'a quick press-down (scale ~97%)',
  pulse: 'a single pulse',
};

const EASING_CSS: Record<string, string> = {
  ease: 'ease',
  easeIn: 'ease-in',
  easeOut: 'ease-out',
  easeInOut: 'ease-in-out',
  linear: 'linear',
  spring: 'a spring curve (e.g. cubic-bezier(0.34, 1.56, 0.64, 1))',
};

export function elementLabel(element: CanvasElement): string {
  const name = element.name.trim() || element.text.trim().slice(0, 40) || COMPONENT_LABEL[element.component];
  return `${COMPONENT_LABEL[element.component]} “${name}”`;
}

export function colorReference(hex: string | null, tokens: DesignTokens): string | null {
  if (!hex) return null;
  const match = Object.entries(tokens.colors).find(([, value]) => value.toLowerCase() === hex.toLowerCase());
  return match ? `\`--color-${match[0]}\`` : `\`${hex}\``;
}

// Returns one sentence per non-default behavior so the prompt stays dense and
// never instructs the builder about behavior the designer did not ask for.
export function describeBehavior(element: CanvasElement, project: Project): string[] {
  const { appear, animation, hover, click, states, notes } = element.behavior;
  const lines: string[] = [];

  const motion = ANIMATION_TEXT[animation.type];
  const timing = motion ? ` over ${animation.durationMs}ms with ${EASING_CSS[animation.easing] ?? 'ease'}` : '';
  switch (appear.trigger) {
    case 'scrollIntoView':
      lines.push(`Appears when scrolled into view${motion ? ` and ${motion}${timing}` : ''}; trigger once.`);
      break;
    case 'afterDelay':
      lines.push(`Hidden on load; appears after ${appear.delayMs}ms${motion ? ` and ${motion}${timing}` : ''}.`);
      break;
    case 'onEvent':
      lines.push(`Hidden until: ${appear.event.trim() || 'a specific event'}${motion ? `; then ${motion}${timing}` : ''}.`);
      break;
    case 'immediate':
      if (motion) lines.push(`On page load it ${motion}${timing}.`);
      break;
  }

  const hoverText = HOVER_TEXT[hover.effect];
  if (hoverText || hover.note.trim()) {
    const parts = [hoverText, hover.note.trim().replace(/[.!]+$/, '')].filter(Boolean);
    lines.push(`On hover: ${parts.join('. ')}. Mirror it on keyboard focus.`);
  }

  const clickParts: string[] = [];
  switch (click.action) {
    case 'navigate': {
      const target = project.pages.find((page) => page.id === click.targetPageId);
      clickParts.push(target ? `navigates to the “${target.name}” page (\`${target.path}\`)` : 'navigates to another page');
      break;
    }
    case 'openModal':
      clickParts.push(`opens a modal${click.target.trim() ? `: ${click.target.trim()}` : ''}`);
      break;
    case 'toggle':
      clickParts.push(`toggles ${click.target.trim() || 'its open/closed state'}`);
      break;
    case 'submit':
      clickParts.push(`submits ${click.target.trim() || 'the surrounding form'}`);
      break;
    case 'scrollTo':
      clickParts.push(`smoothly scrolls to ${click.target.trim() || 'the target section'}`);
      break;
    case 'externalLink':
      clickParts.push(`opens ${click.target.trim() || 'an external link'} in a new tab with rel="noopener noreferrer"`);
      break;
    case 'none':
      break;
  }
  const effect = CLICK_EFFECT_TEXT[click.effect];
  if (effect) clickParts.push(`gives ${effect} as feedback`);
  if (clickParts.length > 0) lines.push(`On click: ${clickParts.join(', and ')}.`);

  const stateLines = (
    [
      ['Empty state', states.empty],
      ['Loading state', states.loading],
      ['Error state', states.error],
    ] as const
  ).filter(([, value]) => value.trim());
  for (const [label, value] of stateLines) lines.push(`${label}: ${value.trim()}`);

  if (notes.trim()) lines.push(`Designer notes: ${notes.trim()}`);
  return lines;
}

export function hasBehavior(element: CanvasElement, project: Project): boolean {
  return describeBehavior(element, project).length > 0;
}
