import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import HttpBackend from 'i18next-http-backend';
import LanguageDetector from 'i18next-browser-languagedetector';
import type { Language } from '../types/domain';

export const SUPPORTED_LANGUAGES: Language[] = ['en', 'ur'];
export const DEFAULT_LANGUAGE: Language = 'en';
export const RTL_LANGUAGES: Language[] = ['ur'];

void i18n
  .use(HttpBackend)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: SUPPORTED_LANGUAGES,
    backend: {
      loadPath: '/data/locales/{{lng}}.json',
    },
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: 'skillflow.language',
      caches: ['localStorage'],
    },
    interpolation: {
      escapeValue: false,
    },
    react: {
      useSuspense: false,
    },
  });

export function applyDirection(lang: string): void {
  const html = document.documentElement;
  const isRTL = RTL_LANGUAGES.includes(lang as Language);
  html.setAttribute('dir', isRTL ? 'rtl' : 'ltr');
  html.setAttribute('lang', lang);
}

i18n.on('languageChanged', applyDirection);
applyDirection(i18n.language || DEFAULT_LANGUAGE);

export default i18n;
