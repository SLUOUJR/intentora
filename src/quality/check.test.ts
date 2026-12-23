import { describe, expect, it } from 'vitest';
import { createElement, createProject } from '../model/factory';
import { BEHAVIOR_PRESETS, presetBehavior } from '../model/presets';
import { createSampleProject } from '../model/sample';
import { behaviorSchema } from '../model/schema';
import { checkProject, contrastRatio, healthScore } from './check';

describe('contrast', () => {
  it('matches WCAG reference values', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1);
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 1);
    expect(contrastRatio('#ffffff', '#ffffff')).toBe(1);
  });
});

describe('spec check', () => {
  it('rates the sample project highly', () => {
    const findings = checkProject(createSampleProject());
    expect(findings.filter((finding) => finding.severity === 'error')).toEqual([]);
    expect(healthScore(findings)).toBeGreaterThanOrEqual(80);
  });

  it('flags common gaps', () => {
    const project = createSampleProject();
    const page = project.pages[0]!;
    const button = createElement('rect', { x: 1300, y: 100, width: 200, height: 30 }, 'desktop', project.tokens);
    button.component = 'button';
    button.style.fill = '#ffffff';
    button.style.textColor = '#eeeeee';
    button.text = 'Buy';
    button.frames.mobile = { x: 16, y: 100, width: 100, height: 30 };
    const link = createElement('text', { x: 10, y: 10, width: 100, height: 20 }, 'desktop', project.tokens);
    link.behavior.click = { action: 'externalLink', targetPageId: null, target: 'http://example.com', effect: 'none' };
    const nav = createElement('text', { x: 10, y: 40, width: 100, height: 20 }, 'desktop', project.tokens);
    nav.behavior.click = { action: 'navigate', targetPageId: null, target: '', effect: 'none' };
    page.elements.push(button, link, nav);

    const codes = checkProject(project).map((finding) => finding.code);
    expect(codes).toEqual(expect.arrayContaining(['buttonNoAction', 'lowContrast', 'offCanvas', 'smallTapTarget', 'insecureLink', 'navigateNoTarget']));
  });

  it('measures contrast against the shape under the text', () => {
    const project = createProject('Test');
    const band = createElement('rect', { x: 0, y: 0, width: 1440, height: 400 }, 'desktop', project.tokens);
    band.style.fill = '#ffffff';
    const text = createElement('text', { x: 100, y: 100, width: 300, height: 40 }, 'desktop', project.tokens);
    text.style.textColor = '#111111';
    project.pages[0]?.elements.push(band, text);
    const isLow = () => checkProject(project).some((finding) => finding.code === 'lowContrast');
    expect(isLow()).toBe(false);
    band.style.gradient = { to: '#222222', angle: 90 };
    expect(isLow()).toBe(true);
  });

  it('flags pages nothing links to', () => {
    const project = createSampleProject();
    const unreachable = () => checkProject(project).some((finding) => finding.code === 'pageUnreachable' && finding.pageId === project.pages[1]!.id);
    for (const element of project.pages.flatMap((page) => page.elements)) element.behavior.click.action = 'none';
    // The navigation bar still names the page, which counts as a link.
    expect(unreachable()).toBe(false);
    for (const element of project.pages.flatMap((page) => page.elements)) if (element.component === 'navbar') element.text = 'Lumen';
    expect(unreachable()).toBe(true);
  });
});

describe('behavior presets', () => {
  it.each(BEHAVIOR_PRESETS)('%s produces a valid behavior', (preset) => {
    const current = createSampleProject().pages[0]!.elements[3]!.behavior;
    const result = presetBehavior(preset, current);
    expect(behaviorSchema.safeParse(result).success).toBe(true);
    expect(result.click.targetPageId).toBe(current.click.targetPageId);
  });
});
