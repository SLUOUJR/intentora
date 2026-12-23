import { describe, expect, it } from 'vitest';
import { createElement, createProject } from '../../model/factory';
import { settleProject } from '../../model/bounds';
import { createSampleProject } from '../../model/sample';
import { VIEWPORT_WIDTH, VIEWPORTS, projectSchema, type Page, type Project } from '../../model/schema';
import { checkProject, contrastRatio } from '../../quality/check';
import { compileSite } from '../../site/compile';
import { SECTION_KINDS, actionSchema, type AssistantAction } from './actions';
import { applyActions } from './apply';
import { pageBlocks } from './arrange';
import { BUSINESS_TYPES } from './content';
import { buildActions } from './skills';
import { MOODS, MOOD_THEMES } from './themes';

function run(project: Project, actions: AssistantAction[], selectedIds: string[] = []) {
  const applied = applyActions(project, actions, { activePageId: project.pages[0]!.id, selectedIds });
  // The store settles every edit, so results are judged the way the canvas shows them.
  settleProject(project);
  return applied;
}

function expectSound(project: Project) {
  expect(projectSchema.safeParse(project).error).toBeUndefined();
  for (const page of project.pages) {
    for (const element of page.elements) {
      for (const viewport of VIEWPORTS) {
        const frame = element.frames[viewport];
        if (!frame) continue;
        expect(frame.x, element.name).toBeGreaterThanOrEqual(0);
        expect(frame.x + frame.width, element.name).toBeLessThanOrEqual(VIEWPORT_WIDTH[viewport]);
      }
    }
  }
}

function expectStacked(page: Page) {
  const blocks = pageBlocks(page);
  for (const viewport of VIEWPORTS) {
    let bottom = 0;
    for (const { root } of blocks) {
      const frame = root.frames[viewport]!;
      expect(Math.abs(frame.y - bottom), `${page.name} ${viewport} ${root.name}`).toBeLessThanOrEqual(1);
      bottom = frame.y + frame.height;
    }
  }
}

describe('applyActions', () => {
  it.each(BUSINESS_TYPES.flatMap((type) => (['ar', 'en'] as const).map((locale) => [type, locale] as const)))('builds a complete %s site in %s', (type, locale) => {
    const project = createProject('Untitled project');
    const { results } = run(project, buildActions(type, locale));
    expect(results[0]).toMatchObject({ ok: true, count: 3 });
    expectSound(project);
    for (const page of project.pages) expectStacked(page);
    expect(project.siteDirection).toBe(locale === 'ar' ? 'rtl' : 'ltr');
    expect(checkProject(project).filter((finding) => finding.severity !== 'tip')).toEqual([]);
    expect(compileSite(project).notes.filter((note) => note.code !== 'formsDemo')).toEqual([]);
  });

  it('adds every kind of section above the footer', () => {
    const project = createProject('Site');
    run(project, [{ type: 'addSection', section: { kind: 'footer' } }]);
    run(project, SECTION_KINDS.filter((kind) => kind !== 'footer').map((kind) => ({ type: 'addSection', section: { kind } })));
    expectSound(project);
    expectStacked(project.pages[0]!);
    const blocks = pageBlocks(project.pages[0]!);
    expect(blocks[0]?.root.component).toBe('navbar');
    expect(blocks.at(-1)?.root.component).toBe('footer');
  });

  it('moves and removes a section without leaving gaps', () => {
    const project = createProject('Site');
    run(project, buildActions('company', 'en'));
    const page = project.pages[0]!;
    const order = () => pageBlocks(page).map(({ root }) => root.name);
    const before = order();
    expect(run(project, [{ type: 'moveSection', section: before[3]!, direction: 'up' }]).results[0]?.ok).toBe(true);
    expect(order()).toEqual([before[0], before[1], before[3], before[2], before[4], before[5]]);
    expectStacked(page);
    run(project, [{ type: 'removeElement', target: before[2]! }]);
    expect(order()).not.toContain(before[2]);
    expectStacked(page);
  });

  it.each(MOODS)('keeps text readable in the %s theme', (mood) => {
    const { colors } = MOOD_THEMES[mood];
    for (const behind of [colors.background, colors.surface]) {
      expect(contrastRatio(colors.text, behind)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(colors.muted, behind)).toBeGreaterThanOrEqual(4.5);
    }
    const project = createProject('Site');
    run(project, buildActions('store', 'en'));
    run(project, [{ type: 'setTheme', mood }]);
    expect(checkProject(project).filter((finding) => finding.code === 'lowContrast')).toEqual([]);
  });

  it('keeps text readable after switching a dark site to a white background', () => {
    const project = createSampleProject();
    run(project, [{ type: 'setTheme', background: '#ffffff' }]);
    expect(checkProject(project).filter((finding) => finding.code === 'lowContrast')).toEqual([]);
  });

  it('rebuilds the mobile layout as one readable column', () => {
    const project = createProject('Site');
    run(project, buildActions('restaurant', 'ar'));
    for (const element of project.pages[0]!.elements) element.frames.mobile = { x: 0, y: 0, width: 50, height: 10 };
    expect(run(project, [{ type: 'arrangeMobile' }]).results[0]?.ok).toBe(true);
    expectSound(project);
    expectStacked(project.pages[0]!);
  });

  it('fixes what has one safe answer and reports the rest', () => {
    const project = createProject('Site');
    const button = createElement('rect', { x: 1400, y: 10, width: 200, height: 40 }, 'desktop', project.tokens);
    Object.assign(button, { component: 'button', text: 'Go' });
    button.behavior.click = { action: 'externalLink', targetPageId: null, target: 'http://example.com', effect: 'none' };
    project.pages[0]!.elements.push(button);
    const { results } = run(project, [{ type: 'fixIssues' }]);
    expect(results[0]?.count).toBeGreaterThan(0);
    expect(button.behavior.click.target).toBe('https://example.com');
    expect(checkProject(project).map((finding) => finding.code)).toEqual(['pageNoPurpose']);
    expect(results[0]?.left).toBe(1);
  });

  it('refuses edits it cannot place', () => {
    const project = createSampleProject();
    const before = structuredClone(project);
    const { results } = run(project, [
      { type: 'removeElement', target: 'does not exist' },
      { type: 'setBehavior', target: 'buttons', click: 'navigate', clickTarget: 'No such page' },
      { type: 'removePage', page: 'Nowhere' },
    ]);
    expect(results.map((result) => result.ok)).toEqual([false, false, false]);
    expect(project).toEqual(before);
  });

  it('rejects malformed actions before they reach a project', () => {
    expect(actionSchema.safeParse({ type: 'setTheme', primary: 'red' }).success).toBe(false);
    expect(actionSchema.safeParse({ type: 'runScript', code: 'x' }).success).toBe(false);
  });
});
