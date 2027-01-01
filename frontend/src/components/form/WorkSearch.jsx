// Purpose: Finds a kind of work by typing it, in any language: "plumber", "नल", "nal".
// What fits is shown as buttons, so nobody has to spell it right.
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { findWork, searchTexts } from '../../utils/search'
import { workLabel } from '../../utils/words'
import { categoryIcon } from '../common/icons'

const MOST = 6

/**
 * onPick(category): a kind of work was chosen.
 * onWords(text): these words are no kind of work. Leave it out where only a kind will do.
 */
const WorkSearch = ({ id, label, value, onChange, onPick, onWords }) => {
  const { t } = useTranslation()
  const [texts, setTexts] = useState(null)
  const [asked, setAsked] = useState(false)
  const isTyping = Boolean(value.trim())

  useEffect(() => {
    if (!isTyping || texts) return undefined
    let gone = false
    // Without internet only the words themselves are searched
    searchTexts().then((found) => { if (!gone) setTexts(found) }).catch(() => {})
    return () => { gone = true }
  }, [isTyping, texts])

  const { found } = findWork(value, texts)

  const go = async (event) => {
    event.preventDefault()
    event.stopPropagation() // may stand inside another form
    // A fast typer may be ready before the search words are here
    const work = findWork(value, await searchTexts().catch(() => null))
    setAsked(true)
    const surely = work.exact || (work.found.length === 1 && work.found[0])
    if (surely) onPick(surely)
    else if (onWords) onWords(value.trim())
  }

  return (
    <div>
      <label htmlFor={id} className="field-label">{label}</label>
      <div className="flex gap-2">
        <input
          id={id}
          value={value}
          autoComplete="off"
          maxLength={60}
          placeholder={t('jobs.workExample')}
          onChange={(e) => { onChange(e.target.value); setAsked(false) }}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) go(e) }}
          className="field min-w-0 flex-1"
        />
        <button type="button" onClick={go} className="btn btn-plain">{t('common.search')}</button>
      </div>
      {isTyping && found.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {found.slice(0, MOST).map((category) => {
            const Icon = categoryIcon(category)
            return (
              <button key={category} type="button" onClick={() => onPick(category)} className="choice">
                <Icon className="h-6 w-6 flex-shrink-0 text-[#c8933a]" />
                <span className="min-w-0 leading-tight">{workLabel(category)}</span>
              </button>
            )
          })}
        </div>
      )}
      {asked && isTyping && !found.length && !onWords && (
        <p role="status" className="mt-3 text-base text-soft">{t('jobs.noSuchWork')}</p>
      )}
    </div>
  )
}

export default WorkSearch
