import en from './locales/en.json';
import gu from './locales/gu.json';
import mr from './locales/mr.json';
import hi from './locales/hi.json';
import ta from './locales/ta.json';
import te from './locales/te.json';
import or from './locales/or.json';
import kn from './locales/kn.json';
import pa from './locales/pa.json';
import as from './locales/as.json';
import bn from './locales/bn.json';
import bodo from './locales/bodo.json';
import doi from './locales/doi.json';
import ks from './locales/ks.json';
import kok from './locales/kok.json';
import ml from './locales/ml.json';
import mni from './locales/mni.json';
import ne from './locales/ne.json';
import sant from './locales/sant.json';

export const LOCALE_STORAGE_KEY = 'llb_locale';

export const supportedLocales = ['en', 'as', 'bn', 'bodo', 'doi', 'gu', 'hi', 'kn', 'kok', 'ks', 'ml', 'mni', 'mr', 'ne', 'or', 'pa', 'sant', 'ta', 'te'] as const;
export type Locale = (typeof supportedLocales)[number];
export const localeLabels: Record<Locale, string> = {
  en: 'English', as: 'অসমীয়া', bn: 'বাংলা', bodo: 'बड़ो', doi: 'डोगरी', gu: 'ગુજરાતી', hi: 'हिन्दी',
  kn: 'ಕನ್ನಡ', kok: 'कोंकणी', ks: 'कॉशुर / کٲشُر', ml: 'മലയാളം', mni: 'মৈতৈলোন্', mr: 'मराठी', ne: 'नेपाली',
  or: 'ଓଡ଼ିଆ', pa: 'ਪੰਜਾਬੀ', sant: 'संताली', ta: 'தமிழ்', te: 'తెలుగు',
};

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
  as, bn, bodo, doi, ks, kok, ml, mni, ne, pa, sant,
};

export function isLocale(value: string | null): value is Locale {
  return typeof value === 'string' && (supportedLocales as readonly string[]).includes(value);
}

export function translate(locale: Locale, key: TranslationKey, variables: Record<string, string | number> = {}): string {
  const template = translations[locale]?.[key] || en[key];
  return template.replace(/\{(\w+)\}/g, (_match, variable: string) => String(variables[variable] ?? `{${variable}}`));
}

