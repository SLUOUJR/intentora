import { createPage, slugify } from '../../model/factory';
import { arrangeMobile } from '../../model/responsive';
import type { CanvasElement, Page, Project } from '../../model/schema';
import { normalizeName, sameName } from '../../site/targets';
import type { AssistantAction, PageContent } from './actions';
import { moveBlock, pageBlocks, removeBlock } from './arrange';
import { siteWords, type SiteLocale } from './content';
import { addToMenus, linkIdleButtons, removeFromMenus, repairProject } from './repair';
import { fitCanvas, insertSection, siteLocale } from './sections';
import { MOOD_THEMES, applyColors, completeColors, readableOn } from './themes';

export type OpenTarget = Extract<AssistantAction, { type: 'open' }>['what'];

export interface ActionResult {
  type: AssistantAction['type'];
  ok: boolean;
  // Name of the page, section or element, and how many things changed.
  name: string;
  count: number;
  left?: number;
}

export interface AssistantContext {
  activePageId: string;
  selectedIds: string[];
}

export interface AppliedActions {
  results: ActionResult[];
  activePageId: string;
  selectedIds: string[];
  open: OpenTarget | null;
}

const GROUPS: Record<string, (element: CanvasElement) => boolean> = {
  buttons: (element) => element.component === 'button',
  headings: (element) => element.component === 'heading',
  texts: (element) => element.component === 'paragraph',
  cards: (element) => element.component === 'card',
  images: (element) => element.shape === 'image',
  sections: (element) => element.component === 'section' || element.component === 'hero',
};

export function resolveTarget(page: Page, target: string, selectedIds: string[]): CanvasElement[] {
  const wanted = normalizeName(target);
  if (wanted === 'selected') return page.elements.filter((element) => selectedIds.includes(element.id));
  const group = GROUPS[wanted];
  if (group) return page.elements.filter(group);
  const exact = page.elements.find((element) => normalizeName(element.name) === wanted) ?? page.elements.find((element) => normalizeName(element.text) === wanted);
  const component = page.elements.find((element) => element.component === wanted);
  const partial = page.elements.find((element) => element.name.trim() && sameName(element.name, target)) ?? page.elements.find((element) => element.text.trim() && sameName(element.text, target));
  const found = exact ?? component ?? partial;
  return found ? [found] : [];
}

function uniquePath(project: Project, name: string): string {
  const base = slugify(name);
  const taken = new Set(project.pages.map((page) => page.path));
  let path = base;
  for (let index = 2; taken.has(path); index += 1) path = `${base}-${index}`;
  return path;
}

function fillPage(project: Project, page: Page, content: Pick<PageContent, 'purpose' | 'sections'>): void {
  if (content.purpose) page.purpose = content.purpose;
  for (const section of content.sections) insertSection(project, page, section);
}

function setLanguage(project: Project, language: SiteLocale): void {
  project.siteLanguage = language;
  project.siteDirection = language === 'ar' ? 'rtl' : 'ltr';
}

function setMood(project: Project, mood: keyof typeof MOOD_THEMES): void {
  const theme = MOOD_THEMES[mood];
  applyColors(project, theme.colors);
  project.tokens.fonts = { ...theme.fonts[siteLocale(project)] };
  setRadius(project, theme.radius);
}

function setRadius(project: Project, radius: number): void {
  const previous = project.tokens.radius;
  project.tokens.radius = radius;
  for (const page of project.pages) for (const { style } of page.elements) if (style.radius === previous) style.radius = radius;
}

function animate(page: Page, style: 'none' | 'subtle' | 'lively'): number {
  let count = 0;
  for (const element of page.elements) {
    const { behavior, component } = element;
    const moves = component === 'card' || component === 'heading' || component === 'image' || component === 'hero';
    if (style === 'none') {
      behavior.animation.type = 'none';
      if (behavior.appear.trigger === 'scrollIntoView') behavior.appear.trigger = 'immediate';
    } else if (component === 'button') {
      behavior.hover.effect = style === 'lively' ? 'scale' : 'lift';
      behavior.click.effect = 'ripple';
    } else if (moves && behavior.appear.trigger !== 'onEvent' && behavior.appear.trigger !== 'afterDelay') {
      if (component !== 'hero') behavior.appear.trigger = 'scrollIntoView';
      const entrance = component === 'card' ? 'bounce' : component === 'image' ? 'scale' : 'slideFromStart';
      behavior.animation = style === 'lively' ? { type: component === 'hero' ? 'fade' : entrance, durationMs: 700, easing: 'spring' } : { type: component === 'hero' ? 'fade' : 'slideUp', durationMs: 450, easing: 'easeOut' };
      if (component === 'card') behavior.hover.effect = style === 'lively' ? 'glow' : 'lift';
    } else continue;
    count += 1;
  }
  return count;
}

class ActionRunner {
  activePageId: string;
  selectedIds: string[];
  open: OpenTarget | null = null;

  constructor(
    private readonly project: Project,
    context: AssistantContext,
  ) {
    this.activePageId = context.activePageId;
    this.selectedIds = context.selectedIds;
  }

  private get page(): Page {
    const page = this.project.pages.find((candidate) => candidate.id === this.activePageId) ?? this.project.pages[0];
    if (!page) throw new Error('Project has no pages');
    return page;
  }

  private findPage(name: string): Page | undefined {
    return this.project.pages.find((page) => normalizeName(page.name) === normalizeName(name)) ?? this.project.pages.find((page) => sameName(page.name, name));
  }

  private show(page: Page, selected: string[] = []): void {
    this.activePageId = page.id;
    this.selectedIds = selected;
  }

  run(action: AssistantAction): ActionResult {
    const done = (name = '', count = 1, left?: number): ActionResult => ({ type: action.type, ok: count > 0, name, count, ...(left === undefined ? {} : { left }) });
    const { project } = this;
    switch (action.type) {
      case 'buildSite':
        return done(action.name, this.buildSite(action));
      case 'addPage': {
        if (project.pages.length >= 100) return done(action.name, 0);
        const page = createPage(action.name, uniquePath(project, action.name));
        const template = this.page;
        project.pages.push(page);
        addToMenus(project, page);
        const sections = action.sections ?? [];
        const kinds = new Set(sections.map((section) => section.kind));
        const hasMenu = template.elements.some((element) => element.component === 'navbar');
        fillPage(project, page, {
          purpose: action.purpose,
          sections: [...(hasMenu && !kinds.has('navbar') ? [{ kind: 'navbar' as const }] : []), ...sections, ...(hasMenu && !kinds.has('footer') ? [{ kind: 'footer' as const }] : [])],
        });
        this.show(page);
        return done(action.name);
      }
      case 'removePage': {
        const page = this.findPage(action.page);
        if (!page || project.pages.length <= 1) return done(action.page, 0);
        project.pages = project.pages.filter((candidate) => candidate !== page);
        removeFromMenus(project, page.name);
        for (const { elements } of project.pages) {
          for (const { behavior } of elements) if (behavior.click.targetPageId === page.id) Object.assign(behavior.click, { action: 'none', targetPageId: null });
        }
        if (this.activePageId === page.id && project.pages[0]) this.show(project.pages[0]);
        return done(page.name);
      }
      case 'addSection': {
        const page = action.page ? this.findPage(action.page) : this.page;
        if (!page) return done(action.page, 0);
        const root = insertSection(project, page, action.section);
        if (!root) return done(action.section.kind, 0);
        this.show(page, [root.id]);
        return done(root.name);
      }
      case 'moveSection': {
        const block = this.blockFor(action.section);
        return done(block?.root.name || action.section, block && moveBlock(this.page, block, action.direction) ? 1 : 0);
      }
      case 'removeElement':
        return this.removeElement(action.target, done);
      case 'editElement': {
        const elements = resolveTarget(this.page, action.target, this.selectedIds);
        for (const element of elements) {
          if (action.text !== undefined) element.text = action.text;
          if (action.name !== undefined) element.name = action.name;
          if (action.fill) {
            element.style.fill = action.fill;
            if (!action.textColor) element.style.textColor = readableOn(action.fill, [element.style.textColor, '#ffffff', '#111114']);
          }
          if (action.textColor) element.style.textColor = action.textColor;
          if (action.scaleText) {
            const scale = action.scaleText;
            const resize = (size: number) => Math.min(400, Math.max(6, Math.round(size * scale)));
            element.style.fontSize = resize(element.style.fontSize);
            if (element.style.mobileFontSize !== null) element.style.mobileFontSize = resize(element.style.mobileFontSize);
          }
        }
        return done(elements.length === 1 ? (elements[0]?.name ?? '') : action.target, elements.length);
      }
      case 'setBehavior':
        return this.setBehavior(action, done);
      case 'setTheme': {
        if (action.mood) setMood(project, action.mood);
        const { primary, accent, background, text } = action;
        if (primary || accent || background || text) {
          applyColors(project, completeColors(project.tokens.colors, { ...(primary && { primary }), ...(accent && { accent }), ...(background && { background }), ...(text && { text }) }));
        }
        if (action.radius !== undefined) setRadius(project, action.radius);
        if (action.font) project.tokens.fonts = { heading: action.font, body: action.font };
        return done(action.mood ?? '');
      }
      case 'setSite':
        if (action.name) {
          const previous = project.name;
          project.name = action.name;
          for (const page of project.pages) for (const element of page.elements) if (element.component === 'navbar' && element.text.startsWith(previous)) element.text = action.name + element.text.slice(previous.length);
        }
        if (action.description !== undefined) project.description = action.description;
        if (action.language) setLanguage(project, action.language);
        return done(action.name ?? '');
      case 'animatePage': {
        const pages = action.wholeSite ? project.pages : [this.page];
        return done(this.page.name, pages.reduce((total, page) => total + animate(page, action.style), 0));
      }
      case 'arrangeMobile': {
        const pages = action.wholeSite ? project.pages : [this.page];
        for (const page of pages) {
          page.mobileLayout = 'auto';
          arrangeMobile(page, project.siteDirection);
        }
        return done(this.page.name, pages.reduce((total, page) => total + page.elements.length, 0));
      }
      case 'fixIssues': {
        const { fixed, left } = repairProject(project);
        return { type: action.type, ok: true, name: '', count: fixed, left };
      }
      case 'open':
        this.open = action.what;
        return done(action.what);
    }
  }

  private buildSite(action: Extract<AssistantAction, { type: 'buildSite' }>): number {
    const { project } = this;
    project.name = action.name;
    project.description = action.description ?? '';
    if (action.language) setLanguage(project, action.language);
    if (action.mood) setMood(project, action.mood);
    project.pages = [];
    // Pages exist before their content so every menu can list all of them.
    for (const [index, plan] of action.pages.entries()) {
      const page = createPage(plan.name || siteWords(siteLocale(project)).home, index === 0 ? '/' : uniquePath(project, plan.name));
      project.pages.push(page);
    }
    for (const [index, plan] of action.pages.entries()) {
      const page = project.pages[index];
      if (page) fillPage(project, page, plan);
    }
    linkIdleButtons(project);
    if (project.pages[0]) this.show(project.pages[0]);
    return project.pages.length;
  }

  private blockFor(target: string) {
    const ids = new Set(resolveTarget(this.page, target, this.selectedIds).map((element) => element.id));
    return pageBlocks(this.page).find((block) => [...ids].some((id) => block.members.has(id)));
  }

  private removeElement(target: string, done: (name?: string, count?: number) => ActionResult): ActionResult {
    const { page } = this;
    const elements = resolveTarget(page, target, this.selectedIds);
    const [first] = elements;
    if (!first) return done(target, 0);
    const block = elements.length === 1 ? pageBlocks(page).find(({ root }) => root === first) : undefined;
    if (block) removeBlock(page, block);
    else {
      page.elements = page.elements.filter((element) => !elements.includes(element));
      fitCanvas(page);
    }
    this.selectedIds = [];
    return done(elements.length === 1 ? first.name || first.text : target, elements.length);
  }

  private setBehavior(action: Extract<AssistantAction, { type: 'setBehavior' }>, done: (name?: string, count?: number) => ActionResult): ActionResult {
    const elements = resolveTarget((action.page ? this.findPage(action.page) : undefined) ?? this.page, action.target, this.selectedIds);
    for (const { behavior } of elements) {
      if (action.appear) behavior.appear.trigger = action.appear;
      if (action.delayMs !== undefined) behavior.appear.delayMs = action.delayMs;
      if (action.animation) behavior.animation.type = action.animation;
      if (action.durationMs !== undefined) behavior.animation.durationMs = action.durationMs;
      if (action.easing) behavior.animation.easing = action.easing;
      if (action.hover) behavior.hover.effect = action.hover;
      if (action.clickEffect) behavior.click.effect = action.clickEffect;
      if (action.click) {
        const page = action.click === 'navigate' ? this.findPage(action.clickTarget ?? '') : undefined;
        // Going nowhere is worse than keeping the old behavior.
        if (action.click === 'navigate' && !page) return done(action.clickTarget ?? '', 0);
        behavior.click.action = action.click;
        behavior.click.targetPageId = page?.id ?? null;
        behavior.click.target = page ? '' : (action.clickTarget ?? '');
      }
    }
    return done(elements.length === 1 ? (elements[0]?.name ?? '') : action.target, elements.length);
  }
}

// Mutates the given draft. The caller runs it inside one store edit, so a whole
// request is a single undo step.
export function applyActions(draft: Project, actions: AssistantAction[], context: AssistantContext): AppliedActions {
  const runner = new ActionRunner(draft, context);
  const results = actions.map((action) => runner.run(action));
  return { results, activePageId: runner.activePageId, selectedIds: runner.selectedIds, open: runner.open };
}
