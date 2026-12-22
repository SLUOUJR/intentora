import { create } from 'zustand';
import { fetchSettings, saveSettings } from '../api/library';
import { defaultSettings, parseSettings, type Settings } from './schema';

// The local copy only avoids a flash of default styling before the server replies.
const CACHE_KEY = 'intentora.settings';
const SAVE_DELAY_MS = 500;

interface SettingsStore {
  settings: Settings;
  saveFailed: boolean;
  load: () => Promise<void>;
  update: <Section extends keyof Settings>(section: Section, patch: Partial<Settings[Section]>) => void;
  replace: (settings: Settings) => void;
}

function readCache(): Settings {
  try {
    return parseSettings(JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null'));
  } catch {
    return defaultSettings();
  }
}

function writeCache(settings: Settings): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(settings));
  } catch {
    // Private browsing can block storage; the server copy is the one that counts.
  }
}

let timer: ReturnType<typeof setTimeout> | undefined;

export const useSettings = create<SettingsStore>((set, get) => ({
  settings: readCache(),
  saveFailed: false,
  load: async () => {
    const before = get().settings;
    const settings = (await fetchSettings()) ?? defaultSettings();
    // An edit made while the request was in flight is newer than the reply.
    if (get().settings !== before) return;
    writeCache(settings);
    set({ settings });
  },
  update: (section, patch) => {
    const { settings } = get();
    get().replace({ ...settings, [section]: { ...settings[section], ...patch } });
  },
  replace: (settings) => {
    writeCache(settings);
    set({ settings });
    clearTimeout(timer);
    timer = setTimeout(save, SAVE_DELAY_MS);
  },
}));

function save(): void {
  clearTimeout(timer);
  timer = undefined;
  saveSettings(useSettings.getState().settings).then(
    () => useSettings.setState({ saveFailed: false }),
    () => useSettings.setState({ saveFailed: true }),
  );
}

window.addEventListener('pagehide', () => {
  if (timer !== undefined) save();
});
