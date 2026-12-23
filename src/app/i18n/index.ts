/**
 * i18n setup. Importing this module initialises i18next in the language last applied
 * from the server, or else the device language, so screens shown before login are
 * translated; LanguageProvider then applies the server's language setting.
 *
 * Conventions:
 * - A feature's strings live in `locales/<lang>/<feature>.ts`, one flat module per
 *   language, and are addressed as `t('<feature>:<key>')` from a plain
 *   `useTranslation()`. Unprefixed keys come from `common`.
 * - Outside components use `i18n.t(...)` at call time, never at module load: the
 *   language can still change.
 * - Plurals: define both `<key>_one` and `<key>_other` in every language, Chinese
 *   included, and call `t('<feature>:<key>', { count })`. Hermes has no
 *   Intl.PluralRules, so i18next asks for `_one` when count is 1 in any language and
 *   would otherwise fall back to English.
 */

import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getDeviceLanguage } from './deviceLocale';
import { getCachedLanguage } from './languageCache';
import { en } from './locales/en';
import { es } from './locales/es';
import { zh } from './locales/zh';
import type { LocaleResources } from './types';

/** Locale codes supported by the language picker. */
export const SUPPORTED_LOCALE_CODES = ['en', 'es', 'zh'] as const;
export type SupportedLocaleCode = (typeof SUPPORTED_LOCALE_CODES)[number];
const DEFAULT_LOCALE_CODE: SupportedLocaleCode = 'en';

const SUPPORTED_LOCALE_CODES_SET = new Set<string>(SUPPORTED_LOCALE_CODES);

export function isSupportedLocaleCode(value: unknown): value is SupportedLocaleCode {
  return typeof value === 'string' && SUPPORTED_LOCALE_CODES_SET.has(value);
}

export function normalizeLocaleCode(
  value: unknown,
  fallback: SupportedLocaleCode = DEFAULT_LOCALE_CODE
): SupportedLocaleCode {
  return isSupportedLocaleCode(value) ? value : fallback;
}

/** Translation key of each locale's display name, for the picker. */
export const LOCALE_LABEL_KEYS = {
  en: 'languageEn',
  es: 'languageEs',
  zh: 'languageZh',
} as const satisfies Record<SupportedLocaleCode, keyof typeof en.common>;

export const resources: Record<SupportedLocaleCode, LocaleResources> = { en, es, zh };

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources,
    lng: normalizeLocaleCode(getCachedLanguage(), normalizeLocaleCode(getDeviceLanguage())),
    fallbackLng: DEFAULT_LOCALE_CODE,
    ns: Object.keys(en),
    defaultNS: 'common',
    interpolation: { escapeValue: false },
  });
}

export { i18n };
