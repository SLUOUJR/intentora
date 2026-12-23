import { describe, expect, it } from 'vitest';
import { nextLocale, translate } from '.';
import { LOCALES } from './locales';

describe('i18n', () => {
  it('defines every English key in every locale', () => {
    const reference = Object.keys(LOCALES.en.messages).sort();
    for (const [code, locale] of Object.entries(LOCALES)) {
      expect(Object.keys(locale.messages).sort(), code).toEqual(reference);
      for (const value of Object.values(locale.messages)) expect(value.trim(), code).not.toBe('');
    }
  });

  it('keeps placeholders consistent across locales', () => {
    const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
    for (const [key, english] of Object.entries(LOCALES.en.messages)) {
      expect(placeholders(LOCALES.ar.messages[key as keyof typeof LOCALES.en.messages]), key).toEqual(placeholders(english));
    }
  });

  it('interpolates parameters and leaves unknown placeholders intact', () => {
    expect(translate('en', 'pages.newName', { n: 3 })).toBe('Page 3');
    expect(translate('ar', 'pages.newName', { n: 3 })).toBe('صفحة 3');
    expect(translate('en', 'pages.newName')).toBe('Page {n}');
  });

  it('cycles through locales', () => {
    expect(nextLocale('en')).toBe('ar');
    expect(nextLocale('ar')).toBe('en');
  });
});
