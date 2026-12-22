import { describe, expect, it } from 'vitest';
import { createElement } from '../model/factory';
import { createSampleProject } from '../model/sample';
import { generatePrompt } from './generate';
import { buildLayoutTree } from './layout';
import { PROMPT_TARGETS, TARGET_PROFILES } from './targets';

const allPages = (project: ReturnType<typeof createSampleProject>) => project.pages.map((page) => page.id);

describe('prompt generation', () => {
  const project = createSampleProject();
  const prompt = generatePrompt(project, { target: 'claudeCode', pageIds: allPages(project) });

  it('includes project, tokens, site map and every page', () => {
    expect(prompt).toContain('# Lumen Coffee — build specification');
    expect(prompt).toContain('--color-primary: #1f4d3a;');
    expect(prompt).toContain('| 2 | Menu | `/menu` |');
    expect(prompt).toContain('## Page 1: Home (`/`)');
    expect(prompt).toContain('## Page 2: Menu (`/menu`)');
  });

  it('turns behavior intent into explicit instructions', () => {
    expect(prompt).toContain('Hidden on load; appears after 4000ms and slides in from the inline-end side over 400ms');
    expect(prompt).toContain('On click: navigates to the “Menu” page (`/menu`), and gives a ripple from the pointer position as feedback.');
    expect(prompt).toContain('Loading state: Skeleton cards while the menu loads.');
    expect(prompt).toContain('Respect prefers-reduced-motion');
    expect(prompt).toContain('Modals trap focus');
  });

  it('nests elements drawn inside larger shapes', () => {
    const hero = prompt.indexOf('**Hero section “Hero”**');
    const headline = prompt.indexOf('  - **Heading “Hero headline”**');
    expect(hero).toBeGreaterThan(-1);
    expect(headline).toBeGreaterThan(hero);
  });

  it('describes responsive differences', () => {
    const reordered = createSampleProject();
    const promo = reordered.pages[0]!.elements.find((element) => element.name === 'First-order promo')!;
    promo.frames.mobile = { ...promo.frames.mobile!, y: 430, height: 32 };
    expect(generatePrompt(reordered, { target: 'claudeCode', pageIds: allPages(reordered) })).toContain('Mobile reading order differs from desktop');
    expect(prompt).not.toContain('Mobile reading order differs from desktop');
    expect(prompt).toContain('Button “See the menu” spans the full width on mobile.');
  });

  it('adds an acceptance checklist', () => {
    expect(prompt).toMatch(/- \[ \] Home · Card “First-order promo”: Hidden on load/);
  });

  it('tailors the prompt per target tool', () => {
    for (const target of PROMPT_TARGETS) {
      const output = generatePrompt(project, { target, pageIds: allPages(project) });
      expect(output.startsWith(`> ${TARGET_PROFILES[target].intro('Lumen Coffee')}`)).toBe(true);
      for (const line of TARGET_PROFILES[target].stack) expect(output).toContain(line);
    }
  });

  it('limits output to the chosen pages', () => {
    const single = generatePrompt(project, { target: 'v0', pageIds: [project.pages[1]!.id] });
    expect(single).not.toContain('## Page 1: Home');
    expect(single).toContain('## Page 2: Menu');
    expect(single).toContain('Other routes exist in the project');
  });

  it('spells out right-to-left requirements', () => {
    const rtl = createSampleProject();
    rtl.siteLanguage = 'ar';
    rtl.siteDirection = 'rtl';
    const output = generatePrompt(rtl, { target: 'lovable', pageIds: allPages(rtl) });
    expect(output).toContain('Site language: Arabic (`lang="ar"`).');
    expect(output).toContain('`dir="rtl"`');
    expect(output).toContain('“Start” means the right side');
  });

  it('reports elements hidden on mobile', () => {
    const custom = createSampleProject();
    custom.pages[0]!.elements[4]!.frames.mobile = null;
    const output = generatePrompt(custom, { target: 'cursor', pageIds: allPages(custom) });
    expect(output).toContain('Card “First-order promo” is hidden on mobile.');
  });
});

describe('layout reading order', () => {
  it('reads side-by-side elements from the start side', () => {
    const project = createSampleProject();
    const page = project.pages[0]!;
    const left = createElement('rect', { x: 100, y: 2000, width: 200, height: 100 }, 'desktop', project.tokens);
    const right = createElement('rect', { x: 900, y: 2010, width: 200, height: 100 }, 'desktop', project.tokens);
    left.name = 'left';
    right.name = 'right';
    page.elements = [right, left];
    const names = (direction: 'ltr' | 'rtl') => buildLayoutTree(page, 'desktop', direction).map((node) => node.element.name);
    expect(names('ltr')).toEqual(['left', 'right']);
    expect(names('rtl')).toEqual(['right', 'left']);
  });
});

describe('navigation flow', () => {
  it('renders page links as a Mermaid flowchart', () => {
    const project = createSampleProject();
    const output = generatePrompt(project, { target: 'claudeCode', pageIds: project.pages.map((page) => page.id) });
    expect(output).toContain('```mermaid\nflowchart LR\n  p1["Home /"]\n  p2["Menu /menu"]\n  p1 -->|"See the menu"| p2\n```');
  });

  it('omits the flow when no page links to another', () => {
    const project = createSampleProject();
    for (const page of project.pages) for (const element of page.elements) element.behavior.click.action = 'none';
    expect(generatePrompt(project, { target: 'claudeCode', pageIds: project.pages.map((page) => page.id) })).not.toContain('mermaid');
  });
});
