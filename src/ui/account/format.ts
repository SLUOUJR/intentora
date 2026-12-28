import { formatNumber, type Locale } from '../../i18n';

const UNITS = ['B', 'KB', 'MB', 'GB'];

export function formatBytes(locale: Locale, bytes: number): string {
  const power = bytes < 1 ? 0 : Math.min(UNITS.length - 1, Math.floor(Math.log2(bytes) / 10));
  const value = bytes / 1024 ** power;
  return `${formatNumber(locale, value < 10 ? Math.round(value * 10) / 10 : Math.round(value))} ${UNITS[power] ?? ''}`;
}

// Keeps "50 MB" in reading order inside an Arabic sentence.
export const isolate = (text: string) => `\u2066${text}\u2069`;

export function formatDate(locale: Locale, iso: string): string {
  return new Intl.DateTimeFormat(`${locale}-u-nu-latn-ca-gregory`, { dateStyle: 'medium' }).format(new Date(iso));
}

const first = (text: string, names: [RegExp, string][]) => names.find(([pattern]) => pattern.test(text))?.[1];

// Order matters: Edge and Opera also claim to be Chrome, and Chrome claims to be Safari.
export function deviceName(userAgent: string): string | null {
  const browser = first(userAgent, [
    [/Edg/, 'Edge'],
    [/OPR/, 'Opera'],
    [/Firefox|FxiOS/, 'Firefox'],
    [/Chrome|CriOS/, 'Chrome'],
    [/Safari/, 'Safari'],
  ]);
  const system = first(userAgent, [
    [/iPhone/, 'iPhone'],
    [/iPad/, 'iPad'],
    [/Android/, 'Android'],
    [/Windows/, 'Windows'],
    [/Mac OS/, 'macOS'],
    [/Linux/, 'Linux'],
  ]);
  return [browser, system].filter(Boolean).join(' · ') || null;
}
