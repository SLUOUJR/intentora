import { listModels } from '../client';
import { PROVIDERS } from '../providers';
import type { AiSettings } from '../settings';

export const RECOMMENDED_MODEL = 'qwen3.5:4b';
export const OLLAMA_DOWNLOAD_URL = 'https://ollama.com/download';

const DETECT_TIMEOUT_MS = 4000;
// Families that follow instructions well in Arabic and English, best first.
const PREFERRED = [/^qwen3\.5/, /^qwen3/, /^gemma/, /^qwen/, /^llama3/, /^mistral/];

export function pickModel(models: string[]): string | null {
  const usable = models.filter((model) => !/embed|rerank|whisper|coder:.*base/i.test(model));
  for (const family of PREFERRED) {
    const match = usable.find((model) => family.test(model.split('/').at(-1) ?? model));
    if (match) return match;
  }
  return usable[0] ?? null;
}

export type LocalModel = { status: 'ready'; settings: AiSettings } | { status: 'noModel' } | { status: 'notRunning' };

// Looks for a free model runtime on this computer. No key is involved, and
// the design never leaves the machine when one is used.
export async function findLocalModel(): Promise<LocalModel> {
  let running = false;
  for (const providerId of ['ollama', 'lmStudio'] as const) {
    const settings: AiSettings = { providerId, baseUrl: PROVIDERS[providerId].baseUrl, model: '', apiKey: '', rememberKey: false };
    try {
      const model = pickModel(await listModels(settings, AbortSignal.timeout(DETECT_TIMEOUT_MS)));
      running = true;
      if (model) return { status: 'ready', settings: { ...settings, model } };
    } catch {
      // Not running or not reachable from this page; try the next runtime.
    }
  }
  return { status: running ? 'noModel' : 'notRunning' };
}
