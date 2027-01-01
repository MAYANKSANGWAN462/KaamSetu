// Purpose: The one list of languages. To add one: put its files in locales/<code>/, run
// `npm run check:locales`, and set `ready` to true. The server has the same codes in
// backend/constants/languages.js.
//
// name: in its own script, because that is what its reader recognises.
// choose, yours: the two sentences of the first screen, which shows before a language is known.
// locale: for dates and numbers. dayPart: "शाम 7:05" instead of "7:05 pm".
export const LANGUAGES = [
  { code: 'en', name: 'English', locale: 'en-IN', ready: true, choose: 'Choose your language', yours: 'The language of your phone' },
  { code: 'hi', name: 'हिन्दी', locale: 'hi-IN', dayPart: true, ready: true, choose: 'अपनी भाषा चुनें', yours: 'आपके फ़ोन की भाषा' },
  { code: 'pa', name: 'ਪੰਜਾਬੀ', locale: 'pa-IN', ready: false },
  { code: 'bn', name: 'বাংলা', locale: 'bn-IN', ready: false },
  { code: 'ta', name: 'தமிழ்', locale: 'ta-IN', ready: false },
  { code: 'mr', name: 'मराठी', locale: 'mr-IN', ready: false },
  { code: 'te', name: 'తెలుగు', locale: 'te-IN', ready: false },
  { code: 'gu', name: 'ગુજરાતી', locale: 'gu-IN', ready: false },
  { code: 'kn', name: 'ಕನ್ನಡ', locale: 'kn-IN', ready: false },
  { code: 'ml', name: 'മലയാളം', locale: 'ml-IN', ready: false },
  { code: 'or', name: 'ଓଡ଼ିଆ', locale: 'or-IN', ready: false },
]

export const READY_LANGUAGES = LANGUAGES.filter((language) => language.ready)

export const findLanguage = (code) => LANGUAGES.find((language) => language.code === code)

const isReady = (code) => READY_LANGUAGES.some((language) => language.code === code)

const KEY = 'kaamsetu-language'

/** What this phone chose before, or null. */
export const savedLanguage = () => {
  try {
    const code = localStorage.getItem(KEY)
    return isReady(code) ? code : null
  } catch {
    return null
  }
}

export const saveLanguage = (code) => {
  try {
    localStorage.setItem(KEY, code)
  } catch {
    // Not kept after closing the website. It asks again next time.
  }
}

/** The first language of the phone that the website has, or null. */
export const phoneLanguage = () =>
  (navigator.languages || [navigator.language])
    .map((tag) => String(tag).toLowerCase().split('-')[0])
    .find(isReady) || null
