import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyActions } from '../ai/assistant/apply';
import { completeWithPictures } from '../ai/client';
import type { AiSettings } from '../ai/settings';
import { createSampleProject } from '../model/sample';
import { projectSchema, type Ink, type Page, type Project } from '../model/schema';
import { generatePrompt } from '../prompt/generate';
import { compileSite } from '../site/compile';
import { generateChangePrompt } from '../studio/changes';
import { mirrorProject } from '../studio/mirror';
import { sketchPictures, sketchSvg } from './picture';
import { readSketch } from './read';
import { actionsFromSketch } from './toActions';

const ARROW: Ink = { kind: 'stroke', id: 'arrow', color: '#ff4d6d', width: 4, points: [200, 1300, 700, 1300, 660, 1270, 700, 1300, 660, 1330] };
const NOTE: Ink = { kind: 'note', id: 'note', color: '#ff4d6d', size: 18, x: 450, y: 1260, text: 'Then <b>pay</b>' };

function drawn(...inks: Ink[]): Project {
  const project = createSampleProject();
  project.pages[0]!.sketch.desktop = structuredClone(inks);
  return project;
}

afterEach(() => vi.unstubAllGlobals());

describe('a drawing in the output', () => {
  it('explains the page in the prompt and never reaches the site', () => {
    const project = drawn(ARROW, NOTE);
    const prompt = generatePrompt(project, { target: 'codex', pageIds: project.pages.map((page) => page.id) });
    expect(prompt).toContain('### Hand-drawn explanation');
    expect(prompt).toMatch(/- Arrow from .+ to .+: “Then <b>pay<\/b>”\./);
    expect(prompt).toContain('`drawing-1-home-desktop.png`');
    expect(prompt.match(/### Hand-drawn explanation/g)).toHaveLength(1);
    expect(compileSite(project).html).toBe(compileSite(createSampleProject()).html.replaceAll(createSampleProject().id, project.id));
  });

  it('reaches the change prompt when it is edited', () => {
    const before = createSampleProject();
    const after = structuredClone(before);
    after.pages[0]!.sketch.desktop = [NOTE];
    expect(generateChangePrompt(before, after, 'codex')).toContain('New in the hand-drawn explanation: Note at');
  });

  it('draws a picture without letting a note become markup', () => {
    const project = drawn(ARROW, NOTE);
    const svg = sketchSvg(project, project.pages[0]!, 'desktop');
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    expect(doc.querySelector('parsererror')).toBeNull();
    expect(doc.querySelector('b')).toBeNull();
    expect(doc.querySelectorAll('polyline')).toHaveLength(1);
    expect(sketchPictures(project, [project.pages[1]!.id])).toEqual([]);
  });

  it('loads files saved before drawings existed and rejects broken ink', () => {
    const old: Partial<Page> = createSampleProject().pages[0]!;
    delete old.sketch;
    delete old.seo;
    const project = createSampleProject();
    const load = (page: object) => projectSchema.safeParse({ ...project, pages: [page] });
    expect(load(old).data?.pages[0]).toMatchObject({ sketch: { desktop: [], mobile: [] }, seo: { title: '', description: '' } });
    expect(load({ ...old, sketch: { desktop: [{ ...ARROW, points: [1, 2, 3] }], mobile: [] } }).success).toBe(false);
    expect(load({ ...old, sketch: { desktop: [{ ...NOTE, color: 'url(x)' }], mobile: [] } }).success).toBe(false);
  });

  it('returns to where it was when the site is mirrored twice', () => {
    const project = drawn(ARROW, NOTE);
    mirrorProject(project, 'ar');
    expect(project.pages[0]!.sketch.desktop).not.toEqual([ARROW, NOTE]);
    mirrorProject(project, 'en');
    expect(project.pages[0]!.sketch.desktop).toEqual([ARROW, NOTE]);
  });
});

describe('actionsFromSketch', () => {
  it('turns a named frame into a page and links the element the arrow starts from', () => {
    const project = createSampleProject();
    const page = project.pages[0]!;
    const button = page.elements.find((element) => element.component === 'button' && element.frames.desktop)!;
    page.canvasHeight.desktop = 4000;
    const { x, y, width, height } = button.frames.desktop!;
    const [startX, startY] = [x + width / 2, y + height / 2];
    page.sketch.desktop = [
      { ...ARROW, id: 'frame', points: [300, 3400, 700, 3402, 698, 3800, 302, 3798, 300, 3405] },
      { ...NOTE, x: 500, y: 3600, text: 'Checkout' },
      { ...ARROW, points: [startX, startY, 500, 3390, 460, 3340, 500, 3390, 540, 3340] },
    ];
    const actions = actionsFromSketch(readSketch(page, 'desktop', 'ltr'), project, page);
    expect(actions).toEqual([
      { type: 'addPage', name: 'Checkout' },
      { type: 'setBehavior', page: 'Home', target: button.name, click: 'navigate', clickTarget: 'Checkout' },
    ]);
    applyActions(project, actions, { activePageId: page.id, selectedIds: [] });
    expect(button.behavior.click.targetPageId).toBe(project.pages.find(({ name }) => name === 'Checkout')?.id);
  });
});

describe('completeWithPictures', () => {
  const settings = (providerId: AiSettings['providerId'], baseUrl: string): AiSettings => ({ providerId, baseUrl, model: 'm', apiKey: 'k', rememberKey: false });
  const request = { system: 's', user: 'u', images: ['QUJD'] };

  function stub(...replies: Response[]) {
    const fetchMock = vi.fn<(url: string, init: { body: string }) => Promise<Response>>(() => Promise.resolve(replies.shift()!));
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  it('sends the picture in the format of each protocol', async () => {
    const anthropic = stub(Response.json({ content: [{ type: 'text', text: 'ok' }] }));
    await completeWithPictures(settings('anthropic', 'https://a.example/v1'), request);
    expect(JSON.parse(anthropic.mock.calls[0]![1].body)).toMatchObject({ messages: [{ content: [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'QUJD' } }, { type: 'text', text: 'u' }] }] });

    const gemini = stub(Response.json({ candidates: [{ content: { parts: [{ text: 'ok' }] } }] }));
    await completeWithPictures(settings('gemini', 'https://g.example/v1'), request);
    expect(JSON.parse(gemini.mock.calls[0]![1].body)).toMatchObject({ contents: [{ parts: [{ inlineData: { mimeType: 'image/png', data: 'QUJD' } }, { text: 'u' }] }] });

    const openai = stub(Response.json({ choices: [{ message: { content: 'ok' } }] }));
    await completeWithPictures(settings('openai', 'https://o.example/v1'), request);
    expect(JSON.parse(openai.mock.calls[0]![1].body)).toMatchObject({ messages: [{}, { content: [{ type: 'text', text: 'u' }, { type: 'image_url', image_url: { url: 'data:image/png;base64,QUJD' } }] }] });
  });

  it('asks again without the picture when the model cannot see, but not for a bad key', async () => {
    const blind = stub(new Response('no images', { status: 400 }), Response.json({ choices: [{ message: { content: 'ok' } }] }));
    expect(await completeWithPictures(settings('openai', 'https://o.example/v1'), request)).toEqual({ text: 'ok', sawPictures: false });
    expect(blind.mock.calls[1]![1].body).not.toContain('QUJD');

    const refused = stub(new Response('', { status: 401 }));
    await expect(completeWithPictures(settings('openai', 'https://o.example/v1'), request)).rejects.toMatchObject({ kind: 'auth' });
    expect(refused).toHaveBeenCalledTimes(1);
  });
});
