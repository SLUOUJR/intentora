import { applyComponent } from '../../model/components';
import { createElement } from '../../model/factory';
import { VIEWPORTS, VIEWPORT_WIDTH, type Behavior, type CanvasElement, type ComponentType, type Frame, type Page, type Project, type ShapeKind, type Viewport } from '../../model/schema';
import type { SectionContent, SectionKind } from './actions';
import { DEFAULT_SECTIONS, siteWords, type SiteLocale } from './content';
import { readableOn } from './themes';

const MARGIN: Record<Viewport, number> = { desktop: 120, mobile: 20 };
const CONTENT: Record<Viewport, number> = { desktop: 1200, mobile: 350 };
const GAP: Record<Viewport, number> = { desktop: 28, mobile: 16 };

export function siteLocale(project: Project): SiteLocale {
  return project.siteLanguage.toLowerCase().startsWith('ar') ? 'ar' : 'en';
}

export function textHeight(text: string, width: number, fontSize: number): number {
  const perLine = Math.max(1, Math.floor(width / (fontSize * 0.56)));
  const lines = text.split('\n').reduce((total, line) => total + Math.max(1, Math.ceil(line.length / perLine)), 0);
  return Math.ceil(lines * fontSize * 1.25) + 4;
}

interface Spec {
  shape: ShapeKind;
  component: ComponentType;
  name: string;
  text?: string;
  desktop: Frame | null;
  mobile: Frame | null;
  size?: number;
  mobileSize?: number;
  fill?: string | null;
  color?: string;
  behave?: (behavior: Behavior) => void;
}

const reveal = (behavior: Behavior) => {
  behavior.appear.trigger = 'scrollIntoView';
  behavior.animation = { type: 'slideUp', durationMs: 500, easing: 'easeOut' };
};

type Tops = Record<Viewport, number>;

// Lays a section out for both screen sizes. Positions are written from the start
// side and mirrored for right-to-left sites.
class SectionBuilder {
  readonly elements: CanvasElement[] = [];
  readonly cursor: Tops = { desktop: 0, mobile: 0 };
  private readonly locale: SiteLocale;

  constructor(
    private readonly project: Project,
    private readonly top: Tops,
    private readonly title: string,
  ) {
    this.locale = siteLocale(project);
  }

  add(spec: Spec): CanvasElement {
    const { tokens, siteDirection } = this.project;
    const place = (frame: Frame | null, viewport: Viewport): Frame | null =>
      frame && {
        x: Math.round(siteDirection === 'rtl' ? VIEWPORT_WIDTH[viewport] - frame.x - frame.width : frame.x),
        y: Math.round(frame.y + this.top[viewport]),
        width: Math.round(frame.width),
        height: Math.round(frame.height),
      };
    const element = createElement(spec.shape, spec.desktop ?? { x: 0, y: 0, width: 1, height: 1 }, 'desktop', tokens);
    applyComponent(element, spec.component, tokens);
    element.name = spec.name.slice(0, 200);
    element.text = (spec.text ?? '').slice(0, 4000);
    element.frames = { desktop: place(spec.desktop, 'desktop'), mobile: place(spec.mobile, 'mobile') };
    if (spec.size) element.style.fontSize = spec.size;
    if (spec.mobileSize && spec.mobileSize !== spec.size) element.style.mobileFontSize = spec.mobileSize;
    if (spec.fill !== undefined) element.style.fill = spec.fill;
    if (spec.color) element.style.textColor = spec.color;
    if (spec.component === 'image') element.style.radius = tokens.radius;
    if (spec.component === 'button') element.style.textColor = readableOn(tokens.colors.primary, [tokens.colors.background, tokens.colors.text, '#ffffff', '#111114']);
    spec.behave?.(element.behavior);
    this.elements.push(element);
    return element;
  }

  background(component: ComponentType, fill: string): CanvasElement {
    return this.add({ shape: 'rect', component, name: this.title, fill, desktop: { x: 0, y: 0, width: 1440, height: 1 }, mobile: { x: 0, y: 0, width: 390, height: 1 } });
  }

  // The backdrop is drawn first so it stays behind, then resized to its content.
  finish(backdrop: CanvasElement): Tops {
    for (const viewport of VIEWPORTS) {
      const frame = backdrop.frames[viewport];
      if (frame) frame.height = Math.round(this.cursor[viewport]);
    }
    return this.cursor;
  }

  space(desktop: number, mobile: number): void {
    this.cursor.desktop += desktop;
    this.cursor.mobile += mobile;
  }

  text(name: string, text: string, component: 'heading' | 'paragraph', size: number, mobileSize: number, width = 760): void {
    if (!text.trim()) return;
    const { colors } = this.project.tokens;
    const heights = { desktop: textHeight(text, width, size), mobile: textHeight(text, CONTENT.mobile, mobileSize) };
    this.add({
      shape: 'text', component, name, text, size, mobileSize,
      color: component === 'heading' ? colors.text : colors.muted,
      desktop: { x: MARGIN.desktop, y: this.cursor.desktop, width, height: heights.desktop },
      mobile: { x: MARGIN.mobile, y: this.cursor.mobile, width: CONTENT.mobile, height: heights.mobile },
      behave: component === 'heading' ? reveal : undefined,
    });
    this.space(heights.desktop + 16, heights.mobile + 12);
  }

  button(text: string, behave?: (behavior: Behavior) => void): void {
    const width = Math.max(180, Math.min(420, text.length * 11 + 64));
    this.add({
      shape: 'rect', component: 'button', name: text, text,
      desktop: { x: MARGIN.desktop, y: this.cursor.desktop, width, height: 56 },
      mobile: { x: MARGIN.mobile, y: this.cursor.mobile, width: CONTENT.mobile, height: 52 },
      behave: (behavior) => {
        behavior.hover.effect = 'lift';
        behavior.click.effect = 'ripple';
        behave?.(behavior);
      },
    });
    this.space(56, 52);
  }

  // Equal cards in rows on desktop and a single column on mobile.
  grid(count: number, columns: number, heights: Tops, draw: (index: number, desktop: Frame, mobile: Frame) => void): void {
    const width = (CONTENT.desktop - GAP.desktop * (columns - 1)) / columns;
    for (let index = 0; index < count; index += 1) {
      const row = Math.floor(index / columns);
      const column = index % columns;
      draw(
        index,
        { x: MARGIN.desktop + column * (width + GAP.desktop), y: this.cursor.desktop + row * (heights.desktop + GAP.desktop), width, height: heights.desktop },
        { x: MARGIN.mobile, y: this.cursor.mobile + index * (heights.mobile + GAP.mobile), width: CONTENT.mobile, height: heights.mobile },
      );
    }
    const rows = Math.ceil(count / columns);
    this.space(rows * heights.desktop + (rows - 1) * GAP.desktop, count * heights.mobile + (count - 1) * GAP.mobile);
  }

  words() {
    return siteWords(this.locale);
  }
}

function inset(frame: Frame, top: number, height: number, padding = 24): Frame {
  return { x: frame.x + padding, y: frame.y + top, width: frame.width - padding * 2, height };
}

function cards(builder: SectionBuilder, project: Project, items: NonNullable<SectionContent['items']>, fill: string, options: { image?: boolean; button?: string; columns?: number } = {}): void {
  const { colors } = project.tokens;
  const columns = options.columns ?? (items.length % 4 === 0 ? 4 : Math.min(3, items.length));
  const width = (CONTENT.desktop - GAP.desktop * (columns - 1)) / columns - 48;
  const tallest = (inner: number, pick: (item: (typeof items)[number]) => string, size: number) => Math.max(0, ...items.map((item) => (pick(item) ? textHeight(pick(item), inner, size) : 0)));
  const measure = (inner: number) => ({
    title: tallest(inner, (item) => item.title, 21),
    price: tallest(inner, (item) => item.price ?? '', 26),
    text: tallest(inner, (item) => item.text ?? '', 16),
  });
  const imageHeight = options.image ? 200 : 0;
  const parts = { desktop: measure(width), mobile: measure(CONTENT.mobile - 48) };
  const heightOf = (viewport: Viewport) => {
    const { title, price, text } = parts[viewport];
    return imageHeight + 24 + title + (price ? price + 10 : 0) + (text ? text + 10 : 0) + (options.button ? 68 : 0) + 24;
  };

  builder.grid(items.length, columns, { desktop: heightOf('desktop'), mobile: heightOf('mobile') }, (index, desktop, mobile) => {
    const item = items[index];
    if (!item) return;
    builder.add({
      shape: 'rect', component: 'card', name: item.title, fill, desktop, mobile,
      behave: (behavior) => {
        reveal(behavior);
        behavior.hover.effect = 'lift';
      },
    });
    if (options.image) {
      builder.add({ shape: 'image', component: 'image', name: item.title, desktop: { ...desktop, height: imageHeight }, mobile: { ...mobile, height: imageHeight } });
    }
    const top = { desktop: imageHeight + 24, mobile: imageHeight + 24 };
    const line = (component: 'heading' | 'paragraph', text: string | undefined, size: number, color: string, part: 'title' | 'price' | 'text') => {
      if (!text) return;
      builder.add({
        shape: 'text', component, name: text.slice(0, 60), text, size, color,
        desktop: inset(desktop, top.desktop, parts.desktop[part]), mobile: inset(mobile, top.mobile, parts.mobile[part]),
      });
      top.desktop += parts.desktop[part] + 10;
      top.mobile += parts.mobile[part] + 10;
    };
    line('heading', item.title, 21, colors.text, 'title');
    line('paragraph', item.price, 26, readableOn(fill, [colors.text]), 'price');
    line('paragraph', item.text, 16, colors.muted, 'text');
    if (options.button) {
      builder.add({
        shape: 'rect', component: 'button', name: `${options.button}: ${item.title}`, text: options.button,
        desktop: inset(desktop, desktop.height - 72, 48), mobile: inset(mobile, mobile.height - 72, 48),
        behave: (behavior) => {
          behavior.hover.effect = 'lighten';
          behavior.click.effect = 'press';
        },
      });
    }
  });
}

function drawSection(builder: SectionBuilder, project: Project, kind: SectionKind, content: Required<Pick<SectionContent, 'title' | 'text' | 'button' | 'items'>>, fill: string): Tops {
  const { colors } = project.tokens;
  const cardFill = fill === colors.surface ? colors.background : colors.surface;
  const words = builder.words();

  if (kind === 'navbar') {
    const text = [project.name, ...project.pages.map((page) => page.name)].join(' · ');
    const bar = builder.add({
      shape: 'rect', component: 'navbar', name: words.navbar, text, size: 17, mobileSize: 16, fill: colors.surface, color: colors.text,
      desktop: { x: 0, y: 0, width: 1440, height: 76 }, mobile: { x: 0, y: 0, width: 390, height: 64 },
      behave: (behavior) => {
        behavior.notes = 'Sticky at the top. Collapses into a menu button on mobile.';
      },
    });
    builder.space(76, 64);
    return builder.finish(bar);
  }

  if (kind === 'footer') {
    const footer = builder.add({
      shape: 'rect', component: 'footer', name: words.footer, text: content.text || project.name, size: 15, fill, color: colors.muted,
      desktop: { x: 0, y: 0, width: 1440, height: 140 }, mobile: { x: 0, y: 0, width: 390, height: 120 },
    });
    builder.space(140, 120);
    return builder.finish(footer);
  }

  const backdrop = builder.background(kind === 'hero' ? 'hero' : 'section', fill);
  if (kind === 'hero') {
    builder.space(130, 72);
    const start = builder.cursor.desktop;
    builder.text(content.title, content.title, 'heading', 60, 36, 620);
    builder.text(words.intro, content.text, 'paragraph', 20, 17, 560);
    builder.space(16, 12);
    if (content.button) builder.button(content.button);
    builder.space(0, 32);
    const height = Math.max(420, builder.cursor.desktop - start);
    builder.add({
      shape: 'image', component: 'image', name: words.heroImage,
      desktop: { x: 800, y: start, width: 520, height }, mobile: { x: 20, y: builder.cursor.mobile, width: 350, height: 260 },
      behave: (behavior) => {
        behavior.animation = { type: 'scale', durationMs: 700, easing: 'easeOut' };
      },
    });
    builder.cursor.desktop = start + height;
    builder.space(130, 260 + 56);
    return builder.finish(backdrop);
  }

  builder.space(96, 56);
  builder.text(content.title, content.title, 'heading', 40, 28);
  builder.text(`${content.title} · ${words.intro}`, content.text, 'paragraph', 18, 16, 680);
  builder.space(24, 16);
  const { items } = content;

  switch (kind) {
    case 'gallery':
      builder.grid(items.length, 3, { desktop: 280, mobile: 230 }, (index, desktop, mobile) => {
        const item = items[index];
        if (item) {
          builder.add({
            shape: 'image', component: 'image', name: item.title, desktop, mobile,
            behave: (behavior) => {
              reveal(behavior);
              behavior.hover.effect = 'scale';
            },
          });
        }
      });
      break;
    case 'products':
      cards(builder, project, items, cardFill, { image: true, button: content.button || undefined });
      break;
    case 'pricing':
      cards(builder, project, items, cardFill, { button: content.button || words.choose });
      break;
    case 'faq':
    case 'testimonials':
      cards(builder, project, items, cardFill, { columns: items.length === 1 ? 1 : 2 });
      break;
    case 'features':
    case 'steps':
    case 'team':
      cards(builder, project, items, cardFill, { image: kind === 'team' });
      break;
    case 'contact': {
      const field = (name: string, placeholder: string, error: string, height: Tops) => {
        builder.add({
          shape: 'rect', component: 'input', name, text: placeholder, fill: cardFill, color: colors.muted,
          desktop: { x: MARGIN.desktop, y: builder.cursor.desktop, width: 620, height: height.desktop },
          mobile: { x: MARGIN.mobile, y: builder.cursor.mobile, width: CONTENT.mobile, height: height.mobile },
          behave: (behavior) => {
            behavior.states.error = error;
          },
        });
        builder.space(height.desktop + 26, height.mobile + 26);
      };
      field(words.nameField, words.namePlaceholder, words.nameError, { desktop: 54, mobile: 52 });
      field(words.emailField, 'name@example.com', words.emailError, { desktop: 54, mobile: 52 });
      field(words.messageField, words.messagePlaceholder, words.messageError, { desktop: 150, mobile: 140 });
      builder.button(content.button || words.send, (behavior) => {
        behavior.click.action = 'submit';
        behavior.click.target = content.title;
        behavior.states.loading = words.sending;
        behavior.states.error = words.sendError;
      });
      break;
    }
    case 'cta':
      if (content.button) builder.button(content.button);
      break;
  }
  builder.space(96, 56);
  return builder.finish(backdrop);
}

function bottomOf(page: Page, viewport: Viewport): number {
  return Math.max(0, ...page.elements.map(({ frames }) => (frames[viewport] ? frames[viewport].y + frames[viewport].height : 0)));
}

export function fitCanvas(page: Page): void {
  for (const viewport of VIEWPORTS) {
    const bottom = bottomOf(page, viewport);
    if (bottom > 0) page.canvasHeight[viewport] = Math.min(20_000, Math.max(viewport === 'desktop' ? 900 : 800, Math.ceil(bottom)));
  }
}

export function shiftBelow(page: Page, viewport: Viewport, from: number, by: number, skip: ReadonlySet<string> = new Set()): void {
  for (const element of page.elements) {
    const frame = element.frames[viewport];
    if (frame && !skip.has(element.id) && frame.y >= from) frame.y = Math.round(frame.y + by);
  }
}

// New sections go above the footer, a navbar goes to the very top, and
// everything below moves down to make room.
export function insertSection(project: Project, page: Page, section: SectionContent): CanvasElement | null {
  const { kind } = section;
  const locale = siteLocale(project);
  const defaults = DEFAULT_SECTIONS[locale][kind];
  const content = {
    title: section.title?.trim() || defaults.title,
    text: section.text?.trim() ?? defaults.text,
    button: section.button?.trim() ?? defaults.button,
    items: section.items?.length ? section.items : defaults.items,
  };
  const existing = page.elements.find((element) => element.component === kind);
  if ((kind === 'navbar' || kind === 'footer') && existing) return null;

  const footer = page.elements.find((element) => element.component === 'footer');
  const top = {} as Tops;
  for (const viewport of VIEWPORTS) top[viewport] = kind === 'navbar' ? 0 : (footer && kind !== 'footer' ? footer.frames[viewport]?.y : undefined) ?? bottomOf(page, viewport);

  const fills = page.elements.filter((element) => element.component === 'section' || element.component === 'hero');
  const { background, surface } = project.tokens.colors;
  const fill = fills.at(-1)?.style.fill === background ? surface : background;
  const builder = new SectionBuilder(project, top, content.title);
  const size = drawSection(builder, project, kind, content, fill);
  for (const viewport of VIEWPORTS) shiftBelow(page, viewport, top[viewport], size[viewport]);
  page.elements.push(...builder.elements);
  fitCanvas(page);
  return builder.elements[0] ?? null;
}
