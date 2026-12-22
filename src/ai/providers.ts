export type WireProtocol = 'openai' | 'anthropic' | 'gemini';

export interface ProviderPreset {
  label: string;
  protocol: WireProtocol;
  baseUrl: string;
  requiresKey: boolean;
  modelHint: string;
  // Where to create an API key; shown next to the key field.
  keyUrl?: string;
}

// Most hosted and local runtimes speak the OpenAI Chat Completions format, so a
// preset is just a base URL; Anthropic and Gemini use their native APIs because
// those are the ones that accept direct browser requests.
export const PROVIDERS = {
  openai: { label: 'OpenAI', protocol: 'openai', baseUrl: 'https://api.openai.com/v1', requiresKey: true, modelHint: 'gpt-…', keyUrl: 'https://platform.openai.com/api-keys' },
  anthropic: { label: 'Anthropic', protocol: 'anthropic', baseUrl: 'https://api.anthropic.com/v1', requiresKey: true, modelHint: 'claude-…', keyUrl: 'https://console.anthropic.com/settings/keys' },
  gemini: { label: 'Google Gemini', protocol: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', requiresKey: true, modelHint: 'gemini-…', keyUrl: 'https://aistudio.google.com/apikey' },
  openrouter: { label: 'OpenRouter', protocol: 'openai', baseUrl: 'https://openrouter.ai/api/v1', requiresKey: true, modelHint: 'provider/model', keyUrl: 'https://openrouter.ai/settings/keys' },
  opencodeZen: { label: 'OpenCode Zen', protocol: 'openai', baseUrl: 'https://opencode.ai/zen/v1', requiresKey: true, modelHint: 'model id' },
  groq: { label: 'Groq', protocol: 'openai', baseUrl: 'https://api.groq.com/openai/v1', requiresKey: true, modelHint: 'model id' },
  mistral: { label: 'Mistral', protocol: 'openai', baseUrl: 'https://api.mistral.ai/v1', requiresKey: true, modelHint: 'mistral-…' },
  deepseek: { label: 'DeepSeek', protocol: 'openai', baseUrl: 'https://api.deepseek.com/v1', requiresKey: true, modelHint: 'deepseek-…' },
  xai: { label: 'xAI', protocol: 'openai', baseUrl: 'https://api.x.ai/v1', requiresKey: true, modelHint: 'grok-…' },
  ollama: { label: 'Ollama (local)', protocol: 'openai', baseUrl: 'http://localhost:11434/v1', requiresKey: false, modelHint: 'llama3.2, qwen3, …' },
  lmStudio: { label: 'LM Studio (local)', protocol: 'openai', baseUrl: 'http://localhost:1234/v1', requiresKey: false, modelHint: 'loaded model id' },
  custom: { label: 'OpenAI-compatible', protocol: 'openai', baseUrl: '', requiresKey: false, modelHint: 'model id' },
} as const satisfies Record<string, ProviderPreset>;

export type ProviderId = keyof typeof PROVIDERS;
export const PROVIDER_IDS = Object.keys(PROVIDERS) as ProviderId[];

export function isProviderId(value: unknown): value is ProviderId {
  return typeof value === 'string' && Object.hasOwn(PROVIDERS, value);
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

// A key sent over plain HTTP to a remote host would travel unencrypted, so only
// HTTPS or loopback addresses are accepted.
export function validateBaseUrl(raw: string): URL | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.username || url.password || url.search || url.hash) return null;
  if (url.protocol === 'https:') return url;
  if (url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname)) return url;
  return null;
}
