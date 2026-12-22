import { applyComponent } from './components';
import { createElement, createPage, createProject } from './factory';
import type { Behavior, CanvasElement, ComponentType, Frame, Project, ShapeKind } from './schema';

interface SampleSpec {
  shape: ShapeKind;
  component: ComponentType;
  name: string;
  text?: string;
  desktop: Frame;
  mobile: Frame | null;
  fontSize?: number;
  mobileFontSize?: number;
  fill?: string | null;
  textColor?: string;
  behavior?: (behavior: Behavior) => void;
}

function build(project: Project, spec: SampleSpec): CanvasElement {
  const element = createElement(spec.shape, spec.desktop, 'desktop', project.tokens);
  applyComponent(element, spec.component, project.tokens);
  element.name = spec.name;
  element.text = spec.text ?? '';
  element.frames = { desktop: spec.desktop, mobile: spec.mobile };
  if (spec.fontSize) element.style.fontSize = spec.fontSize;
  if (spec.mobileFontSize) element.style.mobileFontSize = spec.mobileFontSize;
  if (spec.fill !== undefined) element.style.fill = spec.fill;
  if (spec.textColor) element.style.textColor = spec.textColor;
  spec.behavior?.(element.behavior);
  return element;
}

// First-run project that demonstrates behavior intent end to end.
export function createSampleProject(): Project {
  const project = createProject('Lumen Coffee');
  project.description = 'Landing site for a specialty coffee roaster that sells beans online and runs two cafés.';
  const { colors } = project.tokens;

  const [home] = project.pages;
  if (!home) throw new Error('A new project always has a home page');
  home.purpose = 'Convince first-time visitors to browse the menu or order beans.';
  home.canvasHeight = { desktop: 1300, mobile: 1300 };

  const menu = createPage('Menu', '/menu');
  menu.purpose = 'Let visitors compare drinks and beans quickly and start an order.';
  menu.canvasHeight = { desktop: 1100, mobile: 1700 };
  project.pages.push(menu);

  home.elements = [
    build(project, {
      shape: 'rect', component: 'navbar', name: 'Main navigation', text: 'Lumen · Menu · Beans · Visit',
      desktop: { x: 0, y: 0, width: 1440, height: 72 }, mobile: { x: 0, y: 0, width: 390, height: 64 },
      fill: colors.surface, mobileFontSize: 14,
      behavior: (b) => {
        b.notes = 'Sticky. Becomes translucent with a backdrop blur after 80px of scroll. Collapses to a menu button on mobile.';
      },
    }),
    build(project, {
      shape: 'rect', component: 'hero', name: 'Hero',
      desktop: { x: 0, y: 72, width: 1440, height: 560 }, mobile: { x: 0, y: 64, width: 390, height: 460 },
      fill: '#111113',
      behavior: (b) => {
        b.animation = { type: 'fade', durationMs: 600, easing: 'easeOut' };
        b.notes = 'Full-bleed photo of pour-over coffee behind a dark gradient.';
      },
    }),
    build(project, {
      shape: 'text', component: 'heading', name: 'Hero headline', text: 'Coffee roasted the morning you order it.', fontSize: 56, mobileFontSize: 34,
      desktop: { x: 120, y: 220, width: 680, height: 140 }, mobile: { x: 24, y: 200, width: 342, height: 130 },
      behavior: (b) => {
        b.animation = { type: 'slideUp', durationMs: 500, easing: 'easeOut' };
      },
    }),
    build(project, {
      shape: 'rect', component: 'button', name: 'See the menu', text: 'See the menu',
      desktop: { x: 120, y: 410, width: 200, height: 56 }, mobile: { x: 16, y: 380, width: 358, height: 52 },
      fill: colors.primary, textColor: colors.background,
      behavior: (b) => {
        b.hover = { effect: 'lift', note: '' };
        b.click = { action: 'navigate', targetPageId: menu.id, target: '', effect: 'ripple' };
      },
    }),
    build(project, {
      shape: 'rect', component: 'card', name: 'First-order promo', text: '15% off your first bag',
      desktop: { x: 1000, y: 680, width: 320, height: 180 }, mobile: { x: 16, y: 556, width: 358, height: 140 },
      fill: colors.accent, textColor: colors.background,
      behavior: (b) => {
        b.appear = { trigger: 'afterDelay', delayMs: 4000, event: '' };
        b.animation = { type: 'slideFromEnd', durationMs: 400, easing: 'spring' };
        b.click = { action: 'openModal', targetPageId: null, target: 'Sign-up modal with email field', effect: 'press' };
        b.notes = 'Show once per visitor. Has a close button; remember dismissal in local storage.';
      },
    }),
    build(project, {
      shape: 'rect', component: 'section', name: 'Why Lumen', text: 'Single origin · Roasted to order · Free delivery over $40',
      desktop: { x: 120, y: 680, width: 820, height: 380 }, mobile: { x: 16, y: 728, width: 358, height: 420 },
      behavior: (b) => {
        b.appear = { trigger: 'scrollIntoView', delayMs: 0, event: '' };
        b.animation = { type: 'fade', durationMs: 500, easing: 'easeOut' };
        b.notes = 'Three feature columns on desktop, stacked on mobile.';
      },
    }),
    build(project, {
      shape: 'rect', component: 'footer', name: 'Footer', text: 'Addresses · Opening hours · Instagram',
      desktop: { x: 0, y: 1120, width: 1440, height: 180 }, mobile: { x: 0, y: 1180, width: 390, height: 120 },
      fill: colors.surface,
    }),
  ];

  menu.elements = [
    build(project, {
      shape: 'text', component: 'heading', name: 'Menu title', text: 'Menu', fontSize: 48, mobileFontSize: 36,
      desktop: { x: 120, y: 80, width: 400, height: 70 }, mobile: { x: 16, y: 48, width: 358, height: 60 },
    }),
    build(project, {
      shape: 'rect', component: 'input', name: 'Search drinks', text: 'Search drinks or beans',
      desktop: { x: 120, y: 180, width: 480, height: 48 }, mobile: { x: 16, y: 130, width: 358, height: 48 },
      behavior: (b) => {
        b.states = { empty: 'No drinks match your search.', loading: '', error: 'Search is unavailable; show the full menu instead.' };
        b.notes = 'Filters the list as the user types, debounced.';
      },
    }),
    build(project, {
      shape: 'rect', component: 'list', name: 'Menu items', text: 'Espresso · Flat white · Cold brew · V60',
      desktop: { x: 120, y: 260, width: 1200, height: 720 }, mobile: { x: 16, y: 200, width: 358, height: 1400 },
      behavior: (b) => {
        b.appear = { trigger: 'scrollIntoView', delayMs: 0, event: '' };
        b.animation = { type: 'slideUp', durationMs: 300, easing: 'easeOut' };
        b.hover = { effect: 'lift', note: 'Each item card lifts individually.' };
        b.states = { empty: '', loading: 'Skeleton cards while the menu loads.', error: 'Could not load the menu. Retry button.' };
      },
    }),
  ];

  return project;
}
