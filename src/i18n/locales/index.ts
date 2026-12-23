import { ar } from './ar';
import { en, type Messages } from './en';

export interface LocaleDefinition {
  label: string;
  dir: 'ltr' | 'rtl';
  messages: Messages;
}

// Adding a language means adding a messages file and one entry here.
export const LOCALES = {
  en: { label: 'English', dir: 'ltr', messages: en },
  ar: { label: 'العربية', dir: 'rtl', messages: ar },
} satisfies Record<string, LocaleDefinition>;

export type Locale = keyof typeof LOCALES;
export const DEFAULT_LOCALE: Locale = 'en';

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && Object.hasOwn(LOCALES, value);
}
