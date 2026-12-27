import { fontWeightOf, shadowOf, textAlignOf, withOpacity } from '../model/appearance';
import { HEADING_SIZE, VIEWPORT_WIDTH, VIEWPORTS, fontSizeFor, type Animation, type CanvasElement, type Frame, type Page, type Project, type Viewport } from '../model/schema';
import { buildLayoutTree, type LayoutNode } from '../prompt/layout';
import { isSafeFont, siteFontsUrl } from './fonts';
import { PREVIEW_BRIDGE, SITE_RUNTIME } from './runtime';
import { SITE_STYLES } from './styles';
import { findByIntent, menuLabels, menuPage, sameName } from './targets';

export type SiteNoteCode = 'eventUnresolved' | 'targetMissing' | 'linkInvalid' | 'modalUnreachable' | 'formsDemo';

export interface SiteNote {
  code: SiteNoteCode;
  pageId: string;
  elementId: string | null;
  name: string;
}

export interface SiteFile {
  path: string;
  content: string | Uint8Array<ArrayBuffer>;
}

export interface CompiledSite {
  html: string;
  // Things the running site cannot honor exactly, so the editor can say so.
  notes: SiteNote[];
}

interface SiteNode {
  element: CanvasElement;
  children: SiteNode[];
}

interface SiteAction {
  act: string;
  attributes: string[];
}

const STICKY = /sticky|fixed|ثابت|لاصق/i;

const CURVES: Record<CanvasElement['behavior']['animation']['easing'], string> = {
  ease: 'ease',
  easeIn: 'ease-in',
  easeOut: 'ease-out',
  easeInOut: 'ease-in-out',
  linear: 'linear',
  spring: 'cubic-bezier(.34,1.56,.64,1)',
};

const WORDS = {
  en: { sent: 'Sent. Thank you!', required: 'This field is required.', email: 'Enter a valid email address.', close: 'Close', menu: 'Menu' },
  ar: { sent: 'تم الإرسال، شكرًا لك!', required: 'هذا الحقل مطلوب.', email: 'أدخل بريدًا إلكترونيًا صحيحًا.', close: 'إغلاق', menu: 'القائمة' },
};

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

function motionName(animation: Animation, rtl: boolean): string | null {
  switch (animation) {
    case 'none':
      return null;
    case 'fade':
      return 'enter-fade';
    case 'slideUp':
      return 'enter-up';
    case 'slideDown':
      return 'enter-down';
    case 'slideFromStart':
      return rtl ? 'enter-right' : 'enter-left';
    case 'slideFromEnd':
      return rtl ? 'enter-left' : 'enter-right';
    case 'scale':
      return 'enter-scale';
    case 'bounce':
      return 'enter-bounce';
  }
}

export function externalUrl(raw: string): string | null {
  const text = raw.trim();
  if (/^(mailto:[^\s@]+@[^\s@]+|tel:\+?[\d\s()-]{3,})$/i.test(text)) return text;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`);
    return (url.protocol === 'https:' || url.protocol === 'http:') && url.hostname.includes('.') ? url.href : null;
  } catch {
    return null;
  }
}

// The desktop sketch decides nesting. Elements that exist only on mobile are
// attached where the mobile sketch places them.
function siteTree(page: Page, direction: 'ltr' | 'rtl'): SiteNode[] {
  const nodes = new Map(page.elements.map((element): [string, SiteNode] => [element.id, { element, children: [] }]));
  const roots: SiteNode[] = [];
  const placed = new Set<string>();
  const place = (list: LayoutNode[], parent: SiteNode | null) => {
    for (const { element, children } of list) {
      const node = nodes.get(element.id);
      if (!node) continue;
      if (!placed.has(element.id)) {
        placed.add(element.id);
        (parent ? parent.children : roots).push(node);
      }
      place(children, node);
    }
  };
  for (const viewport of VIEWPORTS) place(buildLayoutTree(page, viewport, direction), null);
  return roots;
}

function isBleed(frame: Frame, viewport: Viewport): boolean {
  return frame.x <= 1 && frame.x + frame.width >= VIEWPORT_WIDTH[viewport] - 1;
}

// Horizontal positions are `gap` multiples plus design pixels: full-width shapes
// stretch past the 1440px canvas on wide screens while their content stays centered.
interface Origin {
  gaps: number;
  x: number;
  y: number;
}
type Origins = Record<Viewport, Origin>;
const PAGE_ORIGIN: Origins = { desktop: { gaps: 0, x: 0, y: 0 }, mobile: { gaps: 0, x: 0, y: 0 } };

const units = (value: number) => `calc(${Math.round(value * 100) / 100}*var(--u))`;

class SiteCompiler {
  readonly notes: SiteNote[] = [];
  private readonly ids = new Map<string, string>();
  private readonly css: Record<Viewport, string[]> = { desktop: [], mobile: [] };
  private readonly rtl: boolean;
  private readonly words: (typeof WORDS)['en'];
  private modalTargets = new Set<string>();
  private dialogs: string[] = [];
  private hasTitle = false;
  private page!: Page;
  private readonly images = new Map<string, SiteFile>();

  // With `folders`, every page is a file of its own; without, one file holds them all.
  constructor(
    private readonly project: Project,
    private readonly folders: Map<Page, string> | null = null,
  ) {
    this.rtl = project.siteDirection === 'rtl';
    this.words = project.siteLanguage.toLowerCase().startsWith('ar') ? WORDS.ar : WORDS.en;
    for (const page of project.pages) for (const element of page.elements) this.ids.set(this.key(page, element), `e${this.ids.size + 1}`);
  }

  compile(bridge: boolean): string {
    const { project } = this;
    const body = project.pages.map((page) => this.pageHtml(page)).join('\n');
    const [first] = project.pages;
    return this.documentHtml(body, first ? this.headOf(first) : [], `<style>${this.styles()}</style>`, [`<script>${SITE_RUNTIME}</script>`, ...(bridge ? [`<script>${PREVIEW_BRIDGE}</script>`] : [])]);
  }

  compileFiles(): SiteFile[] {
    const pages = this.project.pages.map((page) => {
      const body = this.pageHtml(page);
      const asset = (name: string) => this.relative(`assets/${name}`);
      return { path: `${this.folders?.get(page) ?? ''}index.html`, content: this.documentHtml(body, this.headOf(page), `<link rel="stylesheet" href="${asset('site.css')}">`, [`<script src="${asset('site.js')}"></script>`]) };
    });
    return [...pages, { path: 'assets/site.css', content: this.styles() }, { path: 'assets/site.js', content: SITE_RUNTIME }, ...this.images.values()];
  }

  private styles(): string {
    const { project } = this;
    const { colors, fonts, radius } = project.tokens;
    const tokens = [
      ...Object.entries(colors).map(([name, value]) => `--color-${name}:${value}`),
      `--font-heading:${this.fontStack(fonts.heading)}`,
      `--font-body:${this.fontStack(fonts.body)}`,
      `--radius:${radius}px`,
    ].join(';');
    return `:root{${tokens}}${SITE_STYLES}${this.css.desktop.join('\n')}\n@media (max-width:899px){\n${this.css.mobile.join('\n')}\n}`;
  }

  private titleOf(page: Page): string {
    return page.seo.title.trim() || (page.path === '/' ? this.project.name : `${page.name} · ${this.project.name}`);
  }

  private descriptionOf(page: Page): string {
    return (page.seo.description.trim() || this.project.description.trim()).slice(0, 320);
  }

  private headOf(page: Page): string[] {
    const [title, description] = [escapeHtml(this.titleOf(page)), escapeHtml(this.descriptionOf(page))];
    return [
      `<title>${title}</title>`,
      `<meta property="og:type" content="website">`,
      `<meta property="og:title" content="${title}">`,
      ...(description ? [`<meta name="description" content="${description}">`, `<meta property="og:description" content="${description}">`] : []),
    ];
  }

  private documentHtml(body: string, head: string[], styles: string, scripts: string[]): string {
    const { project } = this;
    return [
      '<!DOCTYPE html>',
      `<html lang="${escapeHtml(project.siteLanguage)}" dir="${project.siteDirection}">`,
      '<head>',
      '<meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width,initial-scale=1">',
      ...head,
      this.fontLink(),
      styles,
      '</head>',
      '<body>',
      body,
      '<div id="site-toast" role="status" aria-live="polite"></div>',
      `<script type="application/json" id="site-words">${JSON.stringify(this.words)}</script>`,
      ...scripts,
      '</body>',
      '</html>',
    ]
      .filter(Boolean)
      .join('\n');
  }

  // From the page being written to a path at the root of the site.
  private relative(path: string): string {
    const depth = (this.folders?.get(this.page) ?? '').split('/').length - 1;
    return '../'.repeat(depth) + path;
  }

  private pageLink(target: Page | undefined): { href: string; go: string } {
    const folder = target && this.folders?.get(target);
    if (folder === undefined) return { href: `#${target?.path ?? '/'}`, go: target?.path ?? '/' };
    // Naming the file keeps links working when the folder is opened without a server.
    const file = this.relative(`${folder}index.html`);
    return { href: file, go: file };
  }

  private imageSource(data: string): string {
    if (!this.folders) return data;
    const [, type = 'png', body = ''] = /^data:image\/(\w+);base64,(.*)$/.exec(data) ?? [];
    const file = this.images.get(data) ?? { path: `assets/image-${this.images.size + 1}.${type === 'jpeg' ? 'jpg' : type}`, content: Uint8Array.from(atob(body), (char) => char.charCodeAt(0)) };
    this.images.set(data, file);
    return this.relative(file.path);
  }

  private key(page: Page, element: CanvasElement): string {
    return `${page.id}/${element.id}`;
  }

  private idOf(element: CanvasElement): string {
    return this.ids.get(this.key(this.page, element)) ?? '';
  }

  private note(code: SiteNoteCode, element: CanvasElement | null): void {
    this.notes.push({ code, pageId: this.page.id, elementId: element?.id ?? null, name: element ? element.name.trim() || element.text.trim().slice(0, 40) || element.component : this.page.name });
  }

  private fontStack(font: string): string {
    const fallback = `${this.rtl ? '"Noto Sans Arabic","Segoe UI",Tahoma,' : ''}system-ui,sans-serif`;
    return isSafeFont(font) ? `"${font}",${fallback}` : fallback;
  }

  private fontLink(): string {
    const { heading, body } = this.project.tokens.fonts;
    const url = siteFontsUrl([heading, body]);
    return url ? `<link rel="stylesheet" href="${url.replace(/&/g, '&amp;')}">` : '';
  }

  private pageHtml(page: Page): string {
    this.page = page;
    this.dialogs = [];
    this.hasTitle = false;
    this.modalTargets = new Set(
      page.elements.flatMap((element) => (element.behavior.click.action === 'openModal' ? [findByIntent(page, element, element.behavior.click.target, 'modal')?.id ?? ''] : [])),
    );
    const roots = siteTree(page, this.project.siteDirection);
    const isStickyNav = ({ element }: SiteNode) => element.component === 'navbar' && STICKY.test(element.behavior.notes) && VIEWPORTS.every((viewport) => (element.frames[viewport]?.y ?? 0) <= 4);
    const sticky = roots.find(isStickyNav);
    const isModal = ({ element }: SiteNode) => element.component === 'modal';
    const stickyHtml = sticky ? this.elementHtml(sticky, PAGE_ORIGIN, false, true) : '';
    const inPage = roots.filter((node) => !isModal(node));
    const content = inPage.filter((node) => node !== sticky).map((node) => this.elementHtml(node, PAGE_ORIGIN, false)).join('\n');
    for (const node of roots.filter(isModal)) this.dialogs.push(this.modalHtml(node));
    if (page.elements.some((element) => element.behavior.click.action === 'submit')) this.note('formsDemo', null);

    const id = `p${this.project.pages.indexOf(page) + 1}`;
    for (const viewport of VIEWPORTS) this.css[viewport].push(`#${id} .stage{height:${units(this.contentHeight(page, inPage, viewport))}}`);
    const isShown = this.folders !== null || page === this.project.pages[0];
    return [
      `<div class="page" id="${id}" data-route="${escapeHtml(page.path)}" data-title="${escapeHtml(this.titleOf(page))}" data-description="${escapeHtml(this.descriptionOf(page))}"${isShown ? '' : ' hidden'}>`,
      stickyHtml,
      `<main class="stage">\n${content}\n</main>`,
      ...this.dialogs,
      '</div>',
    ]
      .filter(Boolean)
      .join('\n');
  }

  private contentHeight(page: Page, nodes: SiteNode[], viewport: Viewport): number {
    const bottoms = (list: SiteNode[]): number[] =>
      list.flatMap(({ element, children }) => {
        const frame = element.frames[viewport];
        return [...(frame ? [frame.y + frame.height] : []), ...bottoms(children)];
      });
    const all = bottoms(nodes);
    return all.length ? Math.max(...all) : page.canvasHeight[viewport];
  }

  private place(element: CanvasElement, parent: Origins, sticky: boolean): Origins {
    const id = this.idOf(element);
    const own = {} as Origins;
    for (const viewport of VIEWPORTS) {
      const frame = element.frames[viewport] ?? (element.component === 'modal' ? (element.frames.desktop ?? element.frames.mobile) : null);
      if (!frame) {
        // Children keep their place on this screen size because the wrapper leaves no box.
        own[viewport] = parent[viewport];
        this.css[viewport].push(`#${id}{display:contents}#${id}>:not(.el){display:none}`);
        continue;
      }
      const bleed = isBleed(frame, viewport) && element.shape !== 'text';
      own[viewport] = { gaps: bleed ? -1 : 0, x: bleed ? 0 : frame.x, y: frame.y };
      const gaps = own[viewport].gaps - parent[viewport].gaps;
      const left = `calc(${gaps}*var(--gap) + ${units(own[viewport].x - parent[viewport].x)})`;
      const position = sticky ? `width:100%;margin-bottom:calc(-1*${units(frame.height)})` : `left:${left};top:${units(frame.y - parent[viewport].y)};width:${bleed ? '100cqw' : units(frame.width)}`;
      const fontSize = fontSizeFor(element.style, viewport);
      // The other screen size may have hidden the box, so display is restored here.
      const display = element.frames.desktop ? '' : `display:${this.displayOf(element)};`;
      this.css[viewport].push(
        `#${id}{${viewport === 'mobile' ? display : ''}${position};height:${units(Math.max(frame.height, 1))};font-size:max(11px,${units(fontSize)});--bleed:${bleed ? 1 : 0}}`,
      );
    }
    return own;
  }

  private displayOf(element: CanvasElement): string {
    return element.shape === 'text' || element.component === 'input' ? 'block' : 'flex';
  }

  private look(element: CanvasElement): void {
    const { style, shape, behavior, component } = element;
    const visible = (hex: string) => withOpacity(hex, style.opacity);
    const align = textAlignOf(element, this.project.siteDirection);
    const rules = [
      `color:${shape === 'text' ? visible(style.textColor) : style.textColor}`,
      `z-index:${this.page.elements.indexOf(element) + 1}`,
      `font-weight:${fontWeightOf(style)}`,
      `line-height:${style.lineHeight}`,
      `text-align:${align}`,
    ];
    if (shape === 'rect') rules.push(`border-radius:${style.radius}px`);
    if (shape === 'image') rules.push(`border-radius:${style.radius}px`);
    if (shape === 'rect' && style.fill) rules.push(`background-color:${visible(style.fill)}`);
    if (shape === 'rect' && style.fill && style.gradient) rules.push(`background:linear-gradient(${style.gradient.angle}deg,${visible(style.fill)},${visible(style.gradient.to)})`);
    if (shape === 'rect' && style.stroke) rules.push(component === 'input' ? `--line:${visible(style.stroke)}` : `border:1px solid ${visible(style.stroke)}`);
    if (shape === 'line') rules.push(`background-color:${visible(style.stroke ?? this.project.tokens.colors.muted)}`);
    if (shape === 'image' && style.opacity < 100) rules.push(`--picture:${style.opacity / 100}`);
    const shadow = shape === 'rect' || shape === 'image' ? shadowOf(style) : null;
    if (shadow) rules.push(`box-shadow:0 ${units(shadow.y)} ${units(shadow.blur)} ${shadow.color}`);
    const motion = motionName(behavior.animation.type, this.rtl);
    if (motion) rules.push(`--motion:${motion}`, `--time:${behavior.animation.durationMs}ms`, `--curve:${CURVES[behavior.animation.easing]}`);
    this.css.desktop.push(`#${this.idOf(element)}{${rules.join(';')}}`);
  }

  private elementHtml(node: SiteNode, parent: Origins, insideControl: boolean, sticky = false): string {
    const { element } = node;
    this.look(element);
    const origins = this.place(element, parent, sticky);
    const action = this.actionAttributes(element);
    const isField = element.component === 'input';
    const reveals = this.revealsOthers(element);
    if (reveals) action.attributes.push('data-reveals');
    const interactive = !isField && (Boolean(action.act) || reveals || element.component === 'button');
    const { tag, attributes } = this.tagFor(element, action, interactive, insideControl);

    const classes = ['el', `s-${element.shape}`, `c-${element.component}`];
    if (element.behavior.hover.effect !== 'none') classes.push(`h-${element.behavior.hover.effect}`);
    if (element.style.fontSize >= HEADING_SIZE || element.component === 'heading') classes.push('is-heading');
    if (sticky) classes.push('is-sticky');

    const children = node.children.map((child) => this.elementHtml(child, origins, insideControl || interactive)).join('\n');
    const all = [`id="${this.idOf(element)}"`, `class="${classes.join(' ')}"`, ...attributes, ...this.appearAttributes(element)].join(' ');
    return `<${tag} ${all}>${this.content(element)}${children}</${tag}>`;
  }

  private tagFor(element: CanvasElement, action: SiteAction, interactive: boolean, insideControl: boolean) {
    const attributes = [...action.attributes];
    if (element.behavior.click.effect !== 'none') attributes.push(`data-effect="${element.behavior.click.effect}"`);
    if (interactive) {
      const label = element.text.trim() ? '' : element.name.trim();
      if (label) attributes.push(`aria-label="${escapeHtml(label)}"`);
      // HTML forbids a control inside a control, so an inner one is a plain clickable box.
      if (insideControl) return { tag: 'div', attributes };
      if (action.act === 'route') return { tag: 'a', attributes: [...attributes, `href="${escapeHtml(this.pageLink(this.targetOf(element)).href)}"`] };
      if (action.act === 'link') return { tag: 'a', attributes: [...attributes, `href="${escapeHtml(externalUrl(element.behavior.click.target) ?? '')}"`, 'target="_blank"', 'rel="noopener noreferrer"'] };
      if (element.component === 'button' || element.shape === 'text') return { tag: 'button', attributes: [...attributes, 'type="button"'] };
      // Cards and sections can hold blocks that are not allowed inside a button.
      return { tag: 'div', attributes: [...attributes, 'role="button"', 'tabindex="0"'] };
    }
    const tags: Partial<Record<CanvasElement['component'], string>> = { navbar: 'header', footer: 'footer', hero: 'section', section: 'section', card: 'article' };
    return { tag: element.shape === 'rect' ? (tags[element.component] ?? 'div') : 'div', attributes };
  }

  private targetOf(element: CanvasElement): Page | undefined {
    return this.project.pages.find((page) => page.id === element.behavior.click.targetPageId);
  }

  private actionAttributes(element: CanvasElement): SiteAction {
    const { action, target, targetPageId } = element.behavior.click;
    const none: SiteAction = { act: '', attributes: [] };
    const act = (name: string, extra: string[] = []): SiteAction => ({ act: name, attributes: [`data-act="${name}"`, ...extra] });
    const matched = () => findByIntent(this.page, element, target, null);
    switch (action) {
      case 'none':
        return none;
      case 'navigate':
        if (!this.project.pages.some((page) => page.id === targetPageId)) {
          this.note('targetMissing', element);
          return none;
        }
        return act('route', [`data-href="${escapeHtml(this.pageLink(this.targetOf(element)).go)}"`]);
      case 'openModal': {
        const modal = findByIntent(this.page, element, target, 'modal');
        if (modal) return act('modal', [`data-to="d-${this.idOf(modal)}"`, 'aria-haspopup="dialog"']);
        const id = `d-text-${this.idOf(element)}`;
        this.dialogs.push(this.dialogHtml(id, `<div class="dialog-text"><p class="t">${escapeHtml(target.trim() || element.text.trim() || element.name)}</p></div>`));
        return act('modal', [`data-to="${id}"`, 'aria-haspopup="dialog"']);
      }
      case 'toggle': {
        const found = matched();
        return act('toggle', found ? [`data-to="${this.idOf(found)}"`, `aria-expanded="${found.behavior.appear.trigger !== 'onEvent'}"`] : ['aria-pressed="false"']);
      }
      case 'scrollTo': {
        const found = matched();
        if (!found) this.note('targetMissing', element);
        return found ? act('scroll', [`data-to="${this.idOf(found)}"`]) : none;
      }
      case 'submit':
        return act('submit');
      case 'externalLink': {
        const url = externalUrl(target);
        if (!url) this.note('linkInvalid', element);
        return url ? act('link', [`data-href="${escapeHtml(url)}"`]) : none;
      }
    }
  }

  private appearAttributes(element: CanvasElement): string[] {
    const { appear, animation } = element.behavior;
    // A modal is shown by its trigger, whatever its own appearance says.
    if (element.component === 'modal') return [];
    const motion = animation.type !== 'none' ? ['data-motion="1"'] : [];
    switch (appear.trigger) {
      case 'immediate':
        return motion.length ? ['data-appear="load"', ...motion] : [];
      case 'scrollIntoView':
        return ['data-appear="scroll"', ...motion];
      case 'afterDelay':
        return ['data-appear="delay"', `data-delay="${appear.delayMs}"`, ...motion];
      case 'onEvent': {
        const toggled = this.page.elements.some((other) => other !== element && ['toggle', 'openModal'].includes(other.behavior.click.action) && findByIntent(this.page, other, other.behavior.click.target, null) === element);
        const triggers = this.page.elements.filter((other) => other !== element && [other.name, other.text].some((label) => label.trim().length > 1 && sameName(appear.event, label)));
        if (!toggled && triggers.length === 0) {
          this.note('eventUnresolved', element);
          return motion.length ? ['data-appear="load"', ...motion] : [];
        }
        return ['data-appear="event"', ...(toggled ? [] : [`data-reveal-by="${triggers.map((other) => this.idOf(other)).join(' ')}"`]), ...motion];
      }
    }
  }

  private content(element: CanvasElement): string {
    const text = element.text.trim();
    const tip = element.behavior.hover.effect === 'showTooltip' ? `<span class="tip" role="tooltip">${escapeHtml(element.behavior.hover.note.trim() || element.name)}</span>` : '';
    if (element.shape === 'image') return `${element.imageData ? `<img src="${this.imageSource(element.imageData)}" alt="${escapeHtml(element.name)}">` : `<div class="art" role="img" aria-label="${escapeHtml(element.name)}"></div>`}${tip}`;
    if (element.component === 'input') return this.fieldHtml(element);
    if (element.component === 'navbar' && text) return this.navHtml(text);
    return this.textHtml(element, text) + tip;
  }

  private revealsOthers(element: CanvasElement): boolean {
    return this.page.elements.some((other) => other !== element && other.behavior.appear.trigger === 'onEvent' && [element.name, element.text].some((label) => label.trim().length > 1 && sameName(other.behavior.appear.event, label)));
  }

  private textHtml(element: CanvasElement, text: string): string {
    if (!text) return '';
    if (element.component === 'list') {
      const items = text.split(/\n|\s·\s/).filter((item) => item.trim());
      return `<ul class="t">${items.map((item) => `<li>${escapeHtml(item.trim())}</li>`).join('')}</ul>`;
    }
    const isControl = element.component === 'button' || element.behavior.click.action !== 'none';
    let tag = isControl ? 'span' : 'p';
    if (!isControl && element.component === 'heading') {
      tag = this.hasTitle ? 'h2' : 'h1';
      this.hasTitle = true;
    }
    return `<${tag} class="t" dir="auto">${escapeHtml(text)}</${tag}>`;
  }

  private navHtml(text: string): string {
    const parts = menuLabels(text);
    const [brand = '', ...links] = parts;
    const items = links.map((label) => {
      const page = menuPage(this.project, label);
      if (page) return this.menuLink(page, label);
      const section = this.page.elements.find((candidate) => candidate.component !== 'navbar' && candidate.name.trim() && sameName(candidate.name, label));
      if (section) return `<a href="#${escapeHtml(this.page.path)}" data-act="scroll" data-to="${this.idOf(section)}">${escapeHtml(label)}</a>`;
      return `<span>${escapeHtml(label)}</span>`;
    });
    const menu = links.length ? `<button type="button" class="menu-button" data-act="menu" aria-expanded="false" aria-label="${this.words.menu}">☰</button><nav class="links">${items.join('')}</nav>` : '';
    return `${this.menuLink(this.project.pages[0], brand, 'brand')}${menu}`;
  }

  private menuLink(page: Page | undefined, label: string, className = ''): string {
    const { href, go } = this.pageLink(page);
    return `<a${className ? ` class="${className}"` : ''} href="${escapeHtml(href)}" data-act="route" data-href="${escapeHtml(go)}">${escapeHtml(label)}</a>`;
  }

  private fieldHtml(element: CanvasElement): string {
    const id = this.idOf(element);
    const label = element.name.trim() || element.text.trim();
    const about = `${element.name} ${element.text}`.toLowerCase();
    const type = /e-?mail|بريد|إيميل|ايميل/.test(about) ? 'email' : /phone|mobile|جوال|هاتف|رقم/.test(about) ? 'tel' : 'text';
    const tall = (element.frames.desktop ?? element.frames.mobile)?.height ?? 0;
    const shared = `id="${id}-field" name="${id}" placeholder="${escapeHtml(element.text.trim())}" aria-describedby="${id}-note" required${element.behavior.states.error.trim() ? ` data-error="${escapeHtml(element.behavior.states.error.trim())}"` : ''}`;
    return `<label class="sr" for="${id}-field">${escapeHtml(label)}</label>${tall > 90 ? `<textarea ${shared}></textarea>` : `<input type="${type}" ${shared}>`}<span class="field-note" id="${id}-note" role="alert"></span>`;
  }

  private modalHtml(node: SiteNode): string {
    const { element } = node;
    if (!this.modalTargets.has(element.id)) this.note('modalUnreachable', element);
    const html = this.elementHtml(node, PAGE_ORIGIN, false).replace('class="el ', 'class="dialog-body el ');
    return this.dialogHtml(`d-${this.idOf(element)}`, html);
  }

  private dialogHtml(id: string, content: string): string {
    return `<dialog id="${id}"><button type="button" class="dialog-close" data-act="close" aria-label="${this.words.close}">×</button>${content}</dialog>`;
  }
}

// Turns a project into one self-contained page that runs every behavior the
// designer set. It is deterministic: no model, key or network is involved.
export function compileSite(project: Project, { bridge = false }: { bridge?: boolean } = {}): CompiledSite {
  const compiler = new SiteCompiler(project);
  return { html: compiler.compile(bridge), notes: compiler.notes };
}

// Two pages may share an address in the design, but not a folder on disk.
function pageFolders(project: Project): Map<Page, string> {
  const home = project.pages.find((page) => page.path === '/') ?? project.pages[0];
  const taken = new Set(['', 'assets/']);
  return new Map(
    project.pages.map((page): [Page, string] => {
      if (page === home) return [page, ''];
      const base = page.path.split('/').filter(Boolean).join('/') || 'page';
      let folder = `${base}/`;
      // Compared in lower case, since Windows and macOS do not tell the two apart.
      for (let index = 2; taken.has(folder.toLowerCase()); index += 1) folder = `${base}-${index}/`;
      taken.add(folder.toLowerCase());
      return [page, folder];
    }),
  );
}

// The same site as separate files, ready for any static host.
export function compileSiteFiles(project: Project): SiteFile[] {
  return new SiteCompiler(project, pageFolders(project)).compileFiles();
}
