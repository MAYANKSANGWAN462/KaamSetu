// Purpose: The plain words for work, pay, days and places. One place, so a job reads the
// same on its card, on its page and aloud.
import { JOB_CATEGORIES, WORK_TYPES } from './constants'

export const workLabel = (category) =>
  [...WORK_TYPES, ...JOB_CATEGORIES].find((type) => type.value === category)?.label || category || 'Work'

const money = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })
export const rupees = (amount) => `₹${money.format(amount || 0)}`

const PER = { daily: 'a day', hourly: 'an hour', job: 'for all the work' }
export const payUnit = (wage) => PER[wage?.unit] || PER.daily
export const payText = (wage) => (wage?.amount > 0 ? `${rupees(wage.amount)} ${payUnit(wage)}` : 'Ask about the pay')

/** Today as 2027-01-31, by the clock of the phone. `add` is a number of days. */
export const dayValue = (add = 0) => {
  const day = new Date()
  day.setDate(day.getDate() + add)
  return [day.getFullYear(), String(day.getMonth() + 1).padStart(2, '0'), String(day.getDate()).padStart(2, '0')].join('-')
}

/** Start days are saved without a time, so only the date part counts. */
export const dayText = (startDate) => {
  const day = String(startDate || '').slice(0, 10)
  if (!day) return 'Any day'
  if (day === dayValue()) return 'Today'
  if (day === dayValue(1)) return 'Tomorrow'
  return new Date(`${day}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
}

// The values are what the database already holds
export const DURATIONS = [
  { value: 'same-day', label: 'One day' },
  { value: '1-3 days', label: '1 to 3 days' },
  { value: 'less-than-week', label: 'Less than a week' },
  { value: '1-2 weeks', label: '1 to 2 weeks' },
  { value: 'more-than-2-weeks', label: 'More than 2 weeks' },
]
export const durationText = (value) => DURATIONS.find((d) => d.value === value)?.label || value || ''

export const distanceText = (km) => {
  if (km == null) return ''
  return km < 1 ? 'Less than 1 km away' : `${Math.round(km)} km away`
}

export const placeText = (location) => location?.address || location?.city || 'Ask about the place'

/** What "Listen" reads for a job. */
export const jobAloud = (job) =>
  [
    job.title,
    job.wage?.amount > 0 ? `Pay: ${job.wage.amount} rupees ${payUnit(job.wage)}` : 'Ask about the pay',
    `Place: ${placeText(job.location)}`,
    distanceText(job.distanceKm),
    `Day: ${dayText(job.startDate)}`,
    durationText(job.duration),
  ].filter(Boolean).join('. ')
