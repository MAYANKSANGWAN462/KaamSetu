// Purpose: Choose a kind of work from pictures. The 15 common ones first. One button shows
// the rest, and a box to find one by typing.
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CATEGORIES, COMMON_CATEGORIES } from '../../utils/constants'
import { workLabel } from '../../utils/words'
import { ExpandIcon, categoryIcon } from '../common/icons'
import WorkSearch from './WorkSearch'

/** canSearch: false where the page already has such a box. */
const WorkPicker = ({ value, onChange, canSearch = true }) => {
  const { t } = useTranslation()
  const [all, setAll] = useState(() => Boolean(value) && !COMMON_CATEGORIES.includes(value))
  const [typed, setTyped] = useState('')
  const types = all ? CATEGORIES : COMMON_CATEGORIES

  return (
    <div>
      {all && canSearch && (
        <div className="mb-5">
          <WorkSearch id="work-words" label={t('jobs.typeWork')} value={typed} onChange={setTyped} onPick={(category) => { setTyped(''); onChange(category) }} />
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {types.map((category) => {
          const Icon = categoryIcon(category)
          return (
            <button
              key={category}
              type="button"
              aria-pressed={value === category}
              onClick={() => onChange(category)}
              className="choice"
            >
              <Icon className="h-7 w-7 flex-shrink-0 text-[#c8933a]" />
              <span className="min-w-0 leading-tight">{workLabel(category)}</span>
            </button>
          )
        })}
      </div>
      {!all && (
        <button type="button" onClick={() => setAll(true)} className="btn btn-plain mt-3 w-full">
          <ExpandIcon className="h-4 w-4" />
          {t('jobs.moreKinds')}
        </button>
      )}
    </div>
  )
}

export default WorkPicker
