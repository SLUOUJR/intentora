import { VIEWPORT_WIDTH, type CanvasElement, type Page, type Project } from '../../model/schema';
import { checkProject, contrastRatio } from '../../quality/check';
import { menuLabels, sameName } from '../../site/targets';
import { siteLocale } from './sections';
import { readableOn } from './themes';

const MIN_TAP = 44;

const STATE_TEXT = {
  en: { error: 'Check this field and try again.', empty: 'Nothing here yet.', loading: 'Loading…' },
  ar: { error: 'تحقق من هذا الحقل وحاول مرة أخرى.', empty: 'لا يوجد شيء هنا بعد.', loading: 'جارٍ التحميل…' },
};

const CONTACT = /contact|touch|book|تواصل|اتصل|احجز/i;

// Gives idle buttons the most likely destination: a page with a matching name,
// then the contact form, then the next page.
export function linkIdleButtons(project: Project): number {
  let linked = 0;
  const hasForm = (page: Page) => page.elements.some((element) => element.component === 'input');
  const contactPage = project.pages.find((page) => CONTACT.test(page.name)) ?? project.pages.find(hasForm);
  for (const [index, page] of project.pages.entries()) {
    for (const element of page.elements) {
      const { click } = element.behavior;
      if (element.component !== 'button' || click.action !== 'none') continue;
      const named = project.pages.find((candidate) => candidate !== page && sameName(candidate.name, element.text || element.name));
      const destination = named ?? (contactPage !== page ? contactPage : undefined) ?? (hasForm(page) ? undefined : project.pages[index + 1] ?? (index > 0 ? project.pages[0] : undefined));
      if (destination) Object.assign(click, { action: 'navigate', targetPageId: destination.id });
      else if (hasForm(page)) click.action = 'submit';
      else continue;
      linked += 1;
    }
  }
  return linked;
}

export function addToMenus(project: Project, page: Page): boolean {
  let added = false;
  for (const { elements } of project.pages) {
    for (const element of elements) {
      if (element.component !== 'navbar') continue;
      const parts = menuLabels(element.text);
      if (parts.length > 7 || parts.slice(1).some((part) => sameName(part, page.name))) continue;
      element.text = [...(parts.length ? parts : [project.name]), page.name].join(' · ').slice(0, 4000);
      added = true;
    }
  }
  return added;
}

export function removeFromMenus(project: Project, pageName: string): void {
  for (const { elements } of project.pages) {
    for (const element of elements) {
      if (element.component !== 'navbar') continue;
      const [brand, ...links] = menuLabels(element.text);
      element.text = [brand, ...links.filter((link) => link !== pageName)].join(' · ');
    }
  }
}

function repairElement(project: Project, element: CanvasElement, code: string): void {
  const { behavior, style, frames } = element;
  const text = STATE_TEXT[siteLocale(project)];
  switch (code) {
    case 'navigateNoTarget': {
      const page = project.pages.find((candidate) => sameName(candidate.name, element.text || element.name)) ?? project.pages[0];
      if (page) behavior.click.targetPageId = page.id;
      break;
    }
    case 'insecureLink':
      behavior.click.target = behavior.click.target.trim().replace(/^http:/i, 'https:');
      break;
    case 'inputNoStates':
      behavior.states.error = text.error;
      break;
    case 'listNoStates':
      behavior.states.empty = text.empty;
      behavior.states.loading = text.loading;
      break;
    case 'lowContrast': {
      const { colors } = project.tokens;
      const behind = element.shape === 'rect' && style.fill ? style.fill : colors.background;
      const best = readableOn(behind, [colors.text, colors.background, '#ffffff', '#111114']);
      style.textColor = contrastRatio(colors.text, behind) >= 4.5 ? colors.text : best;
      break;
    }
    case 'offCanvas':
      for (const viewport of ['desktop', 'mobile'] as const) {
        const frame = frames[viewport];
        if (!frame) continue;
        frame.width = Math.min(frame.width, VIEWPORT_WIDTH[viewport]);
        frame.x = Math.min(Math.max(frame.x, 0), VIEWPORT_WIDTH[viewport] - frame.width);
      }
      break;
    case 'smallTapTarget':
      if (frames.mobile) {
        frames.mobile.width = Math.max(MIN_TAP, frames.mobile.width);
        frames.mobile.height = Math.max(MIN_TAP, frames.mobile.height);
        frames.mobile.x = Math.max(0, Math.min(frames.mobile.x, VIEWPORT_WIDTH.mobile - frames.mobile.width));
      }
      break;
    case 'longDelay':
      behavior.appear.delayMs = 4000;
      break;
    case 'eventNoDescription':
      behavior.appear.trigger = 'immediate';
      break;
  }
}

// Fixes every gap that has one safe answer. What is left needs the designer,
// such as naming an image or writing a page purpose.
export function repairProject(project: Project): { fixed: number; left: number } {
  const before = checkProject(project).length;
  linkIdleButtons(project);
  for (const finding of checkProject(project)) {
    const page = project.pages.find((candidate) => candidate.id === finding.pageId);
    if (!page) continue;
    if (finding.code === 'pageUnreachable') addToMenus(project, page);
    const element = page.elements.find((candidate) => candidate.id === finding.elementId);
    if (element) repairElement(project, element, finding.code);
  }
  const left = checkProject(project).length;
  return { fixed: Math.max(0, before - left), left };
}
