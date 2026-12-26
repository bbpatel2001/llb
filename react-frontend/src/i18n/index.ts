import en from './locales/en.json';
import gu from './locales/gu.json';
import mr from './locales/mr.json';
import hi from './locales/hi.json';
import ta from './locales/ta.json';
import te from './locales/te.json';
import or from './locales/or.json';
import kn from './locales/kn.json';

export const LOCALE_STORAGE_KEY = 'llb_locale';

export const supportedLocales = ['en', 'gu', 'mr', 'hi', 'ta', 'te', 'or', 'kn'] as const;
export type Locale = (typeof supportedLocales)[number];

export type TranslationKey = keyof typeof en;

const translations: Record<Locale, Partial<Record<TranslationKey, string>>> = {
  en,
  gu,
  mr,
  hi,
  ta,
  te,
  or,
  kn,
};

export function isLocale(value: string | null): value is Locale {
  return typeof value === 'string' && (supportedLocales as readonly string[]).includes(value);
}

export function translate(locale: Locale, key: TranslationKey, variables: Record<string, string | number> = {}): string {
  const template = translations[locale]?.[key] || en[key];
  return template.replace(/\{(\w+)\}/g, (_match, variable: string) => String(variables[variable] ?? `{${variable}}`));
}
