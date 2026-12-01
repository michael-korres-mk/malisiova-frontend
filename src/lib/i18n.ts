import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import el from '@/locales/el.json'
import en from '@/locales/en.json'

export type Language = 'el' | 'en'

export function storedLanguage(): Language {
  try {
    return localStorage.getItem('language') === 'en' ? 'en' : 'el'
  } catch {
    return 'el'
  }
}

export function setLanguage(language: Language) {
  try {
    localStorage.setItem('language', language)
  } catch {
    // The choice simply isn't remembered.
  }
  document.documentElement.lang = language
  return i18n.changeLanguage(language)
}

// The locale files use flat keys that may contain dots,
// and "{name}" placeholders, so the separators and interpolation markers are set to match.
i18n.use(initReactI18next).init({
  resources: { el: { translation: el }, en: { translation: en } },
  lng: storedLanguage(),
  fallbackLng: 'el',
  keySeparator: false,
  nsSeparator: false,
  interpolation: { escapeValue: false, prefix: '{', suffix: '}' },
  returnNull: false,
})
document.documentElement.lang = i18n.language

/**
 * Marks a translation key that is stored as a value (a button title, a breadcrumb, a validation message) and
 * translated where it is shown, so the key extractor (i18next-cli) finds it.
 */
export const tKey = <K extends string>(key: K): K => key

export default i18n
