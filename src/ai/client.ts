import { PROVIDERS, validateBaseUrl } from './providers';
import type { AiSettings } from './settings';

export type AiErrorKind = 'config' | 'auth' | 'rateLimit' | 'network' | 'server' | 'badResponse' | 'truncated' | 'aborted' | 'timeout';

export class AiError extends Error {
  readonly kind: AiErrorKind;

  constructor(kind: AiErrorKind, detail?: string) {
    super(detail ? `${kind}: ${detail}` : kind);
    this.kind = kind;
  }
}

export interface CompletionRequest {
  system: string;
  user: string;
  // Base64 PNG pictures shown to the model along with the text.
  images?: string[];
  maxTokens?: number;
  // Describes the expected JSON. Used by runtimes that can enforce it.
  jsonSchema?: object;
  timeoutMs?: number;
  signal?: AbortSignal;
}

const REQUEST_TIMEOUT_MS = 120_000;
const MAX_RESPONSE_CHARS = 400_000;
const DEFAULT_MAX_TOKENS = 4096;
// Ollama defaults to 4k tokens on most laptops, too small for a design plus a reply.
const LOCAL_CONTEXT_TOKENS = 8192;

function joinUrl(base: URL, path: string): string {
  return `${base.href.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}

function bearer(settings: AiSettings): Record<string, string> {
  return settings.apiKey.trim() ? { Authorization: `Bearer ${settings.apiKey.trim()}` } : {};
}

function anthropicHeaders(settings: AiSettings): Record<string, string> {
  return {
    'x-api-key': settings.apiKey.trim(),
    'anthropic-version': '2023-06-01',
    // Required by Anthropic for requests made directly from a browser with the user's own key.
    'anthropic-dangerous-direct-browser-access': 'true',
  };
}

async function send(url: string, init: RequestInit, signal?: AbortSignal, timeoutMs = REQUEST_TIMEOUT_MS): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(new AiError('timeout')), timeoutMs);
  const forwardAbort = () => controller.abort(new AiError('aborted'));
  signal?.addEventListener('abort', forwardAbort, { once: true });

  let response: Response;
  try {
    response = await fetch(url, { ...init, signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
  } catch {
    const reason: unknown = controller.signal.reason;
    throw reason instanceof AiError ? reason : new AiError('network');
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', forwardAbort);
  }

  if (response.status === 401 || response.status === 403) throw new AiError('auth', String(response.status));
  if (response.status === 429) throw new AiError('rateLimit');
  if (!response.ok) throw new AiError('server', String(response.status));
  try {
    return await response.json();
  } catch {
    throw new AiError('badResponse');
  }
}

function requireBase(settings: AiSettings): URL {
  const base = validateBaseUrl(settings.baseUrl);
  if (!base || !settings.model.trim()) throw new AiError('config');
  if (PROVIDERS[settings.providerId].requiresKey && !settings.apiKey.trim()) throw new AiError('config');
  return base;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function textParts(parts: unknown, key: string): string {
  return asArray(parts)
    .map((part) => asRecord(part)[key])
    .filter((text): text is string => typeof text === 'string')
    .join('');
}

export function extractCompletionText(protocol: 'openai' | 'anthropic' | 'gemini', body: unknown): string {
  const root = asRecord(body);
  let text: string;
  let stopReason: unknown;
  if (protocol === 'openai') {
    const choice = asRecord(asArray(root.choices)[0]);
    const message = asRecord(choice.message);
    text = typeof message.content === 'string' ? message.content : textParts(message.content, 'text');
    stopReason = choice.finish_reason;
  } else if (protocol === 'anthropic') {
    text = textParts(root.content, 'text');
    stopReason = root.stop_reason;
  } else {
    const candidate = asRecord(asArray(root.candidates)[0]);
    text = textParts(asRecord(candidate.content).parts, 'text');
    stopReason = candidate.finishReason;
  }
  // A reply cut at the token limit looks complete but silently drops requirements.
  if (stopReason === 'length' || stopReason === 'max_tokens' || stopReason === 'MAX_TOKENS') throw new AiError('truncated');
  if (!text.trim()) throw new AiError('badResponse');
  return text.slice(0, MAX_RESPONSE_CHARS);
}

// Many models read text only and refuse a request that holds a picture. The text
// always describes the picture too, so the request is repeated without it.
export async function completeWithPictures(settings: AiSettings, request: CompletionRequest): Promise<{ text: string; sawPictures: boolean }> {
  const sawPictures = (request.images?.length ?? 0) > 0;
  try {
    return { text: await complete(settings, request), sawPictures };
  } catch (error) {
    if (!sawPictures || !(error instanceof AiError) || error.kind !== 'server') throw error;
    return { text: await complete(settings, { ...request, images: [] }), sawPictures: false };
  }
}

export async function complete(settings: AiSettings, request: CompletionRequest): Promise<string> {
  const base = requireBase(settings);
  const { protocol } = PROVIDERS[settings.providerId];
  const model = settings.model.trim();
  const maxTokens = request.maxTokens ?? DEFAULT_MAX_TOKENS;
  const images = request.images ?? [];
  const json = { 'Content-Type': 'application/json' };

  if (protocol === 'anthropic') {
    const body = await send(
      joinUrl(base, 'messages'),
      {
        method: 'POST',
        headers: { ...json, ...anthropicHeaders(settings) },
        body: JSON.stringify({
          model,
          max_tokens: maxTokens,
          system: request.system,
          messages: [
            {
              role: 'user',
              content: images.length > 0 ? [...images.map((data) => ({ type: 'image', source: { type: 'base64', media_type: 'image/png', data } })), { type: 'text', text: request.user }] : request.user,
            },
          ],
        }),
      },
      request.signal,
      request.timeoutMs,
    );
    return extractCompletionText(protocol, body);
  }

  if (protocol === 'gemini') {
    const body = await send(
      joinUrl(base, `models/${encodeURIComponent(model)}:generateContent`),
      {
        method: 'POST',
        headers: { ...json, 'x-goog-api-key': settings.apiKey.trim() },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: request.system }] },
          contents: [{ role: 'user', parts: [...images.map((data) => ({ inlineData: { mimeType: 'image/png', data } })), { text: request.user }] }],
          generationConfig: { maxOutputTokens: maxTokens },
        }),
      },
      request.signal,
      request.timeoutMs,
    );
    return extractCompletionText(protocol, body);
  }

  // Ollama's own endpoint can enforce a schema, widen the context and skip
  // thinking, which its OpenAI-compatible one does not do reliably.
  if (settings.providerId === 'ollama' && request.jsonSchema) {
    const body = await send(
      new URL('/api/chat', base).href,
      {
        method: 'POST',
        headers: json,
        body: JSON.stringify({
          model,
          stream: false,
          think: false,
          format: request.jsonSchema,
          options: { num_ctx: LOCAL_CONTEXT_TOKENS, num_predict: maxTokens, temperature: 0.2 },
          messages: [
            { role: 'system', content: request.system },
            { role: 'user', content: request.user, ...(images.length > 0 ? { images } : {}) },
          ],
        }),
      },
      request.signal,
      request.timeoutMs,
    );
    const { message, done_reason: finish_reason } = asRecord(body);
    return extractCompletionText('openai', { choices: [{ message, finish_reason }] });
  }

  const body = await send(
    joinUrl(base, 'chat/completions'),
    {
      method: 'POST',
      headers: { ...json, ...bearer(settings) },
      body: JSON.stringify({
        model,
        // OpenAI's reasoning models reject max_tokens; other compatible servers expect it.
        [settings.providerId === 'openai' ? 'max_completion_tokens' : 'max_tokens']: maxTokens,
        messages: [
          { role: 'system', content: request.system },
          {
            role: 'user',
            content: images.length > 0 ? [{ type: 'text', text: request.user }, ...images.map((data) => ({ type: 'image_url', image_url: { url: `data:image/png;base64,${data}` } }))] : request.user,
          },
        ],
      }),
    },
    request.signal,
    request.timeoutMs,
  );
  return extractCompletionText(protocol, body);
}

export async function listModels(settings: AiSettings, signal?: AbortSignal): Promise<string[]> {
  const base = validateBaseUrl(settings.baseUrl);
  if (!base) throw new AiError('config');
  const { protocol } = PROVIDERS[settings.providerId];
  const headers =
    protocol === 'anthropic' ? anthropicHeaders(settings) : protocol === 'gemini' ? { 'x-goog-api-key': settings.apiKey.trim() } : bearer(settings);
  const body = asRecord(await send(joinUrl(base, protocol === 'anthropic' ? 'models?limit=100' : 'models'), { headers }, signal));

  const ids =
    protocol === 'gemini'
      ? asArray(body.models)
          .map(asRecord)
          .filter((model) => asArray(model.supportedGenerationMethods).includes('generateContent'))
          .map((model) => (typeof model.name === 'string' ? model.name.replace(/^models\//, '') : ''))
      : asArray(body.data).map((model) => {
          const id = asRecord(model).id;
          return typeof id === 'string' ? id : '';
        });
  return [...new Set(ids.filter(Boolean))].sort();
}
