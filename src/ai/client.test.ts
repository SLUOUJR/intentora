import { afterEach, describe, expect, it, vi } from 'vitest';
import { AiError, complete, extractCompletionText, listModels } from './client';
import { validateBaseUrl } from './providers';
import type { AiSettings } from './settings';

const settings = (patch: Partial<AiSettings>): AiSettings => ({
  providerId: 'openai',
  baseUrl: 'https://api.openai.com/v1',
  model: 'test-model',
  apiKey: 'sk-secret',
  rememberKey: false,
  ...patch,
});

function mockFetch(body: unknown, status = 200) {
  const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(() => Promise.resolve(new Response(JSON.stringify(body), { status })));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function lastCall(fetchMock: ReturnType<typeof mockFetch>) {
  const [url, init] = fetchMock.mock.calls.at(-1)!;
  return { url, headers: init?.headers as Record<string, string>, body: JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as Record<string, unknown> };
}

afterEach(() => vi.unstubAllGlobals());

describe('base URL validation', () => {
  it.each([
    ['https://api.openai.com/v1', true],
    ['http://localhost:11434/v1', true],
    ['http://127.0.0.1:1234/v1', true],
    ['http://example.com/v1', false],
    ['https://user:pass@example.com/v1', false],
    ['https://example.com/v1?key=1', false],
    ['javascript:alert(1)', false],
    ['not a url', false],
  ])('%s → %s', (url, valid) => {
    expect(Boolean(validateBaseUrl(url))).toBe(valid);
  });
});

describe('completion requests', () => {
  it('uses Chat Completions with a bearer key for OpenAI-compatible providers', async () => {
    const fetchMock = mockFetch({ choices: [{ message: { content: 'hello' } }] });
    await expect(complete(settings({ providerId: 'openrouter', baseUrl: 'https://openrouter.ai/api/v1/' }), { system: 's', user: 'u' })).resolves.toBe('hello');
    const call = lastCall(fetchMock);
    expect(call.url).toBe('https://openrouter.ai/api/v1/chat/completions');
    expect(call.headers.Authorization).toBe('Bearer sk-secret');
    expect(call.body).toMatchObject({ model: 'test-model', max_tokens: 4096, messages: [{ role: 'system', content: 's' }, { role: 'user', content: 'u' }] });
  });

  it('sends max_completion_tokens to OpenAI', async () => {
    const fetchMock = mockFetch({ choices: [{ message: { content: 'ok' } }] });
    await complete(settings({}), { system: 's', user: 'u', maxTokens: 10 });
    expect(lastCall(fetchMock).body).toMatchObject({ max_completion_tokens: 10 });
  });

  it('omits the authorization header for keyless local servers', async () => {
    const fetchMock = mockFetch({ choices: [{ message: { content: 'ok' } }] });
    await complete(settings({ providerId: 'ollama', baseUrl: 'http://localhost:11434/v1', apiKey: '' }), { system: 's', user: 'u' });
    expect(lastCall(fetchMock).headers.Authorization).toBeUndefined();
  });

  it('uses the Messages API for Anthropic', async () => {
    const fetchMock = mockFetch({ content: [{ type: 'text', text: 'hi ' }, { type: 'text', text: 'there' }] });
    const text = await complete(settings({ providerId: 'anthropic', baseUrl: 'https://api.anthropic.com/v1' }), { system: 's', user: 'u' });
    const call = lastCall(fetchMock);
    expect(text).toBe('hi there');
    expect(call.url).toBe('https://api.anthropic.com/v1/messages');
    expect(call.headers['x-api-key']).toBe('sk-secret');
    expect(call.headers['anthropic-dangerous-direct-browser-access']).toBe('true');
    expect(call.body).toMatchObject({ system: 's', messages: [{ role: 'user', content: 'u' }] });
  });

  it('uses generateContent for Gemini with the key in a header', async () => {
    const fetchMock = mockFetch({ candidates: [{ content: { parts: [{ text: 'gem' }] } }] });
    await complete(settings({ providerId: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-x' }), { system: 's', user: 'u' });
    const call = lastCall(fetchMock);
    expect(call.url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-x:generateContent');
    expect(call.url).not.toContain('sk-secret');
    expect(call.headers['x-goog-api-key']).toBe('sk-secret');
  });

  it('maps HTTP failures to typed errors without exposing the key', async () => {
    mockFetch({ error: 'nope' }, 401);
    const error = await complete(settings({}), { system: 's', user: 'u' }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(AiError);
    expect((error as AiError).kind).toBe('auth');
    expect(String(error)).not.toContain('sk-secret');

    mockFetch({}, 429);
    await expect(complete(settings({}), { system: 's', user: 'u' })).rejects.toMatchObject({ kind: 'rateLimit' });
    mockFetch({}, 500);
    await expect(complete(settings({}), { system: 's', user: 'u' })).rejects.toMatchObject({ kind: 'server' });
  });

  it('refuses incomplete settings before sending anything', async () => {
    const fetchMock = mockFetch({});
    await expect(complete(settings({ apiKey: '' }), { system: 's', user: 'u' })).rejects.toMatchObject({ kind: 'config' });
    await expect(complete(settings({ baseUrl: 'http://example.com/v1' }), { system: 's', user: 'u' })).rejects.toMatchObject({ kind: 'config' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports network failures and cancellation', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
    await expect(complete(settings({}), { system: 's', user: 'u' })).rejects.toMatchObject({ kind: 'network' });

    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init?: RequestInit) => new Promise((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('aborted'))))),
    );
    const controller = new AbortController();
    const pending = complete(settings({}), { system: 's', user: 'u', signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ kind: 'aborted' });
  });

  it.each([
    ['openai', { choices: [{ message: { content: '<html>' }, finish_reason: 'length' }] }],
    ['anthropic', { content: [{ type: 'text', text: '<html>' }], stop_reason: 'max_tokens' }],
    ['gemini', { candidates: [{ content: { parts: [{ text: '<html>' }] }, finishReason: 'MAX_TOKENS' }] }],
  ] as const)('reports a %s reply cut off by the token limit as truncated', async (providerId, body) => {
    mockFetch(body);
    await expect(complete(settings({ providerId }), { system: 's', user: 'u' })).rejects.toMatchObject({ kind: 'truncated' });
  });

  it('rejects empty replies', () => {
    expect(() => extractCompletionText('openai', { choices: [{ message: { content: '  ' } }] })).toThrow(AiError);
    expect(() => extractCompletionText('gemini', {})).toThrow(AiError);
  });
});

describe('model listing', () => {
  it('lists OpenAI-compatible models sorted and unique', async () => {
    mockFetch({ data: [{ id: 'b' }, { id: 'a' }, { id: 'a' }] });
    await expect(listModels(settings({}))).resolves.toEqual(['a', 'b']);
  });

  it('keeps only Gemini models that can generate content', async () => {
    mockFetch({
      models: [
        { name: 'models/gemini-chat', supportedGenerationMethods: ['generateContent'] },
        { name: 'models/embedder', supportedGenerationMethods: ['embedContent'] },
      ],
    });
    await expect(listModels(settings({ providerId: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta' }))).resolves.toEqual(['gemini-chat']);
  });
});
