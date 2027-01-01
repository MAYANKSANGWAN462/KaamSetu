// Purpose: Finds texts that are not translated, before a person does. Run: npm run check:locales
//
// It stops with an error when
//  - a language misses a key, has one too many, or has other {{values}} or <tags> than English
//  - a key is used in the code but does not exist, or a {{value}} is not given
//  - a component shows text that is written in the code
//  - a server answer that people can see, or an email, has no translation
//  - the server and the site do not know the same languages
// It only warns about a translation equal to the English, and about keys that nobody uses.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { parse } from '@babel/parser'
import { LANGUAGES } from '../src/locales/languages.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = path.join(root, 'src')
const server = path.join(root, '..', 'backend')
const require = createRequire(import.meta.url)

const SOURCE = 'en'
const ready = LANGUAGES.filter((language) => language.ready).map((language) => language.code)
// The admin pages are only in English. NoInternet must work when no text could be downloaded,
// and languages.js holds each language's own name. The last two are not used.
const SKIPPED = [
  'components/admin/', 'pages/admin/', 'components/common/NoInternet.jsx', 'locales/',
  'context/AdminAuthContext.jsx', 'services/adminService.js',
  'components/common/ErrorBoundary.jsx', 'components/worker/PortfolioUpload.jsx',
]
// Attributes and object fields whose text a person sees or hears. In all others only a text that
// begins with a capital letter counts, because most of them are technical: type="button".
const SHOWN_ATTRIBUTES = /^(aria-label|alt|title|label|placeholder|note|question|yes|no|action|words|busyWords|finishWords)$/
const SHOWN_FIELDS = new Set(['label', 'title', 'text', 'action', 'note', 'message', 'placeholder', 'words', 'body', 'question', 'description'])
const SAME_IN_ALL = /^(KaamSetu|Kaam|Setu|K|काम|सेतु|Google|UPI|AC|CCTV|GPS)$/
const BEGINS_LIKE_WORDS = /^\s*[\p{Lu}\p{Lo}]/u // a capital, or a letter of an Indian script

const problems = []
const warnings = []
const hasLetters = (text) => /\p{L}/u.test(text)
const isName = (text) => /^\S+@\S+$/.test(text.trim()) || text.trim().split(/[^\p{L}\p{M}]+/u).filter(Boolean).every((word) => SAME_IN_ALL.test(word))
const readJson = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (error) {
    problems.push(`${path.relative(root, file)}: cannot be read. ${error.message}`)
    return null
  }
}

/* ── the locale files ──────────────────────────────────── */

const flat = (texts, before = '') =>
  Object.entries(texts).flatMap(([key, text]) =>
    text && typeof text === 'object' ? flat(text, `${before}${key}.`) : [[before + key, text]])

const FORM = /_(zero|one|two|few|many|other)$/
const valuesIn = (text) => [...new Set([...String(text).matchAll(/{{\s*([\w.]+)[^}]*}}/g)].map((m) => m[1]))].sort()
const tagsIn = (text) => [...String(text).matchAll(/<\/?\w+\/?>/g)].map((m) => m[0]).sort()

/** Compares the texts of one language with the English ones. */
const compare = (code, where, english, texts) => {
  const source = new Map(flat(english))
  const own = new Map(flat(texts))
  const forms = new Intl.PluralRules(code).resolvedOptions().pluralCategories
  // A key with plural forms needs the forms of this language, not the English ones
  const wanted = new Map()
  for (const [key, text] of source) {
    const isPlural = FORM.test(key) && source.has(key.replace(FORM, '_other'))
    if (!isPlural) wanted.set(key, text)
    else for (const form of forms) wanted.set(key.replace(FORM, `_${form}`), source.get(key.replace(FORM, '_other')))
  }
  for (const [key, english] of wanted) {
    const name = `${code}/${where}: ${key}`
    const text = own.get(key)
    if (text === undefined) { problems.push(`${name} is missing`); continue }
    if (typeof text !== 'string' || !text.trim()) { problems.push(`${name} is empty`); continue }
    const given = valuesIn(text)
    const expected = valuesIn(english)
    const mayLeaveOut = (value) => value === 'count' && /_(zero|one|two)$/.test(key) && code === SOURCE
    const missing = expected.filter((value) => !given.includes(value) && !mayLeaveOut(value))
    const extra = given.filter((value) => !expected.includes(value))
    if (missing.length) problems.push(`${name} does not say {{${missing.join('}}, {{')}}}`)
    if (extra.length) problems.push(`${name} has an unknown {{${extra.join('}}, {{')}}}`)
    if (tagsIn(text).join() !== tagsIn(english).join()) problems.push(`${name} has other <tags> than the English text`)
    if (code !== SOURCE && hasLetters(text) && text === source.get(key) && !isName(text)) warnings.push(`${name} is the same as the English: "${text}"`)
  }
  for (const key of own.keys()) if (!wanted.has(key)) problems.push(`${code}/${where}: ${key} is not in the English texts`)
}

const folder = (code) => path.join(src, 'locales', code)
const areasOf = (code) =>
  fs.existsSync(folder(code)) ? fs.readdirSync(folder(code)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)) : []
const areas = areasOf(SOURCE)
const english = Object.fromEntries(areas.map((area) => [area, readJson(path.join(folder(SOURCE), `${area}.json`)) || {}]))

for (const code of ready) {
  for (const area of new Set([...areas, ...areasOf(code)])) {
    const file = path.join(folder(code), `${area}.json`)
    if (!areas.includes(area)) { problems.push(`${code}/${area}.json has no English file`); continue }
    if (!fs.existsSync(file)) { problems.push(`${code}/${area}.json is missing`); continue }
    const texts = code === SOURCE ? english[area] : readJson(file)
    if (!texts) continue
    // Search words are different in every language. Only the names they belong to must be right.
    if (area !== 'search') { compare(code, `${area}.json`, english[area], texts); continue }
    for (const category of Object.keys(english.categories)) {
      if (!texts.categories?.[category]?.length) problems.push(`${code}/search.json has no words for ${category}`)
    }
    for (const list of ['categories', 'cities']) {
      for (const name of Object.keys(texts[list] || {})) {
        if (!(name in english[list])) problems.push(`${code}/search.json: ${name} is not in ${list}.json`)
      }
    }
  }
}
for (const code of fs.readdirSync(path.join(src, 'locales')).filter((name) => !name.includes('.'))) {
  if (!LANGUAGES.some((language) => language.code === code)) problems.push(`locales/${code} is not in languages.js`)
}

const lists = await import('../src/utils/constants.js')
// Saved in English and translated when shown
const savedValues = new Set([...lists.CATEGORIES, ...lists.SKILL_LIST, ...lists.BIG_CITIES, ...lists.DAYS])

/* ── the code ──────────────────────────────────────────── */

const keys = new Map(areas.filter((area) => area !== 'search').flatMap((area) => flat(english[area], `${area}.`)))
const isPlural = (key) => keys.has(`${key}_other`)
const exists = (key) => keys.has(key) || isPlural(key)
const KEY = new RegExp(`^(${areas.filter((area) => area !== 'search').join('|')})\\.[^.\\s].*$`)
const used = new Set()
const patterns = []

const filesIn = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name)
    return entry.isDirectory() ? filesIn(file) : /\.jsx?$/.test(entry.name) ? [file] : []
  })

const nameOf = (node) => node?.name?.name || node?.name || node?.value
const memberName = (node) => (node?.type === 'MemberExpression' ? `${memberName(node.object)}.${nameOf(node.property)}` : nameOf(node) || '')
/** The names inside { name, job: x }, or null when they cannot be known here. */
const fieldsOf = (node) =>
  node?.type === 'ObjectExpression' && node.properties.every((p) => p.type === 'ObjectProperty' && !p.computed)
    ? node.properties.map((p) => nameOf(p.key))
    : null

const checkCode = (file) => {
  const where = path.relative(src, file)
  const isSkipped = SKIPPED.some((part) => where.startsWith(part))
  const tree = parse(fs.readFileSync(file, 'utf8'), { sourceType: 'module', plugins: ['jsx'] })
  const at = (node) => `${where}:${node.loc.start.line}`
  const shown = new Set() // one text is reported once
  const reportText = (node, text) => {
    if (isSkipped || shown.has(node) || (savedValues.has(text) && /^(utils\/constants|components\/common\/icons)\.js$/.test(where)) || !hasLetters(text) || isName(text) || KEY.test(text.trim())) return
    shown.add(node)
    problems.push(`${at(node)} shows a text that is not translated: "${text.trim().replace(/\s+/g, ' ').slice(0, 70)}"`)
  }

  /** Texts that an expression can show: a ? 'x' : 'y', a && 'x', `x ${y}`. Not what a function gets. */
  const textsIn = (node) => {
    if (!node) return
    if (node.type === 'StringLiteral') reportText(node, node.value)
    else if (node.type === 'TemplateLiteral') {
      const text = node.quasis.map((part) => part.value.cooked).join(' ')
      if (!KEY.test(text)) reportText(node, text)
      node.expressions.forEach(textsIn)
    } else if (node.type === 'ConditionalExpression') { textsIn(node.consequent); textsIn(node.alternate) }
    else if (node.type === 'LogicalExpression') { textsIn(node.left); textsIn(node.right) }
    else if (node.type === 'BinaryExpression' && node.operator === '+') { textsIn(node.left); textsIn(node.right) }
    else if (node.type === 'ArrayExpression') node.elements.forEach(textsIn)
  }

  const checkValues = (node, key, given, what = 'value') => {
    const needed = isPlural(key)
      ? [...new Set(['count', ...valuesIn(keys.get(`${key}_other`))])]
      : valuesIn(keys.get(key))
    const missing = needed.filter((value) => !given.includes(value))
    if (missing.length) problems.push(`${at(node)} uses ${key} without the ${what} ${missing.join(', ')}`)
  }

  const visit = (node, parents) => {
    if (!node || typeof node.type !== 'string') return
    const parent = parents[parents.length - 1]
    switch (node.type) {
      case 'ImportDeclaration':
        return
      case 'CallExpression': {
        const called = memberName(node.callee)
        if (/^(console\.|import\.meta\.|require$)/.test(called)) return
        const [first, second] = node.arguments
        if (/(^|\.)t$/.test(called) && first?.type === 'StringLiteral' && exists(first.value)) {
          const given = second ? fieldsOf(second) : []
          if (given) checkValues(node, first.value, given)
        }
        if (/^toast(\.|$)/.test(called) || /^set(Error|Problem|Message)$/.test(called)) textsIn(first)
        break
      }
      case 'NewExpression':
        if (/Error$/.test(memberName(node.callee))) return // for us, not for people
        break
      case 'StringLiteral':
      case 'DirectiveLiteral':
        if (KEY.test(node.value) && !node.value.endsWith('.json')) {
          used.add(node.value)
          if (!exists(node.value)) problems.push(`${at(node)} uses ${node.value}, which does not exist`)
        } else if (/^\p{Lu}[\p{L}'’]*[ ,].*\p{Ll}/u.test(node.value) && parent?.type !== 'JSXAttribute') {
          reportText(node, node.value) // it looks like a sentence
        } else if (/[\u0900-\u0dff]/.test(node.value)) reportText(node, node.value)
        break
      case 'TemplateLiteral': {
        const parts = node.quasis.map((part) => part.value.cooked)
        // `jobs.status.${status}`, or `${kind}.none`
        if (KEY.test(`${parts[0]}x`) || (parts[0] === '' && /^\.\w+$/.test(parts[1]))) {
          const pattern = new RegExp(`^${parts.map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.+')}$`)
          patterns.push(pattern)
          if (![...keys.keys()].some((key) => pattern.test(key.replace(FORM, '')))) problems.push(`${at(node)} uses ${parts.join('…')}, which does not exist`)
        } else if (/^\p{Lu}[\p{L}'’]* .*\p{Ll}/u.test(parts.join(' '))) reportText(node, parts.join(' '))
        break
      }
      case 'JSXText':
        reportText(node, node.value)
        break
      case 'JSXExpressionContainer':
        if (parent?.type !== 'JSXAttribute') textsIn(node.expression)
        break
      case 'JSXAttribute':
        if (SHOWN_ATTRIBUTES.test(nameOf(node.name))) textsIn(node.value?.expression || node.value)
        else if (node.value?.type === 'StringLiteral' && BEGINS_LIKE_WORDS.test(node.value.value) && nameOf(node.name) !== 'd') {
          reportText(node.value, node.value.value)
        }
        break
      case 'JSXOpeningElement':
        if (nameOf(node.name) === 'Trans') {
          const attribute = (name) => node.attributes.find((a) => a.name?.name === name)?.value
          const key = attribute('i18nKey')?.value
          if (key && exists(key)) {
            const text = keys.get(key) ?? keys.get(`${key}_other`)
            checkValues(node, key, attribute('values') ? fieldsOf(attribute('values').expression) || valuesIn(text) : [])
            const given = fieldsOf(attribute('components')?.expression) || []
            const missing = [...new Set(tagsIn(text).map((tag) => tag.replace(/\W/g, '')))].filter((tag) => !given.includes(tag))
            if (missing.length) problems.push(`${at(node)} uses ${key} without the component ${missing.join(', ')}`)
          }
        }
        break
      case 'ObjectProperty':
        if (SHOWN_FIELDS.has(nameOf(node.key)) && !(node.value.type === 'StringLiteral' && !BEGINS_LIKE_WORDS.test(node.value.value))) textsIn(node.value)
        break
    }
    for (const name of Object.keys(node)) {
      if (name === 'loc' || name.endsWith('Comments')) continue
      const child = node[name]
      if (Array.isArray(child)) child.forEach((one) => visit(one, [...parents, node]))
      else if (child && typeof child.type === 'string') visit(child, [...parents, node])
    }
  }
  visit(tree.program, [])
}
filesIn(src).forEach(checkCode)

// These are looked up by a name that comes from the server or from a list
const byName = /^(errors|categories|skills|cities)\./
for (const key of keys.keys()) {
  const base = key.replace(FORM, '')
  if (!byName.test(key) && !used.has(key) && !used.has(base) && !patterns.some((pattern) => pattern.test(base))) {
    warnings.push(`${key} is not used`)
  }
}

/* ── lists ─────────────────────────────────────────────── */

for (const category of lists.CATEGORIES) {
  if (!keys.has(`categories.${category}`)) problems.push(`categories.json has no ${category}`)
  if (!keys.has(`jobs.neededFor.${category}`)) problems.push(`jobs.json has no neededFor.${category}`)
}
for (const skill of lists.SKILL_LIST) if (!keys.has(`skills.${skill}`)) problems.push(`skills.json has no ${skill}`)
for (const city of lists.BIG_CITIES) if (!keys.has(`cities.${city}`)) problems.push(`cities.json has no ${city}`)

/* ── the server ────────────────────────────────────────── */

// The backend folder may be missing where the site is built. Then this part is left out.
if (fs.existsSync(path.join(server, 'constants', 'errors.js'))) {
  const { FOR_PEOPLE } = require(path.join(server, 'constants', 'errors.js'))
  for (const code of Object.keys(FOR_PEOPLE)) {
    if (!keys.has(`errors.${code}`)) { problems.push(`errors.json has no ${code}, which the server can answer`); continue }
    const unknown = valuesIn(keys.get(`errors.${code}`)).filter((value) => !valuesIn(FOR_PEOPLE[code]).includes(value))
    if (unknown.length) problems.push(`errors.${code} uses {{${unknown.join('}}, {{')}}}, which the server does not send`)
  }
  for (const key of keys.keys()) {
    const code = key.match(/^errors\.([A-Z_]+)$/)?.[1]
    if (code && !(code in FOR_PEOPLE)) problems.push(`${key} is not an answer of the server`)
  }

  const { LANGUAGES: known } = require(path.join(server, 'constants', 'languages.js'))
  const ours = LANGUAGES.map((language) => language.code).sort().join(' ')
  if ([...known].sort().join(' ') !== ours) problems.push('backend/constants/languages.js and src/locales/languages.js do not have the same languages')

  const emails = (code) => path.join(server, 'locales', code, 'emails.json')
  const source = readJson(emails(SOURCE)) || {}
  for (const code of ready) {
    if (!fs.existsSync(emails(code))) problems.push(`backend/locales/${code}/emails.json is missing`)
    else compare(code, 'emails.json (server)', source, readJson(emails(code)) || {})
  }
}

/* ── the result ────────────────────────────────────────── */

for (const warning of warnings) console.log(`note   ${warning}`)
for (const problem of problems) console.error(`ERROR  ${problem}`)
if (problems.length) {
  console.error(`\n${problems.length} ${problems.length === 1 ? 'problem' : 'problems'} to repair.`)
  process.exit(1)
}
console.log(`\nAll texts are there: ${keys.size} texts in ${ready.length} languages (${ready.join(', ')}).`)
