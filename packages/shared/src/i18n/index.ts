import type { Locale } from '../types';
import { en, SUPPORTED_LOCALES, type TranslationKey } from './en';
import { DICTIONARIES } from './translations';

export { SUPPORTED_LOCALES, en, type TranslationKey } from './en';
export type { LocaleOption, TranslationDict } from './en';
export type TranslateFn = (key: TranslationKey) => string;

const LOCALE_CODES = new Set<Locale>(['en', 'es', 'fr', 'de', 'ja', 'ko', 'zh', 'pt']);

export function detectBrowserLocale(): Locale {
  try {
    const saved = localStorage.getItem('parry_locale') as Locale | null;
    if (saved && LOCALE_CODES.has(saved)) return saved;
  } catch {
    // ignore
  }
  try {
    const langs = navigator.languages?.length ? navigator.languages : [navigator.language || 'en'];
    for (const raw of langs) {
      const base = raw.toLowerCase().split('-')[0] as Locale;
      if (LOCALE_CODES.has(base)) return base;
    }
  } catch {
    // ignore
  }
  return 'en';
}

export function getBcp47(locale: Locale): string {
  return SUPPORTED_LOCALES.find((l) => l.code === locale)?.bcp47 ?? 'en-US';
}

export function createTranslator(locale: Locale): TranslateFn {
  const dict = DICTIONARIES[locale] ?? en;
  return (key: TranslationKey): string => dict[key] ?? en[key];
}

export function formatLocaleNumber(locale: Locale, value: number, maxFractionDigits = 1): string {
  try {
    return new Intl.NumberFormat(getBcp47(locale), {
      maximumFractionDigits: maxFractionDigits,
    }).format(value);
  } catch {
    return String(value);
  }
}

export function formatLocaleCurrency(locale: Locale, amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(getBcp47(locale), {
      style: 'currency',
      currency,
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
}

export function formatLocaleDate(locale: Locale, isoDate: string): string {
  try {
    const d = new Date(isoDate);
    return new Intl.DateTimeFormat(getBcp47(locale), {
      month: 'short',
      day: 'numeric',
    }).format(d);
  } catch {
    return isoDate.slice(0, 10);
  }
}
