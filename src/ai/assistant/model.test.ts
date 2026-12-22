import { afterEach, describe, expect, it, vi } from 'vitest';
import { createProject } from '../../model/factory';
import { createSampleProject } from '../../model/sample';
import { AiError } from '../client';
import type { AiSettings } from '../settings';
import { applyActions } from './apply';
import { pickModel } from './localModel';
import { askModel, describeDesign, parseModelReply } from './model';
import { buildActions } from './skills';

const OLLAMA: AiSettings = { providerId: 'ollama', baseUrl: 'http://localhost:11434/v1', model: 'qwen3.5:4b', apiKey: '', rememberKey: false };

afterEach(() => vi.unstubAllGlobals());

function stubReply(content: string) {
  const fetchMock = vi.fn<(url: string, init: { body: string }) => Promise<Response>>(() => Promise.resolve(new Response(JSON.stringify({ message: { content }, done_reason: 'stop' }))));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('parseModelReply', () => {
  it('keeps valid actions and counts the ones it drops', () => {
    const { actions, dropped } = parseModelReply('Sure!\n```json\n{"reply":"ok","actions":[{"type":"fixIssues"},{"type":"setTheme","primary":"blue"},{"type":"eval","code":"x"}]}\n```');
    expect(actions).toEqual([{ type: 'fixIssues' }]);
    expect(dropped).toBe(2);
  });

  it('accepts a plain answer without actions and rejects prose', () => {
    expect(parseModelReply('{"reply":"What is it for?"}').actions).toEqual([]);
    expect(() => parseModelReply('I cannot do that')).toThrow(AiError);
  });
});

describe('askModel', () => {
  it('asks Ollama for schema-bound JSON with a context that fits the design', async () => {
    const fetchMock = stubReply('{"reply":"تم","actions":[{"type":"addSection","section":{"kind":"faq"}}]}');
    const project = createSampleProject();
    const { actions } = await askModel(OLLAMA, project, { activePageId: project.pages[0]!.id, selectedIds: [] }, [{ role: 'user', text: 'ضيف أسئلة' }]);
    expect(actions).toEqual([{ type: 'addSection', section: { kind: 'faq' } }]);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('http://localhost:11434/api/chat');
    const body = JSON.parse(init.body) as { think: boolean; format: { type: string }; options: { num_ctx: number } };
    expect(body).toMatchObject({ think: false, format: { type: 'object' }, options: { num_ctx: 8192 } });
  });

  it('keeps the request small enough for a small context window', async () => {
    const fetchMock = stubReply('{"reply":"ok","actions":[]}');
    const project = createProject('Site');
    applyActions(project, buildActions('store', 'ar'), { activePageId: '', selectedIds: [] });
    await askModel(OLLAMA, project, { activePageId: project.pages[0]!.id, selectedIds: [] }, [{ role: 'user', text: 'x'.repeat(2000) }]);
    const { messages } = JSON.parse(fetchMock.mock.calls[0]![1].body) as { messages: { content: string }[] };
    const size = messages.reduce((total, message) => total + message.content.length, 0);
    // About 4000 tokens stay free for the answer in the 8192-token window.
    expect(size).toBeLessThan(11_000);
  });

  it('describes the selection but never sends image data', () => {
    const project = createSampleProject();
    const element = project.pages[0]!.elements[1]!;
    element.imageData = 'data:image/png;base64,AAAA';
    const summary = describeDesign(project, { activePageId: project.pages[0]!.id, selectedIds: [element.id] });
    expect(JSON.parse(summary)).toMatchObject({ selected: [element.name] });
    expect(summary).not.toContain('base64');
  });
});

describe('pickModel', () => {
  it('prefers models that follow instructions and skips embeddings', () => {
    expect(pickModel(['nomic-embed-text', 'llama3.2', 'qwen3.5:4b'])).toBe('qwen3.5:4b');
    expect(pickModel(['nomic-embed-text'])).toBeNull();
    expect(pickModel([])).toBeNull();
  });
});
