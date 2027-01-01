/**
 * The languages a person can choose. The website has the same list with their names, in
 * frontend/src/locales/languages.js; `npm run check:locales` compares the two.
 */
const LANGUAGES = ['en', 'hi', 'pa', 'bn', 'ta', 'mr', 'te', 'gu', 'kn', 'ml', 'or'];

const isLanguage = (value) => LANGUAGES.includes(value);

module.exports = { LANGUAGES, isLanguage };
