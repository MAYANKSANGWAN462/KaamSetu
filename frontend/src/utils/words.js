// Purpose: The plain words for work, pay, days and places. One place, so a job reads the
// same on its card, on its page and aloud. The words themselves are in locales/.
//
// A component that uses these also calls useTranslation(), so it is drawn again when the
// language changes.
import i18n from '../i18n'
import { CATEGORIES, DAYS, DURATIONS } from './constants'
import { addressLabel } from './cities'
import { rupees, weekdayDateText } from './format'

export { rupees }

const t = (key, values) => i18n.t(key, values)

export const workLabel = (category) =>
  CATEGORIES.includes(category) ? t(`categories.${category}`) : category || t('jobs.work')

/* ── the name of a job ─────────────────────────────────── */

/** A job without its own name is saved like this, in every language, and shown in the
    language of each reader. */
export const plainTitle = (category) => `${category} needed`

const categoryIn = (title) => {
  const category = String(title || '').match(/^(.+) needed$/)?.[1]
  return CATEGORIES.includes(category) ? category : null
}

export const isPlainTitle = (title) => Boolean(categoryIn(title))

export const jobTitle = (title) => {
  const category = categoryIn(title)
  return category ? t(`jobs.neededFor.${category}`) : title
}

/** What the hirer wrote about the job. The server wants something, so when nothing was written
    the form sends the title again, and that is not worth showing twice. */
export const jobDescription = (job) => (job.description === job.title ? '' : job.description)

/* ── pay ───────────────────────────────────────────────── */

const PAY = { daily: 'jobs.payDaily', hourly: 'jobs.payHourly', job: 'jobs.payJob' }
const payWith = (wage, money) => t(PAY[wage.unit] || PAY.daily, { money })

/** ₹800 a day */
export const payText = (wage) => (wage?.amount > 0 ? payWith(wage, rupees(wage.amount)) : t('jobs.askPay'))

/* ── days ──────────────────────────────────────────────── */

/** Today as 2027-01-31, by the clock of the phone. `add` is a number of days. */
export const dayValue = (add = 0) => {
  const day = new Date()
  day.setDate(day.getDate() + add)
  return [day.getFullYear(), String(day.getMonth() + 1).padStart(2, '0'), String(day.getDate()).padStart(2, '0')].join('-')
}

/** Start days are saved without a time, so only the date part counts. */
export const dayText = (startDate) => {
  const day = String(startDate || '').slice(0, 10)
  if (!day) return t('common.anyDay')
  if (day === dayValue()) return t('common.today')
  if (day === dayValue(1)) return t('common.tomorrow')
  return weekdayDateText(`${day}T00:00:00`)
}

/** A job from version 1 may hold its own words. */
export const durationText = (value) => (DURATIONS.includes(value) ? t(`jobs.durations.${value}`) : value || '')

/** Monday to Sunday, as the server keeps them */
export const weekdayText = (day) => (DAYS.includes(day) ? t(`common.days.${day}`) : day)

/* ── places ────────────────────────────────────────────── */

export const distanceText = (km) => {
  if (km == null) return ''
  return km < 1 ? t('common.lessThan1km') : t('common.kmAway', { km: Math.round(km) })
}

export const placeText = (location) => addressLabel(location?.address || location?.city) || t('jobs.askPlace')

/** What "Listen" reads for a job. */
export const jobAloud = (job) =>
  [
    jobTitle(job.title),
    job.wage?.amount > 0
      ? t('jobs.aloudPay', { pay: payWith(job.wage, t('common.rupees', { amount: job.wage.amount })) })
      : t('jobs.askPay'),
    t('jobs.aloudPlace', { place: placeText(job.location) }),
    distanceText(job.distanceKm),
    t('jobs.aloudDay', { day: dayText(job.startDate) }),
    durationText(job.duration),
  ].filter(Boolean).join('. ')
