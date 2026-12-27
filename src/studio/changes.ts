import { VIEWPORTS, type CanvasElement, type Frame, type Page, type Project, type Viewport } from '../model/schema';
import { colorReference, describeBehavior, elementLabel } from '../prompt/describe';
import { elementDetail, houseRulesSection, pageSection, sketchLines } from '../prompt/generate';
import { describePlacement } from '../prompt/layout';
import { TARGET_PROFILES, type PromptTarget } from '../prompt/targets';

export interface ElementChange {
  kind: 'added' | 'removed' | 'changed';
  element: CanvasElement;
  lines: string[];
}

export interface PageChange {
  kind: 'added' | 'removed' | 'changed';
  page: Page;
  lines: string[];
  elements: ElementChange[];
}

export interface ProjectChanges {
  site: string[];
  pages: PageChange[];
}

const VIEWPORT_LABEL: Record<Viewport, string> = { desktop: 'Desktop', mobile: 'Mobile' };

function inline(text: string): string {
  return text.replace(/\s+/g, ' ').trim() || 'none';
}

function change(label: string, before: string, after: string): string[] {
  return before === after ? [] : [`${label}: from ${before} to ${after}.`];
}

function siteChanges(before: Project, after: Project): string[] {
  const colors = (Object.keys(after.tokens.colors) as (keyof Project['tokens']['colors'])[]).flatMap((name) =>
    change(`Token \`--color-${name}\``, `\`${before.tokens.colors[name]}\``, `\`${after.tokens.colors[name]}\``),
  );
  return [
    ...change('Site name', `“${inline(before.name)}”`, `“${inline(after.name)}”`),
    ...change('Site description', `“${inline(before.description)}”`, `“${inline(after.description)}”`),
    ...change('Site language', `\`${before.siteLanguage}\``, `\`${after.siteLanguage}\``),
    ...change('Text direction', `\`${before.siteDirection}\``, `\`${after.siteDirection}\``),
    ...colors,
    ...change('Heading font', `“${before.tokens.fonts.heading}”`, `“${after.tokens.fonts.heading}”`),
    ...change('Body font', `“${before.tokens.fonts.body}”`, `“${after.tokens.fonts.body}”`),
    ...change('Token `--radius`', `${before.tokens.radius}px`, `${after.tokens.radius}px`),
  ];
}

function sketchChanges(before: Page, after: Page, previous: Project, next: Project): string[] {
  const [old, current] = [sketchLines(before, previous), sketchLines(after, next)];
  return [
    ...old.filter((line) => !current.includes(line)).map((line) => `No longer in the hand-drawn explanation: ${line}`),
    ...current.filter((line) => !old.includes(line)).map((line) => `New in the hand-drawn explanation: ${line}`),
  ];
}

function frameText(frame: Frame): string {
  return `${Math.round(frame.width)}×${Math.round(frame.height)}px at x ${Math.round(frame.x)}, y ${Math.round(frame.y)}`;
}

function frameChange(viewport: Viewport, before: Frame | null, after: Frame | null): string[] {
  const label = VIEWPORT_LABEL[viewport];
  if (!before && !after) return [];
  if (before && !after) return [`${label}: now hidden.`];
  if (!before && after) return [`${label}: now visible, ${frameText(after)}.`];
  return before && after ? change(`${label} position and size`, frameText(before), frameText(after)) : [];
}

function isVerticalShift(before: Frame | null, after: Frame | null): boolean {
  return Boolean(before && after && before.y !== after.y && before.x === after.x && before.width === after.width && before.height === after.height);
}

// Inserting or resizing a section pushes everything below it by the same amount.
// That is one change to describe, not one per element.
function sharedShifts(before: Page, after: Page, viewport: Viewport): { lines: string[]; shifted: Set<string> } {
  const old = new Map(before.elements.map((element) => [element.id, element.frames[viewport]]));
  const groups = new Map<number, CanvasElement[]>();
  for (const element of after.elements) {
    const from = old.get(element.id) ?? null;
    const to = element.frames[viewport];
    if (!from || !to || !isVerticalShift(from, to)) continue;
    const distance = Math.round(to.y - from.y);
    groups.set(distance, [...(groups.get(distance) ?? []), element]);
  }
  const shared = [...groups].filter(([, elements]) => elements.length > 1);
  return {
    lines: shared.map(([distance, elements]) => `${VIEWPORT_LABEL[viewport]}: these move ${distance > 0 ? 'down' : 'up'} together by ${Math.abs(distance)}px, keeping their layout: ${elements.map(elementLabel).join(', ')}.`),
    shifted: new Set(shared.flatMap(([, elements]) => elements.map((element) => element.id))),
  };
}

function gradientText({ style }: CanvasElement, project: Project): string {
  return style.gradient ? `to ${colorReference(style.gradient.to, project.tokens) ?? 'none'} at ${style.gradient.angle}deg` : 'none';
}

function elementLines(before: CanvasElement, after: CanvasElement, previous: Project, next: Project, skip: (viewport: Viewport) => boolean, mobileType: boolean): string[] {
  const color = (hex: string | null, project: Project) => colorReference(hex, project.tokens) ?? 'none';
  const oldBehavior = describeBehavior(before, previous);
  const newBehavior = describeBehavior(after, next);
  return [
    ...change('Name', `“${inline(before.name)}”`, `“${inline(after.name)}”`),
    ...change('Component', before.component, after.component),
    ...change('Content', `“${inline(before.text)}”`, `“${inline(after.text)}”`),
    ...VIEWPORTS.flatMap((viewport) => (skip(viewport) ? [] : frameChange(viewport, before.frames[viewport], after.frames[viewport]))),
    ...change('Background', color(before.style.fill, previous), color(after.style.fill, next)),
    ...change('Border', color(before.style.stroke, previous), color(after.style.stroke, next)),
    ...change('Text color', color(before.style.textColor, previous), color(after.style.textColor, next)),
    ...change('Font size', `${before.style.fontSize}px`, `${after.style.fontSize}px`),
    ...(mobileType ? change('Mobile font size', `${before.style.mobileFontSize ?? before.style.fontSize}px`, `${after.style.mobileFontSize ?? after.style.fontSize}px`) : []),
    ...change('Gradient', gradientText(before, previous), gradientText(after, next)),
    ...change('Opacity', `${before.style.opacity}%`, `${after.style.opacity}%`),
    ...change('Shadow', before.style.shadow, after.style.shadow),
    ...change('Font weight', String(before.style.fontWeight ?? 'automatic'), String(after.style.fontWeight ?? 'automatic')),
    ...change('Text alignment', before.style.textAlign, after.style.textAlign),
    ...change('Line height', String(before.style.lineHeight), String(after.style.lineHeight)),
    ...change('Corner radius', `${before.style.radius}px`, `${after.style.radius}px`),
    ...(before.imageData === after.imageData ? [] : [after.imageData ? 'The image was replaced.' : 'The image was removed; use a placeholder.']),
    ...oldBehavior.filter((line) => !newBehavior.includes(line)).map((line) => `Remove behavior: ${line}`),
    ...newBehavior.filter((line) => !oldBehavior.includes(line)).map((line) => `Add behavior: ${line}`),
  ];
}

function addedLines(element: CanvasElement, project: Project): string[] {
  const placement = VIEWPORTS.flatMap((viewport) => {
    const frame = element.frames[viewport];
    return frame ? [`${VIEWPORT_LABEL[viewport]}: ${describePlacement(frame, viewport, project.siteDirection)}, ${frameText(frame)}`] : [`${VIEWPORT_LABEL[viewport]}: hidden`];
  });
  return [...placement, ...elementDetail(element, project), ...describeBehavior(element, project).map((line) => `Behavior: ${line}`)];
}

function pageElements(before: Page, after: Page, previous: Project, next: Project, shifted: Record<Viewport, Set<string>>): ElementChange[] {
  const automatic = after.mobileLayout === 'auto';
  const old = new Map(before.elements.map((element) => [element.id, element]));
  const kept = new Set(after.elements.map((element) => element.id));
  const current = after.elements.flatMap((element): ElementChange[] => {
    const match = old.get(element.id);
    if (!match) return [{ kind: 'added', element, lines: addedLines(element, next) }];
    // An automatic mobile layout is derived from desktop, so its frames are not edits.
    const skip = (viewport: Viewport) => shifted[viewport].has(element.id) || (automatic && viewport === 'mobile' && Boolean(match.frames.mobile) === Boolean(element.frames.mobile));
    const lines = elementLines(match, element, previous, next, skip, !automatic);
    return lines.length ? [{ kind: 'changed', element, lines }] : [];
  });
  const removed = before.elements.filter((element) => !kept.has(element.id)).map((element): ElementChange => ({ kind: 'removed', element, lines: [] }));
  return [...current, ...removed];
}

export function compareProjects(before: Project, after: Project): ProjectChanges {
  const old = new Map(before.pages.map((page) => [page.id, page]));
  const kept = new Set(after.pages.map((page) => page.id));
  const pages = after.pages.flatMap((page): PageChange[] => {
    const match = old.get(page.id);
    if (!match) return [{ kind: 'added', page, lines: [], elements: [] }];
    const desktop = sharedShifts(match, page, 'desktop');
    const mobile = page.mobileLayout === 'auto' ? { lines: [], shifted: new Set<string>() } : sharedShifts(match, page, 'mobile');
    const lines = [
      ...change('Page name', `“${inline(match.name)}”`, `“${inline(page.name)}”`),
      ...change('Route', `\`${match.path}\``, `\`${page.path}\``),
      ...change('Purpose', `“${inline(match.purpose)}”`, `“${inline(page.purpose)}”`),
      ...change('Search title', `“${inline(match.seo.title)}”`, `“${inline(page.seo.title)}”`),
      ...change('Search description', `“${inline(match.seo.description)}”`, `“${inline(page.seo.description)}”`),
      ...sketchChanges(match, page, before, after),
      ...desktop.lines,
      ...mobile.lines,
    ];
    const elements = pageElements(match, page, before, after, { desktop: desktop.shifted, mobile: mobile.shifted });
    return lines.length || elements.length ? [{ kind: 'changed', page, lines, elements }] : [];
  });
  const removed = before.pages.filter((page) => !kept.has(page.id)).map((page): PageChange => ({ kind: 'removed', page, lines: [], elements: [] }));
  return { site: siteChanges(before, after), pages: [...pages, ...removed] };
}

export function countChanges({ site, pages }: ProjectChanges): number {
  return site.length + pages.reduce((total, page) => total + (page.kind === 'changed' ? page.lines.length + page.elements.length : 1), 0);
}

const ELEMENT_VERB: Record<ElementChange['kind'], string> = { added: 'Add', removed: 'Remove', changed: 'Update' };

function pageChangeSection(entry: PageChange, project: Project): string {
  const { kind, page, lines, elements } = entry;
  if (kind === 'added') return `# New page\n\n${pageSection(page, project.pages.indexOf(page), project)}`;
  const title = `“${inline(page.name)}” (\`${page.path}\`)`;
  if (kind === 'removed') return `## Remove page ${title}\n\nDelete this route and every link that points to it.\n`;
  const items = elements.map((item) => [`- **${ELEMENT_VERB[item.kind]} ${elementLabel(item.element)}**`, ...item.lines.map((line) => `  - ${line}`)].join('\n'));
  return [`## Update page ${title}`, '', ...lines.map((line) => `- ${line}`), ...items, ''].join('\n');
}

// A follow-up prompt for a site that is already built: only what changed, so the
// builder edits the existing code instead of regenerating it.
export function generateChangePrompt(before: Project, after: Project, target: PromptTarget, houseRules = ''): string {
  const changes = compareProjects(before, after);
  return [
    `> The website “${inline(after.name)}” is already built from an earlier version of this Intentora specification. Update the existing ${TARGET_PROFILES[target].label} project with only the changes below.`,
    '',
    '## Rules',
    '',
    '- Edit the existing code. Do not regenerate pages or components that are not listed.',
    '- Keep everything not mentioned here exactly as it is: layout, copy, styles and behavior.',
    '- Positions are sketch coordinates on a 1440px desktop and a 390px mobile canvas. Translate them to the existing responsive layout, not to absolute positioning.',
    '- Unless a mobile change is listed, the mobile layout follows desktop: same order, stacked in one column.',
    '- If a listed “from” value does not match the current code, apply the “to” value and mention the difference.',
    '',
    ...[houseRulesSection(houseRules)].filter(Boolean),
    ...(changes.site.length ? ['## Site-wide changes', '', ...changes.site.map((line) => `- ${line}`), ''] : []),
    ...changes.pages.map((entry) => pageChangeSection(entry, after)),
    '## When done',
    '',
    `- Check every changed page at 390px and 1440px in \`dir="${after.siteDirection}"\`.`,
    '- List the files you changed and confirm nothing else was modified.',
    '',
  ].join('\n');
}
