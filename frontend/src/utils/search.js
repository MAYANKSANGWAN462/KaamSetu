// Purpose: Finds a kind of work from what a person types: "plumber", "नल" or "nal". All ready
// languages are searched, because people mix them and many write Hindi in English letters.
import { READY_LANGUAGES } from '../locales/languages'
import { CATEGORIES } from './constants'

const files = import.meta.glob(['../locales/*/search.json', '../locales/*/categories.json', '../locales/*/cities.json'])
let loading

const load = async () => {
  const read = (area) => Promise.all(READY_LANGUAGES.map(async ({ code }) => (await files[`../locales/${code}/${area}.json`]()).default))
  const [words, labels, cities] = await Promise.all([read('search'), read('categories'), read('cities')])
  return { works: [...labels, ...words.map((w) => w.categories)], cities, otherNames: words.map((w) => w.cities) }
}

/** Downloaded once, when someone starts to type. */
export const searchTexts = () => {
  loading ??= load().catch((error) => { loading = undefined; throw error })
  return loading
}

/**
 * The same word is typed in several ways. This makes them equal: capitals, dots, and in
 * Indian scripts the small marks people leave out (क़ and क, पाँच and पांच, हिन्दी and हिंदी).
 */
export const plain = (text) =>
  String(text || '')
    .normalize('NFD')
    .toLowerCase()
    .replace(/[\u0300-\u036f\u093c\u200c\u200d]/g, '')
    .replace(/\u0901/g, '\u0902')
    .replace(/[ङञणनम]्(?=[क-ह])/g, '\u0902')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim()

/** Lower is better, 0 means it does not fit. */
const rank = (wanted, way) => {
  if (way === wanted) return 1
  if (way.startsWith(wanted) || ` ${wanted} `.includes(` ${way} `)) return 2 // "need a plumber"
  return wanted.length > 2 && way.includes(wanted) ? 3 : 0
}

/** exact: the kind of work it surely is, or null. found: all that fit, best first. */
export const findWork = (typed, texts) => {
  const wanted = plain(typed)
  if (!wanted || !texts) return { exact: null, found: [] }
  const ranked = CATEGORIES
    .map((category) => {
      const ways = [category, ...texts.works.flatMap((words) => words[category] || [])].map(plain)
      return { category, rank: Math.min(...ways.map((way) => rank(wanted, way) || 9)) }
    })
    .filter((work) => work.rank < 9)
    .sort((a, b) => a.rank - b.rank)
  const best = ranked.filter((work) => work.rank === 1)
  return { exact: best.length === 1 ? best[0].category : null, found: ranked.map((work) => work.category) }
}
