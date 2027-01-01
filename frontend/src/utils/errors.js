// Purpose: What to tell the person when something fails, in their language. The server sends a
// code (backend/constants/errors.js) and its sentence is errors.<code> in locales/.
//
// Screens keep the error itself and call this while drawing, so the sentence also changes
// when the language does.
import i18n from '../i18n'

/**
 * error: what was thrown, or the key of a sentence of our own, such as 'auth.writeName'.
 * fallback: the key of what to say when the reason means nothing to a person.
 */
export const errorText = (error, fallback = 'errors.didNotWork') => {
  if (typeof error === 'string') return i18n.t(error)
  const answer = error?.response?.data
  if (answer?.code && i18n.exists(`errors.${answer.code}`)) return i18n.t(`errors.${answer.code}`, answer.values)
  // A request that got no answer at all
  if (error?.isAxiosError && !error.response) return i18n.t('errors.noInternet')
  return i18n.t(fallback)
}
