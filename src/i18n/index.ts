import { useEffect } from 'react';
import { create } from 'zustand';
import type { MessageKey } from './locales/en';
import { DEFAULT_LOCALE, LOCALES, isLocale, type Locale } from './locales';

const STORAGE_KEY = 'intentora.locale';

function readStoredLocale(): Locale {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return isLocale(stored) ? stored : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

interface LocaleState {
  locale: Locale;
  setLocale: (locale: Locale) => void;
}

export const useLocaleStore = create<LocaleState>((set) => ({
  locale: readStoredLocale(),
  setLocale: (locale) => {
    try {
      localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      // Private browsing can block storage; the choice still applies for this session.
    }
    set({ locale });
  },
}));

export type Translate = (key: MessageKey, params?: Record<string, string | number>) => string;

export function translate(locale: Locale, key: MessageKey, params?: Record<string, string | number>): string {
  const template = LOCALES[locale].messages[key];
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}

export function useT(): Translate {
  const locale = useLocaleStore((state) => state.locale);
  return (key, params) => translate(locale, key, params);
}

export function useDocumentLocale(): void {
  const locale = useLocaleStore((state) => state.locale);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = LOCALES[locale].dir;
  }, [locale]);
}

export function nextLocale(current: Locale): Locale {
  const codes = Object.keys(LOCALES) as Locale[];
  return codes[(codes.indexOf(current) + 1) % codes.length] ?? DEFAULT_LOCALE;
}

export { LOCALES, type Locale, type MessageKey };
