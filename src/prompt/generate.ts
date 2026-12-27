import { translate } from '../i18n';
import { fontWeightOf } from '../model/appearance';
import { DEFAULT_LINE_HEIGHT, VIEWPORT_WIDTH, VIEWPORTS, type CanvasElement, type Page, type Project, type Shadow, type Viewport } from '../model/schema';
import { describeFact } from '../sketch/describe';
import { sketchPictures } from '../sketch/picture';
import { readSketch } from '../sketch/read';
import { colorReference, describeBehavior, elementLabel } from './describe';
import { buildLayoutTree, describePlacement, flattenTree, type LayoutNode } from './layout';
import { TARGET_PROFILES, type PromptTarget } from './targets';

export interface PromptPreferences {
  houseRules: string;
  flow: boolean;
  accessibility: boolean;
  checklist: boolean;
}

export interface PromptOptions {
  target: PromptTarget;
  pageIds: string[];
  preferences?: PromptPreferences;
}

const FULL_PROMPT: PromptPreferences = { houseRules: '', flow: true, accessibility: true, checklist: true };

const LANGUAGE_NAMES: Record<string, string> = { ar: 'Arabic', en: 'English', fr: 'French', es: 'Spanish', tr: 'Turkish', ur: 'Urdu' };

function languageName(code: string): string {
  return LANGUAGE_NAMES[code.toLowerCase()] ?? code;
}

function quote(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function bullets(lines: string[], indent = ''): string {
  return lines.map((line) => `${indent}- ${line}`).join('\n');
}

function projectSection(project: Project): string {
  const rtl = project.siteDirection === 'rtl';
  const lines = [
    `# ${quote(project.name)} — build specification`,
    '',
    ...(project.description.trim() ? [quote(project.description), ''] : []),
    '## Language and direction',
    '',
    bullets([
      `Site language: ${languageName(project.siteLanguage)} (\`lang="${project.siteLanguage}"\`).`,
      `Text direction: ${rtl ? 'right-to-left' : 'left-to-right'} (\`dir="${project.siteDirection}"\` on the html element).`,
      'Use logical CSS properties (margin-inline-start, padding-inline-end, inset-inline-start, text-align: start) so the layout mirrors correctly.',
      ...(rtl
        ? [
            '“Start” means the right side and “end” means the left side. Mirror directional icons (arrows, chevrons) and directional animations.',
            'Pick a font that renders Arabic well, and keep numerals and Latin words readable inside RTL text.',
          ]
        : []),
    ]),
    '',
  ];
  return lines.join('\n');
}

function tokensSection(project: Project): string {
  const { colors, fonts, radius } = project.tokens;
  const css = [
    ':root {',
    ...Object.entries(colors).map(([name, value]) => `  --color-${name}: ${value};`),
    `  --font-heading: "${fonts.heading}", system-ui, sans-serif;`,
    `  --font-body: "${fonts.body}", system-ui, sans-serif;`,
    `  --radius: ${radius}px;`,
    '}',
  ].join('\n');
  return ['## Design tokens', '', 'Use only these values for color, type and radius.', '', '```css', css, '```', ''].join('\n');
}

function siteMapSection(project: Project, pages: Page[]): string {
  const rows = pages.map((page, index) => `| ${index + 1} | ${quote(page.name)} | \`${page.path}\` | ${quote(page.purpose) || '—'} |`);
  return ['## Site map', '', '| # | Page | Route | Purpose |', '| --- | --- | --- | --- |', ...rows, ''].join('\n') + (pages.length < project.pages.length ? '\nOther routes exist in the project but are not part of this prompt.\n' : '');
}

function mermaidLabel(text: string): string {
  return quote(text).replace(/["[\]{}()<>|]/g, '').slice(0, 60) || 'Untitled';
}

// A Mermaid graph renders in most Markdown viewers and gives the builder the
// route structure at a glance.
function flowSection(pages: Page[]): string {
  const index = new Map(pages.map((page, position) => [page.id, `p${position + 1}`]));
  const edges = pages.flatMap((page) =>
    page.elements.flatMap((element) => {
      const target = element.behavior.click.action === 'navigate' ? element.behavior.click.targetPageId : null;
      const from = index.get(page.id);
      const to = target ? index.get(target) : undefined;
      return from && to ? [`  ${from} -->|"${mermaidLabel(element.name || element.text)}"| ${to}`] : [];
    }),
  );
  if (edges.length === 0) return '';
  const nodes = pages.map((page) => `  ${index.get(page.id) ?? ''}["${mermaidLabel(page.name)} ${page.path}"]`);
  return ['## Navigation flow', '', '```mermaid', 'flowchart LR', ...nodes, ...edges, '```', ''].join('\n');
}

const FULL_RADIUS = 999;
const SHADOW_TEXT: Record<Exclude<Shadow, 'none'>, string> = { soft: 'a soft drop shadow', strong: 'a deep drop shadow', glow: 'a glow in its own color' };

export function elementDetail(element: CanvasElement, project: Project): string[] {
  const details: string[] = [];
  if (element.text.trim()) details.push(`Content: “${quote(element.text)}”`);
  const fill = colorReference(element.style.fill, project.tokens);
  const isTextLike = element.shape === 'text';
  const style: string[] = [];
  const { gradient, opacity, shadow, textAlign, lineHeight, fontWeight } = element.style;
  if (fill && !isTextLike) style.push(gradient ? `background linear-gradient(${gradient.angle}deg, ${fill}, ${colorReference(gradient.to, project.tokens)})` : `background ${fill}`);
  if (opacity < 100) style.push(`${opacity}% opacity${isTextLike || element.shape === 'image' ? '' : ' on the background and border'}`);
  if (shadow !== 'none' && !isTextLike) style.push(SHADOW_TEXT[shadow]);
  if (element.text.trim()) {
    const mobile = element.style.mobileFontSize;
    style.push(`text ${colorReference(element.style.textColor, project.tokens)} at ~${element.style.fontSize}px${mobile !== null && mobile !== element.style.fontSize ? ` (~${mobile}px on mobile)` : ''}`);
    if (fontWeight !== null) style.push(`font weight ${fontWeightOf(element.style)}`);
    if (textAlign !== 'auto') style.push(`text aligned to the ${textAlign}`);
    if (lineHeight !== DEFAULT_LINE_HEIGHT) style.push(`line height ${lineHeight}`);
  }
  if (element.style.radius > 0 && !isTextLike) style.push(element.style.radius >= FULL_RADIUS ? 'fully rounded' : `radius ${element.style.radius}px`);
  if (style.length) details.push(`Style: ${style.join(', ')}`);
  if (element.shape === 'image') details.push('Image: use a placeholder with a descriptive alt text unless the asset is provided.');
  return details;
}

function structureLines(nodes: LayoutNode[], project: Project, viewport: Viewport, depth: number): string[] {
  return nodes.flatMap((node) => {
    const indent = '  '.repeat(depth);
    const head = `${indent}- **${elementLabel(node.element)}** — ${describePlacement(node.frame, viewport, project.siteDirection)}`;
    const details = [...elementDetail(node.element, project), ...describeBehavior(node.element, project).map((line) => `Behavior: ${line}`)];
    return [head, ...details.map((line) => `${indent}  - ${line}`), ...structureLines(node.children, project, viewport, depth + 1)];
  });
}

function responsiveDifferences(page: Page, project: Project): string[] {
  const lines: string[] = [];
  for (const element of page.elements) {
    const { desktop, mobile } = element.frames;
    if (desktop && !mobile) lines.push(`${elementLabel(element)} is hidden on mobile.`);
    if (mobile && !desktop) lines.push(`${elementLabel(element)} appears only on mobile.`);
  }
  const order = (viewport: Viewport) =>
    flattenTree(buildLayoutTree(page, viewport, project.siteDirection))
      .filter((node) => node.element.frames.desktop && node.element.frames.mobile)
      .map((node) => node.element.id);
  const desktopOrder = order('desktop');
  const mobileOrder = order('mobile');
  if (desktopOrder.join() !== mobileOrder.join()) {
    const byId = new Map(page.elements.map((element) => [element.id, element]));
    const sequence = mobileOrder.map((id) => {
      const element = byId.get(id);
      return element ? elementLabel(element) : '';
    });
    lines.push(`Mobile reading order differs from desktop: ${sequence.join(' → ')}.`);
  }
  for (const element of page.elements) {
    const { desktop, mobile } = element.frames;
    if (desktop && mobile && desktop.width < VIEWPORT_WIDTH.desktop * 0.9 && mobile.width >= (VIEWPORT_WIDTH.mobile - 32) * 0.98) lines.push(`${elementLabel(element)} spans the full width on mobile.`);
  }
  return lines;
}

function accessibilityLines(page: Page): string[] {
  const has = (component: CanvasElement['component']) => page.elements.some((element) => element.component === component);
  const hasMotion = page.elements.some((element) => element.behavior.animation.type !== 'none' || element.behavior.appear.trigger !== 'immediate');
  return [
    'Use semantic landmarks (header, nav, main, footer) and one h1 per page.',
    'On touch screens every control has a tap area of at least 44×44px, reaching past its drawn shape when that is smaller.',
    'All interactive elements are reachable by keyboard and show a visible focus ring.',
    ...(has('image') ? ['Images have meaningful alt text; decorative ones use alt="".'] : []),
    ...(has('input') ? ['Inputs have visible labels and announce errors with aria-describedby.'] : []),
    ...(has('modal') || page.elements.some((el) => el.behavior.click.action === 'openModal')
      ? ['Modals trap focus, close on Escape, and return focus to the trigger.']
      : []),
    ...(hasMotion ? ['Respect prefers-reduced-motion: replace movement with a simple fade or show content immediately.'] : []),
    'Text contrast meets WCAG AA against its background.',
  ];
}

export function sketchLines(page: Page, project: Project): string[] {
  return VIEWPORTS.flatMap((viewport) => readSketch(page, viewport, project.siteDirection).map((fact) => describeFact(fact, (key, params) => translate('en', key, params))));
}

function sketchSection(page: Page, project: Project): string[] {
  const lines = sketchLines(page, project);
  if (lines.length === 0) return [];
  const pictures = sketchPictures(project, [page.id]).map(({ fileName }) => `\`${fileName}\``);
  return [
    '### Hand-drawn explanation',
    '',
    `The designer drew over this page with a pen to explain how it works. Use it to understand flow and intent, and do not put the drawing on the site. If ${pictures.join(' or ')} is attached, it shows the original; read any handwriting there.`,
    '',
    bullets(lines),
    '',
  ];
}

function seoLines(page: Page): string[] {
  const { title, description } = page.seo;
  return [...(title.trim() ? [`Page title: “${quote(title)}”`] : []), ...(description.trim() ? [`Meta description, also used for shared links: “${quote(description)}”`] : [])];
}

export function houseRulesSection(houseRules: string): string {
  const rules = houseRules.trim();
  return rules ? `## House rules\n\nThe designer sets these for every project. They win over the defaults in this prompt.\n\n${rules}\n` : '';
}

export function pageSection(page: Page, index: number, project: Project, includeAccessibility = true): string {
  const parts = [`## Page ${index + 1}: ${quote(page.name)} (\`${page.path}\`)`, ''];
  if (page.purpose.trim()) parts.push(`**Purpose:** ${quote(page.purpose)}`, '');

  const tree = buildLayoutTree(page, 'desktop', project.siteDirection);
  parts.push(`### Structure (desktop, ${VIEWPORT_WIDTH.desktop}px, top to bottom)`, '');
  parts.push(tree.length ? structureLines(tree, project, 'desktop', 0).join('\n') : '- (No elements sketched yet.)', '');

  const differences = responsiveDifferences(page, project);
  parts.push(`### Desktop vs mobile (${VIEWPORT_WIDTH.mobile}px)`, '');
  parts.push(differences.length ? bullets(differences) : '- Same structure as desktop, stacked to a single column.', '');

  parts.push(...sketchSection(page, project));
  if (seoLines(page).length) parts.push('### Search and sharing', '', bullets(seoLines(page)), '');

  const links = page.elements.filter((element) => element.behavior.click.action === 'navigate' && element.behavior.click.targetPageId);
  if (links.length) {
    parts.push('### Navigation', '');
    parts.push(
      bullets(
        links.map((element) => {
          const target = project.pages.find((candidate) => candidate.id === element.behavior.click.targetPageId);
          return `${elementLabel(element)} → ${target ? `\`${target.path}\`` : 'unknown page'}`;
        }),
      ),
      '',
    );
  }

  if (includeAccessibility) parts.push('### Accessibility', '', bullets(accessibilityLines(page)), '');
  return parts.join('\n');
}

function checklistSection(project: Project, pages: Page[]): string {
  const items: string[] = [];
  for (const page of pages) {
    items.push(`Route \`${page.path}\` renders “${quote(page.name)}” with every element listed above.`);
    for (const element of page.elements) {
      for (const line of describeBehavior(element, project)) {
        if (!line.startsWith('Designer notes')) items.push(`${quote(page.name)} · ${elementLabel(element)}: ${line}`);
      }
    }
  }
  items.push(`Layout works at ${VIEWPORT_WIDTH.mobile}px and ${VIEWPORT_WIDTH.desktop}px and mirrors correctly for \`dir="${project.siteDirection}"\`.`);
  items.push('Only the design tokens are used for colors, fonts and radius.');
  return ['## Acceptance checklist', '', ...items.map((item) => `- [ ] ${item}`), ''].join('\n');
}

export function generatePrompt(project: Project, options: PromptOptions): string {
  const profile = TARGET_PROFILES[options.target];
  const preferences = options.preferences ?? FULL_PROMPT;
  const pages = project.pages.filter((page) => options.pageIds.includes(page.id));

  const sections = [
    `> ${profile.intro(quote(project.name))}`,
    '',
    projectSection(project),
    '## Stack and conventions',
    '',
    bullets(profile.stack),
    '',
    '## How to work',
    '',
    bullets(profile.workflow),
    '',
    ...[houseRulesSection(preferences.houseRules)].filter(Boolean),
    tokensSection(project),
    siteMapSection(project, pages),
    ...(preferences.flow ? [flowSection(pages)].filter(Boolean) : []),
    ...pages.map((page) => pageSection(page, project.pages.indexOf(page), project, preferences.accessibility)),
    ...(preferences.checklist ? [checklistSection(project, pages)] : []),
    bullets(profile.closing),
    '',
  ];
  return sections.join('\n');
}

export function countElements(project: Project, pageIds: string[]): number {
  return project.pages.filter((page) => pageIds.includes(page.id)).reduce((total, page) => total + page.elements.length, 0);
}
