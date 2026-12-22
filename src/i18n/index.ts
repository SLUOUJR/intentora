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

// Latin digits in every locale: they match the code, routes and sizes shown
// beside them, whatever numbering the device is set to.
export function formatNumber(locale: Locale, value: number): string {
  return new Intl.NumberFormat(`${locale}-u-nu-latn`).format(value);
}

export function formatRelativeTime(locale: Locale, date: Date, now = new Date()): string {
  const seconds = Math.round((date.getTime() - now.getTime()) / 1000);
  const format = new Intl.RelativeTimeFormat(`${locale}-u-nu-latn`, { numeric: 'auto' });
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31_536_000],
    ['month', 2_592_000],
    ['day', 86_400],
    ['hour', 3600],
    ['minute', 60],
  ];
  for (const [unit, size] of steps) if (Math.abs(seconds) >= size) return format.format(Math.round(seconds / size), unit);
  return format.format(0, 'minute');
}

export function translate(locale: Locale, key: MessageKey, params?: Record<string, string | number>): string {
  const template = LOCALES[locale].messages[key];
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    if (value === undefined) return match;
    return typeof value === 'number' ? formatNumber(locale, value) : value;
  });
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
