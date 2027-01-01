// Purpose: Cities in every language. A city is saved by its English name and shown by the name
// in the reader's language. Other ways to write it, such as Bengaluru, are in search.json.
import { textsOf } from '../i18n'
import { plain, searchTexts } from './search'

/** Delhi becomes दिल्ली. Anything that is not exactly a city of the list stays as it is. */
export const cityLabel = (name) => textsOf('cities')[name] || name || ''

const eachPart = (address, change) =>
  String(address || '').split(',').map((part) => change(part.trim())).filter(Boolean).join(', ')

/** "Rohini, Delhi" becomes "रोहिणी, दिल्ली". Parts that are not in the list stay as they are. */
export const addressLabel = (address) => eachPart(address, cityLabel)

/** What to save: the English name when the words are exactly a city, otherwise the words. */
export const cityValue = (words) => {
  const wanted = plain(words)
  return Object.entries(textsOf('cities')).find(([name, label]) => plain(label) === wanted || plain(name) === wanted)?.[0]
    || words.trim()
}

/** "रोहिणी, दिल्ली" becomes "Rohini, Delhi", so everyone can read it in their own language. */
export const addressValue = (address) => eachPart(address, cityValue)

/** English names of the cities that fit what was typed, in any language. Best first. */
export const findCities = (typed, spellings, limit) => {
  const wanted = plain(typed)
  if (!wanted) return []
  const rank = ([name, label]) => {
    const ways = [label, name, ...(spellings[name] || [])].map(plain)
    if (ways.some((way) => way.startsWith(wanted))) return 1
    return ways.some((way) => way.includes(wanted)) ? 2 : 0
  }
  return Object.entries(textsOf('cities'))
    .map((city) => ({ name: city[0], rank: rank(city) }))
    .filter((city) => city.rank)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map((city) => city.name)
}

/** All ways to write the cities, by English name. Loaded when someone types. */
export const loadSpellings = async () => {
  const { cities, otherNames } = await searchTexts()
  const ways = {}
  for (const texts of [...cities, ...otherNames]) {
    for (const [name, words] of Object.entries(texts)) (ways[name] ??= []).push(...[words].flat())
  }
  return ways
}

/** For the server: a place may be written in any language, so it looks for all of them. */
export const citySpellings = async (name) => {
  const ways = (await loadSpellings().catch(() => ({})))[name] || [cityLabel(name)]
  return [...new Set([name, ...ways])]
}
