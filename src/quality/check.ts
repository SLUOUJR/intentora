import { VIEWPORTS, VIEWPORT_WIDTH, type CanvasElement, type Page, type Project, type Viewport } from '../model/schema';
import { menuLabels, menuPage } from '../site/targets';

export type Severity = 'error' | 'warning' | 'tip';

export const FINDING_CODES = [
  'pageEmpty',
  'pageNoPurpose',
  'pageUnreachable',
  'buttonNoAction',
  'navigateNoTarget',
  'actionNoTarget',
  'insecureLink',
  'unnamedInteractive',
  'imageNoDescription',
  'inputNoStates',
  'listNoStates',
  'lowContrast',
  'offCanvas',
  'smallTapTarget',
  'longDelay',
  'eventNoDescription',
] as const;

export type FindingCode = (typeof FINDING_CODES)[number];

export interface Finding {
  code: FindingCode;
  severity: Severity;
  pageId: string;
  elementId: string | null;
  viewport: Viewport | null;
  params: Record<string, string | number>;
}

const SEVERITY: Record<FindingCode, Severity> = {
  pageEmpty: 'warning',
  pageNoPurpose: 'tip',
  pageUnreachable: 'warning',
  buttonNoAction: 'warning',
  navigateNoTarget: 'error',
  actionNoTarget: 'warning',
  insecureLink: 'error',
  unnamedInteractive: 'warning',
  imageNoDescription: 'warning',
  inputNoStates: 'tip',
  listNoStates: 'tip',
  lowContrast: 'warning',
  offCanvas: 'warning',
  smallTapTarget: 'warning',
  longDelay: 'tip',
  eventNoDescription: 'warning',
};

const PENALTY: Record<Severity, number> = { error: 12, warning: 5, tip: 1 };
const MIN_TAP_TARGET = 44;
const LONG_DELAY_MS = 10_000;

function channel(value: number): number {
  const srgb = value / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const value = Number.parseInt(hex.slice(1), 16);
  return 0.2126 * channel((value >> 16) & 255) + 0.7152 * channel((value >> 8) & 255) + 0.0722 * channel(value & 255);
}

export function contrastRatio(foreground: string, background: string): number {
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

function isInteractive(element: CanvasElement): boolean {
  return element.component === 'button' || element.component === 'input' || element.behavior.click.action !== 'none';
}

function label(element: CanvasElement): string {
  return element.name.trim() || element.text.trim().slice(0, 40);
}

// What sits behind the letters: the element itself, or the last shape drawn under it.
function backgroundsOf(element: CanvasElement, page: Page, project: Project): string[] {
  const frame = element.frames.desktop ?? element.frames.mobile;
  const viewport = element.frames.desktop ? 'desktop' : 'mobile';
  const isOpaque = ({ shape, style }: CanvasElement) => shape === 'rect' && style.fill !== null && style.opacity >= 50;
  const covers = (other: CanvasElement) => {
    const box = other.frames[viewport];
    if (!box || !frame) return false;
    const [x, y] = [frame.x + frame.width / 2, frame.y + frame.height / 2];
    return x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;
  };
  const under = page.elements.slice(0, page.elements.indexOf(element)).filter((other) => isOpaque(other) && covers(other));
  const surface = isOpaque(element) ? element : under.at(-1);
  const { fill, gradient } = surface?.style ?? { fill: null, gradient: null };
  return [fill ?? project.tokens.colors.background, ...(gradient ? [gradient.to] : [])];
}

function checkElement(element: CanvasElement, page: Page, project: Project): Omit<Finding, 'severity'>[] {
  const findings: Omit<Finding, 'severity'>[] = [];
  const add = (code: FindingCode, params: Record<string, string | number> = {}, viewport: Viewport | null = null) =>
    findings.push({ code, pageId: page.id, elementId: element.id, viewport, params: { name: label(element) || element.component, ...params } });
  const { click, appear, states } = element.behavior;

  if (element.component === 'button' && click.action === 'none') add('buttonNoAction');
  if (click.action === 'navigate' && !project.pages.some((candidate) => candidate.id === click.targetPageId)) add('navigateNoTarget');
  if ((click.action === 'openModal' || click.action === 'scrollTo' || click.action === 'externalLink') && !click.target.trim()) add('actionNoTarget');
  if (click.action === 'externalLink' && /^http:\/\//i.test(click.target.trim())) add('insecureLink');
  if (isInteractive(element) && !label(element)) add('unnamedInteractive');
  if (element.shape === 'image' && !element.name.trim()) add('imageNoDescription');
  if (element.component === 'input' && !states.error.trim()) add('inputNoStates');
  if (element.component === 'list' && !states.empty.trim() && !states.loading.trim()) add('listNoStates');
  if (appear.trigger === 'afterDelay' && appear.delayMs > LONG_DELAY_MS) add('longDelay', { seconds: Math.round(appear.delayMs / 1000) });
  if (appear.trigger === 'onEvent' && !appear.event.trim()) add('eventNoDescription');

  if (element.text.trim() && element.shape !== 'image' && element.shape !== 'line') {
    const ratio = Math.min(...backgroundsOf(element, page, project).map((background) => contrastRatio(element.style.textColor, background)));
    const required = element.style.fontSize >= 24 ? 3 : 4.5;
    if (ratio < required) add('lowContrast', { ratio: ratio.toFixed(1), required });
  }

  for (const viewport of VIEWPORTS) {
    const frame = element.frames[viewport];
    if (!frame) continue;
    if (frame.x < 0 || frame.x + frame.width > VIEWPORT_WIDTH[viewport] + 1) add('offCanvas', {}, viewport);
    // A text link is as tall as its words; the build widens its tap area instead.
    if (viewport === 'mobile' && isInteractive(element) && element.shape !== 'text' && (frame.height < MIN_TAP_TARGET || frame.width < MIN_TAP_TARGET)) {
      add('smallTapTarget', { size: `${frame.width}×${frame.height}` }, viewport);
    }
  }
  return findings;
}

// Deterministic review of the sketch: everything here is a gap the generated
// prompt would otherwise leave to the builder's imagination.
export function checkProject(project: Project): Finding[] {
  const reachable = new Set<string>([project.pages[0]?.id ?? '']);
  for (const page of project.pages) {
    for (const element of page.elements) {
      if (element.behavior.click.action === 'navigate' && element.behavior.click.targetPageId) reachable.add(element.behavior.click.targetPageId);
      if (element.component === 'navbar') {
        for (const label of menuLabels(element.text)) {
          const linked = menuPage(project, label);
          if (linked) reachable.add(linked.id);
        }
      }
    }
  }

  const raw: Omit<Finding, 'severity'>[] = [];
  for (const page of project.pages) {
    const pageFinding = (code: FindingCode) => raw.push({ code, pageId: page.id, elementId: null, viewport: null, params: { page: page.name } });
    if (page.elements.length === 0) pageFinding('pageEmpty');
    if (!page.purpose.trim()) pageFinding('pageNoPurpose');
    if (!reachable.has(page.id)) pageFinding('pageUnreachable');
    for (const element of page.elements) raw.push(...checkElement(element, page, project));
  }

  const order: Record<Severity, number> = { error: 0, warning: 1, tip: 2 };
  return raw.map((finding) => ({ ...finding, severity: SEVERITY[finding.code] })).sort((a, b) => order[a.severity] - order[b.severity]);
}

export function healthScore(findings: Finding[]): number {
  return Math.max(0, 100 - findings.reduce((total, finding) => total + PENALTY[finding.severity], 0));
}
