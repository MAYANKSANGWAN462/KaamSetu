// Purpose: Choose a kind of work from pictures. The 15 common ones first, the rest behind
// one button.
import { useState } from 'react'
import { JOB_CATEGORIES, WORK_TYPES } from '../../utils/constants'
import { ExpandIcon, categoryIcon } from '../common/icons'

const common = new Set(WORK_TYPES.map((type) => type.value))
const REST = JOB_CATEGORIES.filter((type) => !common.has(type.value))

const WorkPicker = ({ value, onChange }) => {
  const [all, setAll] = useState(() => REST.some((type) => type.value === value))
  const types = all ? [...WORK_TYPES, ...REST] : WORK_TYPES

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {types.map((type) => {
          const Icon = categoryIcon(type.value)
          return (
            <button
              key={type.value}
              type="button"
              aria-pressed={value === type.value}
              onClick={() => onChange(type.value)}
              className="choice"
            >
              <Icon className="h-7 w-7 flex-shrink-0 text-[#c8933a]" />
              <span className="min-w-0 leading-tight">{type.label}</span>
            </button>
          )
        })}
      </div>
      {!all && (
        <button type="button" onClick={() => setAll(true)} className="btn btn-plain mt-3 w-full">
          <ExpandIcon className="h-4 w-4" />
          More kinds of work
        </button>
      )}
    </div>
  )
}

export default WorkPicker
