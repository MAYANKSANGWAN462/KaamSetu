// Purpose: Starts the translations (i18next). Only the chosen language is downloaded. English
// follows when a text is missing in it, so nobody ever sees an empty place or a key.
//
// Texts are in locales/<code>/<area>.json and are used as t('<area>.<key>').
import i18next from 'i18next'
import { initReactI18next } from 'react-i18next'
import { phoneLanguage, savedLanguage } from './locales/languages'

// search.json is only needed when someone types, so utils/search.js loads it
const files = import.meta.glob(['./locales/*/*.json', '!./locales/*/search.json'])
const loading = {}

/** Downloads a language once. After a failure the next call tries again. */
export const loadLanguage = (code) => {
  if (i18next.hasResourceBundle(code, 'translation')) return Promise.resolve()
  loading[code] ??= Promise.all(
    Object.entries(files)
      .filter(([path]) => path.startsWith(`./locales/${code}/`))
      .map(async ([path, load]) => [path.match(/(\w+)\.json$/)[1], (await load()).default])
  )
    .then((areas) => {
      i18next.addResourceBundle(code, 'translation', Object.fromEntries(areas))
    })
    .finally(() => { delete loading[code] })
  return loading[code]
}

const showLanguage = (code) => {
  document.documentElement.lang = code
}

/** Runs before the first screen. Rejects when no language could be downloaded. */
export const startLanguage = async () => {
  await i18next.use(initReactI18next).init({
    lng: 'en',
    fallbackLng: 'en',
    resources: {},
    nsSeparator: false,
    returnNull: false,
    interpolation: { escapeValue: false }, // React does that
    react: { useSuspense: false, bindI18nStore: 'added' },
    saveMissing: true, // makes i18next tell us about a missing text
    missingKeyHandler: () => { loadLanguage('en').catch(() => {}) },
  })

  const wanted = savedLanguage() || phoneLanguage() || 'en'
  const code = await loadLanguage(wanted).then(
    () => wanted,
    () => loadLanguage('en').then(() => 'en')
  )
  await i18next.changeLanguage(code)
  showLanguage(code)
}

/** Downloads first and switches after, so the screen never shows a half-finished language. */
export const changeLanguage = async (code) => {
  await loadLanguage(code)
  await i18next.changeLanguage(code)
  showLanguage(code)
}

/**
 * For <Trans> with a name or other typed words in it. Without this, a name such as "<b>Ravi"
 * would be read as a tag of ours.
 */
export const SAFE_VALUES = { shouldUnescape: true, tOptions: { interpolation: { escapeValue: true } } }

/** A whole list, such as all cities, in the language now shown. */
export const textsOf = (area, code = i18next.language) =>
  i18next.getResourceBundle(code, 'translation')?.[area] || {}

export default i18next
