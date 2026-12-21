import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSampleProject } from '../model/sample';
import { AiError } from './client';
import type { AiSettings } from './settings';
import { buildSite, extractHtmlDocument, extractJson, reviewPage, suggestBehavior } from './tasks';

const settings: AiSettings = { providerId: 'openai', baseUrl: 'https://api.openai.com/v1', model: 'm', apiKey: 'k', rememberKey: false };

function reply(content: string) {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(JSON.stringify({ choices: [{ message: { content } }] })))));
}

afterEach(() => vi.unstubAllGlobals());

describe('AI tasks', () => {
  it('extracts JSON from fenced or chatty replies', () => {
    expect(extractJson('Sure!\n```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractJson('Here: {"a":{"b":2}} done')).toEqual({ a: { b: 2 } });
    expect(() => extractJson('no json')).toThrow(AiError);
  });

  it('validates suggested behavior and drops unknown page targets', async () => {
    const project = createSampleProject();
    const page = project.pages[0]!;
    const element = page.elements[3]!;
    const behavior = { ...element.behavior, click: { action: 'navigate', targetPageId: 'not-a-page', target: '', effect: 'ripple' } };
    reply(JSON.stringify(behavior));
    const result = await suggestBehavior(settings, project, page, element);
    expect(result.click.action).toBe('navigate');
    expect(result.click.targetPageId).toBeNull();
  });

  it('rejects behavior that does not match the schema', async () => {
    const project = createSampleProject();
    reply('{"appear":{"trigger":"teleport"}}');
    await expect(suggestBehavior(settings, project, project.pages[0]!, project.pages[0]!.elements[0]!)).rejects.toMatchObject({ kind: 'badResponse' });
  });

  it('parses review findings', async () => {
    const project = createSampleProject();
    reply('{"findings":[{"severity":"warning","element":"Hero","message":"No secondary action.","suggestion":"Add one."}]}');
    await expect(reviewPage(settings, project, project.pages[0]!, 'en')).resolves.toEqual([
      { severity: 'warning', element: 'Hero', message: 'No secondary action.', suggestion: 'Add one.' },
    ]);
  });
});

describe('site build', () => {
  const page = '<!DOCTYPE html><html lang="en"><head><title>Lumen</title></head><body><main>Hi</main></body></html>';

  it('extracts the document from a fenced or chatty reply', () => {
    expect(extractHtmlDocument(page)).toBe(page);
    expect(extractHtmlDocument(`Here is the site:\n\n\`\`\`html\n${page}\n\`\`\`\nEnjoy.`)).toBe(page);
  });

  it('flags a reply that stops before </html> as truncated', () => {
    expect(() => extractHtmlDocument('```html\n<!DOCTYPE html><html><body><main>')).toThrow(expect.objectContaining({ kind: 'truncated' }) as Error);
  });

  it('rejects a reply with no HTML document', () => {
    expect(() => extractHtmlDocument('Sorry, I cannot help with that.')).toThrow(AiError);
  });

  it('sends the whole design and returns the built page', async () => {
    reply(page);
    const project = createSampleProject();
    const fetchMock = vi.mocked(fetch);
    await expect(buildSite(settings, project)).resolves.toBe(page);
    const init = fetchMock.mock.calls[0]?.[1];
    const body = JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as { messages: { content: string }[] };
    for (const candidate of project.pages) expect(body.messages.at(-1)?.content).toContain(candidate.path);
  });
});
