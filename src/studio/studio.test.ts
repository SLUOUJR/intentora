import { describe, expect, it } from 'vitest';
import { settleProject } from '../model/bounds';
import { createProject } from '../model/factory';
import { createSampleProject } from '../model/sample';
import { projectSchema, VIEWPORT_WIDTH, VIEWPORTS, type Page, type Project } from '../model/schema';
import { checkProject, contrastRatio } from '../quality/check';
import { blockFromElements, BUILT_IN_BLOCKS, createBuiltInBlock, insertBlock } from './blocks';
import { blockSchema } from './blockSchema';
import { compareProjects, countChanges, generateChangePrompt } from './changes';
import { mirrorProject } from './mirror';
import { applyMotionStyle, motionTracks, setTrackStart } from './motion';
import { applyPalette, createPalette, dominantColor, HARMONIES, hexToOklch, oklchToHex } from './palette';

function homeOf(project: Project): Page {
  const [home] = project.pages;
  if (!home) throw new Error('missing home');
  return home;
}

const named = (page: Page, name: string) => {
  const element = page.elements.find((candidate) => candidate.name === name);
  if (!element) throw new Error(`missing ${name}`);
  return element;
};

describe('change prompt', () => {
  it('is empty for an unchanged project', () => {
    const project = createSampleProject();
    expect(countChanges(compareProjects(project, structuredClone(project)))).toBe(0);
  });

  it('lists only what changed', () => {
    const before = createSampleProject();
    const after = structuredClone(before);
    after.tokens.colors.accent = '#22c55e';
    const home = homeOf(after);
    named(home, 'See the menu').text = 'Browse drinks';
    named(home, 'See the menu').behavior.hover.effect = 'glow';
    home.elements = home.elements.filter((element) => element.name !== 'Footer');

    const prompt = generateChangePrompt(before, after, 'cursor');
    expect(prompt).toContain('Token `--color-accent`: from `#ffb35c` to `#22c55e`.');
    expect(prompt).toContain('Content: from “See the menu” to “Browse drinks”.');
    expect(prompt).toContain('Remove behavior: On hover: lifts');
    expect(prompt).toContain('Add behavior: On hover: gets a soft glow');
    expect(prompt).toContain('Remove Footer “Footer”');
    expect(prompt).not.toContain('Hero headline');
    expect(prompt).not.toContain('/menu`)\n\n- ');
  });

  it('describes a pushed-down layout once and ignores automatic mobile frames', () => {
    const before = createSampleProject();
    settleProject(before);
    const after = structuredClone(before);
    insertBlock(after, homeOf(after).id, createBuiltInBlock('navbar', after));
    settleProject(after);
    const [page] = compareProjects(before, after).pages;
    expect(page?.lines).toHaveLength(1);
    expect(page?.lines[0]).toContain('move down together by 72px');
    expect(page?.elements.map((element) => element.kind)).toEqual(['added']);
  });

  it('describes new and removed pages', () => {
    const before = createSampleProject();
    const after = structuredClone(before);
    const [, menu] = after.pages;
    if (!menu) throw new Error('missing menu');
    after.pages = [homeOf(after), { ...menu, id: 'visit', name: 'Visit', path: '/visit' }];
    const prompt = generateChangePrompt(before, after, 'claudeCode');
    expect(prompt).toContain('# New page');
    expect(prompt).toContain('Visit (`/visit`)');
    expect(prompt).toContain('## Remove page “Menu” (`/menu`)');
  });
});

describe('blocks', () => {
  it.each(['en', 'ar'])('builds valid sections that stay on the canvas (%s)', (language) => {
    const project = createProject('Test');
    project.siteLanguage = language;
    project.siteDirection = language === 'ar' ? 'rtl' : 'ltr';
    const home = homeOf(project);
    for (const kind of BUILT_IN_BLOCKS) {
      const block = createBuiltInBlock(kind, project);
      expect(blockSchema.safeParse(block).success, kind).toBe(true);
      expect(block.elements.every((element) => element.name), kind).toBe(true);
      insertBlock(project, home.id, block);
    }
    expect(projectSchema.safeParse(project).success).toBe(true);
    const problems = checkProject(project).filter((finding) => finding.severity !== 'tip');
    expect(problems).toEqual([]);
    for (const viewport of VIEWPORTS) {
      const lowest = Math.max(...home.elements.map((element) => (element.frames[viewport]?.y ?? 0) + (element.frames[viewport]?.height ?? 0)));
      expect(home.canvasHeight[viewport]).toBeGreaterThanOrEqual(lowest);
    }
  });

  it('puts a navbar on top and other sections above the footer', () => {
    const project = createProject('Test');
    const home = homeOf(project);
    for (const kind of ['hero', 'footer', 'faq', 'navbar'] as const) insertBlock(project, home.id, createBuiltInBlock(kind, project));
    const top = (name: string) => named(home, name).frames.desktop?.y ?? -1;
    expect(top('Main navigation')).toBe(0);
    expect(top('Hero')).toBe(72);
    expect(top('FAQ headline')).toBeGreaterThan(top('Hero'));
    expect(top('Footer')).toBeGreaterThan(top('Question 3'));
  });

  it('saves a selection and drops links to pages that do not exist', () => {
    const source = createSampleProject();
    const button = named(homeOf(source), 'See the menu');
    const block = blockFromElements('Button', [button], source);
    expect(block.elements[0]?.frames.desktop?.y).toBe(0);
    const target = createProject('Other');
    const [id] = insertBlock(target, homeOf(target).id, block);
    const inserted = homeOf(target).elements.find((element) => element.id === id);
    expect(inserted?.id).not.toBe(button.id);
    expect(inserted?.behavior.click.targetPageId).toBeNull();
  });
});

describe('mirror', () => {
  it('flips geometry and direction, and returns to the original', () => {
    const original = createSampleProject();
    const project = structuredClone(original);
    mirrorProject(project, 'ar');
    expect(project).toMatchObject({ siteDirection: 'rtl', siteLanguage: 'ar' });
    const frame = named(homeOf(project), 'See the menu').frames.desktop;
    expect(frame?.x).toBe(VIEWPORT_WIDTH.desktop - 120 - 200);
    mirrorProject(project, 'en');
    expect(project).toEqual(original);
  });
});

describe('motion', () => {
  it('moves a track between immediate and delayed', () => {
    const { behavior } = named(homeOf(createSampleProject()), 'Hero headline');
    setTrackStart(behavior, 312);
    expect(behavior.appear).toMatchObject({ trigger: 'afterDelay', delayMs: 300 });
    setTrackStart(behavior, -20);
    expect(behavior.appear).toMatchObject({ trigger: 'immediate', delayMs: 0 });
  });

  it('staggers visible elements, reveals the rest on scroll and keeps deliberate delays', () => {
    const project = createProject('Test');
    const home = homeOf(project);
    for (const kind of ['navbar', 'hero', 'features', 'faq'] as const) insertBlock(project, home.id, createBuiltInBlock(kind, project));
    const promo = named(home, 'Product image');
    promo.behavior.appear = { trigger: 'afterDelay', delayMs: 4000, event: '' };
    applyMotionStyle(home, 'crisp', 'ltr');
    const tracks = motionTracks(home);
    const startOf = (name: string) => tracks.find((track) => track.element.name === name);
    expect(startOf('Main navigation')).toBeUndefined();
    expect(startOf('Hero text')?.startMs).toBeGreaterThan(startOf('Hero headline')?.startMs ?? 0);
    expect(startOf('Question 3')?.lane).toBe('scroll');
    expect(startOf('Product image')?.startMs).toBe(4000);
    applyMotionStyle(home, 'still', 'ltr');
    expect(motionTracks(home).map((track) => track.element.name)).toEqual(['Product image']);
  });
});

describe('palette', () => {
  const seeds = ['#7c3aed', '#facc15', '#0ea5e9', '#111111', '#ffffff', '#dc2626', '#14532d'];

  it('round-trips colors', () => {
    for (const seed of seeds) expect(oklchToHex(hexToOklch(seed))).toBe(seed);
  });

  it('keeps every text and button pair readable', () => {
    for (const seed of seeds)
      for (const mode of ['dark', 'light'] as const)
        for (const harmony of HARMONIES) {
          const { primary, accent, text, muted, background, surface } = createPalette(seed, mode, harmony);
          for (const front of [primary, accent, text, muted]) {
            for (const back of [background, surface]) expect(contrastRatio(front, back), `${seed} ${mode} ${harmony}`).toBeGreaterThanOrEqual(4.5);
          }
        }
  });

  it('recolors elements that used a token and leaves custom colors', () => {
    const project = createSampleProject();
    applyPalette(project, createPalette('#7c3aed', 'light', 'triad'));
    const home = homeOf(project);
    expect(named(home, 'See the menu').style.fill).toBe(project.tokens.colors.primary);
    expect(named(home, 'See the menu').style.textColor).toBe(project.tokens.colors.surface);
    expect(named(home, 'Hero').style.fill).toBe('#d5dfd6');
  });

  it('finds the main color of an image and ignores gray ones', () => {
    const pixels = (...colors: number[][]) => new Uint8ClampedArray(colors.flatMap((color) => [...color, 255]));
    expect(dominantColor(pixels([128, 128, 128], [220, 38, 38], [220, 38, 38], [30, 64, 175]))).toBe('#dc2626');
    expect(dominantColor(pixels([10, 10, 10], [200, 200, 200]))).toBeNull();
  });
});
