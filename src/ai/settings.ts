import { create } from 'zustand';
import { z } from 'zod';
import { PROVIDERS, isProviderId, validateBaseUrl, type ProviderId } from './providers';

const SETTINGS_KEY = 'intentora.ai.settings';
const SECRET_KEY = 'intentora.ai.key';

export interface AiSettings {
  providerId: ProviderId;
  baseUrl: string;
  model: string;
  apiKey: string;
  // When false the key lives in sessionStorage and is gone when the tab closes.
  rememberKey: boolean;
}

const storedSettingsSchema = z.object({
  providerId: z.string(),
  baseUrl: z.string().max(500),
  model: z.string().max(200),
  rememberKey: z.boolean(),
});

function safeStorage(kind: 'local' | 'session'): Storage | null {
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

function readSettings(): AiSettings {
  const fallback: AiSettings = { providerId: 'openai', baseUrl: PROVIDERS.openai.baseUrl, model: '', apiKey: '', rememberKey: false };
  const raw = safeStorage('local')?.getItem(SETTINGS_KEY);
  if (!raw) return fallback;
  try {
    const parsed = storedSettingsSchema.safeParse(JSON.parse(raw));
    if (!parsed.success || !isProviderId(parsed.data.providerId)) return fallback;
    const { rememberKey } = parsed.data;
    const apiKey = safeStorage(rememberKey ? 'local' : 'session')?.getItem(SECRET_KEY) ?? '';
    return { ...parsed.data, providerId: parsed.data.providerId, apiKey };
  } catch {
    return fallback;
  }
}

function writeSettings(settings: AiSettings): void {
  const { apiKey, ...rest } = settings;
  safeStorage('local')?.setItem(SETTINGS_KEY, JSON.stringify(rest));
  const target = safeStorage(settings.rememberKey ? 'local' : 'session');
  const other = safeStorage(settings.rememberKey ? 'session' : 'local');
  other?.removeItem(SECRET_KEY);
  if (apiKey) target?.setItem(SECRET_KEY, apiKey);
  else target?.removeItem(SECRET_KEY);
}

interface AiSettingsState {
  settings: AiSettings;
  save: (settings: AiSettings) => void;
  forgetKey: () => void;
}

export const useAiSettings = create<AiSettingsState>((set, get) => ({
  settings: readSettings(),
  save: (settings) => {
    writeSettings(settings);
    set({ settings });
  },
  forgetKey: () => get().save({ ...get().settings, apiKey: '' }),
}));

export function isConfigured(settings: AiSettings): boolean {
  const preset = PROVIDERS[settings.providerId];
  return Boolean(validateBaseUrl(settings.baseUrl) && settings.model.trim() && (!preset.requiresKey || settings.apiKey.trim()));
}
