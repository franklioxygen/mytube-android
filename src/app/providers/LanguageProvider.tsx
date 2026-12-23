/**
 * Applies the server's language setting to i18n and caches it for the next start.
 * Until settings load (or when the server has no supported language) the cached or
 * device language chosen in ../i18n stays.
 */

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from '../../core/auth/AuthContext';
import { useSettingsQuery } from '../../core/repositories';
import {
  LOCALE_LABEL_KEYS,
  SUPPORTED_LOCALE_CODES,
  i18n,
  isSupportedLocaleCode,
  normalizeLocaleCode,
} from '../i18n';
import { cacheLanguage } from '../i18n/languageCache';

// Screens import the locale helpers from here.
export {
  LOCALE_LABEL_KEYS,
  SUPPORTED_LOCALE_CODES,
  isSupportedLocaleCode,
  normalizeLocaleCode,
};
export type { SupportedLocaleCode } from '../i18n';

interface LanguageContextValue {
  language: string;
  setLanguage: (lang: string) => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const { loading, loginRequired, hasValidSession } = useAuth();
  const [language, setLanguageState] = useState<string>(
    normalizeLocaleCode(i18n.language)
  );

  const canLoadSettingsLanguage = !loading && (!loginRequired || hasValidSession);
  const settingsQuery = useSettingsQuery({ enabled: canLoadSettingsLanguage });

  const setLanguage = useCallback((lang: string) => {
    const nextLanguage = normalizeLocaleCode(lang, normalizeLocaleCode(i18n.language));
    i18n.changeLanguage(nextLanguage);
    cacheLanguage(nextLanguage);
    setLanguageState(nextLanguage);
  }, []);

  useEffect(() => {
    const handleLanguageChanged = (nextLanguage: string) => {
      setLanguageState(normalizeLocaleCode(nextLanguage));
    };
    i18n.on('languageChanged', handleLanguageChanged);
    return () => {
      i18n.off('languageChanged', handleLanguageChanged);
    };
  }, []);

  useEffect(() => {
    const serverLanguage = settingsQuery.data?.language;
    if (!isSupportedLocaleCode(serverLanguage)) return;
    // Also when it is already showing: the device language may differ next time.
    cacheLanguage(serverLanguage);
    if (serverLanguage === language) return;
    setLanguage(serverLanguage);
  }, [settingsQuery.data?.language, language, setLanguage]);

  const value: LanguageContextValue = { language, setLanguage };

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
