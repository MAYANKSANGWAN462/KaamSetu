// Purpose: Dates, times, numbers and money in the language now shown. Digits are always 0-9,
// because those are on every banknote, clock and phone keypad.
import i18n from '../i18n'
import { findLanguage } from '../locales/languages'

const made = new Map()

/** Making a formatter is slow on cheap phones, so each one is made once. */
const formatter = (Kind, options) => {
  const { locale } = findLanguage(i18n.language) || findLanguage('en')
  const key = `${Kind.name} ${locale} ${JSON.stringify(options)}`
  if (!made.has(key)) made.set(key, new Kind(`${locale}-u-nu-latn`, options))
  return made.get(key)
}

const date = (options) => (value) => formatter(Intl.DateTimeFormat, options).format(new Date(value))

/** 1,25,000 */
export const numberText = (value) =>
  formatter(Intl.NumberFormat, { maximumFractionDigits: 2 }).format(value || 0)

/** ₹1,25,000 */
export const rupees = (amount) => `₹${numberText(amount)}`

/** 30 January */
export const dateText = date({ day: 'numeric', month: 'long' })
/** 30 January 2027 */
export const longDateText = date({ day: 'numeric', month: 'long', year: 'numeric' })
/** January 2027 */
export const monthText = date({ month: 'long', year: 'numeric' })
/** Saturday, 30 January */
export const weekdayDateText = date({ weekday: 'long', day: 'numeric', month: 'long' })

/** 7:05 pm, शाम 7:05 */
export const timeText = (value) => {
  const clock = { hour: 'numeric', minute: '2-digit', hour12: true }
  const dayPart = findLanguage(i18n.language)?.dayPart
  return date(dayPart ? { ...clock, dayPeriod: 'short' } : clock)(value)
}

const isSameDay = (a, b) => a.toDateString() === b.toDateString()

/** For a chat: Today, Yesterday, or the date. */
export const chatDayText = (value) => {
  const day = new Date(value)
  const now = new Date()
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  if (isSameDay(day, now)) return i18n.t('common.today')
  if (isSameDay(day, yesterday)) return i18n.t('common.yesterday')
  return day.getFullYear() === now.getFullYear() ? dateText(day) : longDateText(day)
}

const STEPS = [['day', 86400], ['hour', 3600], ['minute', 60]]

/** Just now, 5 minutes ago, yesterday. Older than a week: the date. */
export const agoText = (value) => {
  const seconds = (Date.now() - new Date(value).getTime()) / 1000
  if (seconds < 60) return i18n.t('common.justNow')
  if (seconds > 7 * 86400) return dateText(value)
  const [unit, size] = STEPS.find(([, length]) => seconds >= length)
  return formatter(Intl.RelativeTimeFormat, { numeric: 'auto' }).format(-Math.floor(seconds / size), unit)
}

/** Some keyboards type १२३ or ১২৩. Everything after this works with 123. */
export const plainDigits = (text) =>
  String(text).replace(/[\u0660-\u0669\u06f0-\u06f9]|(?=[\u0900-\u0dff])\p{Nd}/gu, (digit) => {
    // The ten digits stand in a row. In Indian scripts the code of zero ends in 6, in Arabic in 0.
    const code = digit.codePointAt(0)
    return String((code % 16) - (code < 0x900 ? 0 : 6))
  })
