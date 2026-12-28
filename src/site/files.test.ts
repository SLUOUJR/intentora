import { describe, expect, it } from 'vitest';
import { createElement, createPage } from '../model/factory';
import { createSampleProject } from '../model/sample';
import type { Project } from '../model/schema';
import { compileSite, compileSiteFiles } from './compile';
import { zipFiles } from './zip';

const PIXEL = 'data:image/png;base64,iVBORw0KGgo=';

function filesOf(project: Project) {
  return new Map(compileSiteFiles(project).map(({ path, content }) => [path, content]));
}

function parse(content: unknown): Document {
  return new DOMParser().parseFromString(String(content), 'text/html');
}

describe('compileSiteFiles', () => {
  it('writes one file per page with links that work from any folder', () => {
    const project = createSampleProject();
    const files = filesOf(project);
    expect([...files.keys()]).toEqual(['index.html', 'menu/index.html', 'assets/site.css', 'assets/site.js']);
    const [home, menu] = [parse(files.get('index.html')), parse(files.get('menu/index.html'))];
    expect(home.querySelectorAll('[data-route]')).toHaveLength(1);
    expect(home.querySelector('a[href="menu/index.html"]')?.getAttribute('data-href')).toBe('menu/index.html');
    expect(menu.querySelector('[data-route]')?.hasAttribute('hidden')).toBe(false);
    expect(menu.querySelector('link[rel=stylesheet][href$="site.css"]')?.getAttribute('href')).toBe('../assets/site.css');
    expect(menu.querySelector('script[src]')?.getAttribute('src')).toBe('../assets/site.js');
  });

  it('links back up from a page in a folder', () => {
    const project = createSampleProject();
    const [home, menu] = project.pages;
    const link = menu!.elements[0]!;
    link.behavior.click = { action: 'navigate', targetPageId: home!.id, target: '', effect: 'none' };
    expect(parse(filesOf(project).get('menu/index.html')).querySelector('[data-act=route]')?.getAttribute('data-href')).toBe('../index.html');
  });

  it('gives pages that share an address folders of their own and never overwrites the assets', () => {
    const project = createSampleProject();
    project.pages = [createPage('Home', '/'), createPage('A', '/'), createPage('B', '/Team'), createPage('C', '/team'), createPage('D', '/assets'), createPage('E', '/docs/api')];
    const paths = [...filesOf(project).keys()];
    expect(paths.slice(0, 6)).toEqual(['index.html', 'page/index.html', 'Team/index.html', 'team-2/index.html', 'assets-2/index.html', 'docs/api/index.html']);
  });

  it('moves pictures out of the page and stores the same one once', () => {
    const project = createSampleProject();
    for (const page of project.pages) {
      const image = createElement('image', { x: 0, y: 0, width: 80, height: 80 }, 'desktop', project.tokens);
      image.imageData = PIXEL;
      page.elements.push(image);
    }
    const files = filesOf(project);
    expect(files.get('assets/image-1.png')).toBeInstanceOf(Uint8Array);
    expect([...files.keys()].filter((path) => path.includes('image-'))).toHaveLength(1);
    expect(String(files.get('index.html'))).not.toContain('base64');
  });
});

describe('search and sharing details', () => {
  it('uses what the designer wrote, escaped, and falls back to the site', () => {
    const project = createSampleProject();
    project.pages[0]!.seo = { title: 'Fresh "coffee" <daily>', description: 'Roasted this morning.' };
    const files = filesOf(project);
    const [home, menu] = [parse(files.get('index.html')), parse(files.get('menu/index.html'))];
    expect(home.title).toBe('Fresh "coffee" <daily>');
    expect(home.querySelector('meta[property="og:description"]')?.getAttribute('content')).toBe('Roasted this morning.');
    expect(menu.title).toBe('Menu · Lumen Coffee');
    expect(parse(compileSite(project).html).querySelector('[data-route="/"]')?.getAttribute('data-title')).toBe('Fresh "coffee" <daily>');
  });
});

describe('zipFiles', () => {
  it('writes the standard checksum, sizes and directory', async () => {
    const bytes = new Uint8Array(await zipFiles([{ path: 'a.txt', content: '123456789' }, { path: 'صفحة.txt', content: '' }]).arrayBuffer());
    const view = new DataView(bytes.buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    // The published CRC-32 check value for "123456789".
    expect(view.getUint32(14, true)).toBe(0xcbf43926);
    const end = bytes.length - 22;
    expect(view.getUint32(end, true)).toBe(0x06054b50);
    expect(view.getUint16(end + 10, true)).toBe(2);
    expect(view.getUint32(view.getUint32(end + 16, true), true)).toBe(0x02014b50);
  });
});
