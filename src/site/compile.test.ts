import { describe, expect, it } from 'vitest';
import { createElement, createProject } from '../model/factory';
import { createSampleProject } from '../model/sample';
import type { CanvasElement, Project } from '../model/schema';
import { compileSite, externalUrl } from './compile';

function projectWith(...recipes: ((element: CanvasElement) => void)[]): Project {
  const project = createProject('Test');
  for (const [index, recipe] of recipes.entries()) {
    const element = createElement('rect', { x: 100, y: 100 + index * 200, width: 200, height: 60 }, 'desktop', project.tokens);
    recipe(element);
    project.pages[0]?.elements.push(element);
  }
  return project;
}

function parse(project: Project) {
  const { html, notes } = compileSite(project);
  return { doc: new DOMParser().parseFromString(html, 'text/html'), html, notes };
}

describe('compileSite', () => {
  it('compiles every page and element of the sample project', () => {
    const project = createSampleProject();
    const { doc } = parse(project);
    expect([...doc.querySelectorAll('[data-route]')].map((page) => page.getAttribute('data-route'))).toEqual(['/', '/menu']);
    expect(doc.querySelectorAll('.el')).toHaveLength(project.pages.reduce((total, page) => total + page.elements.length, 0));
    expect(doc.querySelector('a[href="#/menu"]')).not.toBeNull();
    expect(doc.querySelectorAll('[data-route="/"] h1').length).toBeLessThanOrEqual(1);
  });

  it('never lets project text become markup', () => {
    const attack = '"><img src=x onerror=alert(1)><script>alert(1)</script>';
    const project = projectWith((element) => {
      element.name = attack;
      element.text = attack;
      element.behavior.hover = { effect: 'showTooltip', note: attack };
      element.behavior.click = { action: 'openModal', targetPageId: null, target: attack, effect: 'ripple' };
    });
    project.name = attack;
    project.description = attack;
    project.siteLanguage = '"><script>';
    project.tokens.fonts.heading = '";}</style><script>alert(1)</script>';
    const { doc } = parse(project);
    expect(doc.querySelectorAll('img, [onerror]')).toHaveLength(0);
    expect(doc.querySelectorAll('script')).toHaveLength(2);
  });

  it('only links to http, https, mail and phone addresses', () => {
    expect(externalUrl('javascript:alert(1)')).toBeNull();
    expect(externalUrl('data:text/html,x')).toBeNull();
    expect(externalUrl('example.com/a')).toBe('https://example.com/a');
    expect(externalUrl('mailto:hi@example.com')).toBe('mailto:hi@example.com');
  });

  it('connects a modal trigger to the drawn modal by name', () => {
    const { doc, notes } = parse(
      projectWith(
        (element) => {
          element.component = 'button';
          element.text = 'احجز';
          element.behavior.click = { action: 'openModal', targetPageId: null, target: 'نافذة الحجز', effect: 'none' };
        },
        (element) => {
          element.component = 'modal';
          element.name = 'نافذة الحجز';
        },
      ),
    );
    const target = doc.querySelector('[data-act=modal]')?.getAttribute('data-to');
    expect(doc.getElementById(target ?? '')?.nodeName).toBe('DIALOG');
    expect(notes).toEqual([]);
  });

  it('shows an element whose event cannot be matched and reports it', () => {
    const { doc, notes } = parse(
      projectWith((element) => {
        element.name = 'Banner';
        element.behavior.appear = { trigger: 'onEvent', delayMs: 0, event: 'cart has three items' };
      }),
    );
    expect(doc.querySelector('[data-appear=event]')).toBeNull();
    expect(notes.map((note) => note.code)).toEqual(['eventUnresolved']);
  });

  it('never nests one control inside another', () => {
    const project = projectWith(
      (element) => {
        element.style.radius = 0;
        element.frames.desktop = { x: 0, y: 0, width: 900, height: 900 };
        element.component = 'button';
      },
      (element) => {
        element.component = 'button';
        element.behavior.click = { action: 'submit', targetPageId: null, target: '', effect: 'none' };
      },
    );
    const { doc } = parse(project);
    expect(doc.querySelector('button button, a a, a button')).toBeNull();
    expect(doc.querySelectorAll('.el')).toHaveLength(2);
  });

  it('adds the editor bridge only when asked', () => {
    const project = createSampleProject();
    expect(compileSite(project).html).not.toContain('postMessage');
    expect(compileSite(project, { bridge: true }).html).toContain('postMessage');
  });

  it('keeps a button with the card under it, not with a decoration behind the card', () => {
    const project = createProject('Test');
    const at = (x: number, y: number, width: number, height: number) => createElement('rect', { x, y, width, height }, 'desktop', project.tokens);
    const [halo, card, button] = [at(300, 300, 300, 300), at(100, 100, 400, 500), at(350, 400, 100, 50)];
    project.pages[0]?.elements.push(halo, card, button);
    const { doc } = parse(project);
    expect(doc.querySelector('#e3')?.parentElement?.id).toBe('e2');
  });

  it('leaves dialogs and what is on them out of the page height', () => {
    const project = projectWith(() => undefined, (element) => {
      element.component = 'modal';
      element.frames.desktop = { x: 100, y: 2000, width: 400, height: 300 };
    });
    project.pages[0]?.elements.push(createElement('text', { x: 120, y: 2100, width: 200, height: 40 }, 'desktop', project.tokens));
    expect(parse(project).html).toContain('.stage{height:calc(160*var(--u))}');
  });
});
