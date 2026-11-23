import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import en from './messages/en.json'
import ru from './messages/ru.json'
import uz from './messages/uz.json'

export const SUPPORTED_LOCALES = ['uz', 'ru', 'en'] as const
export type Locale = (typeof SUPPORTED_LOCALES)[number]

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      uz: { translation: uz },
      ru: { translation: ru },
      en: { translation: en },
    },
    fallbackLng: 'uz',
    lng: 'uz',
    supportedLngs: [...SUPPORTED_LOCALES],
    // uz is the product default; only an explicit stored choice overrides it (no navigator).
    detection: { order: ['localStorage'], caches: ['localStorage'] },
    interpolation: { escapeValue: false },
  })

export default i18n
