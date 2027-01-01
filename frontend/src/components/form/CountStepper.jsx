// Purpose: A small number with large minus and plus buttons, so nothing has to be typed.
import { useTranslation } from 'react-i18next'
import { AddIcon, LessIcon } from '../common/icons'

const button = 'btn btn-plain h-16 w-20 flex-col gap-0 px-2 text-xs'

const CountStepper = ({ value, onChange, min = 1, max = 50, words }) => {
  const { t } = useTranslation()
  return (
    <div className="flex items-center justify-between gap-3">
      <button type="button" className={button} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
        <LessIcon className="h-6 w-6" />
        {t('common.less')}
      </button>
      <output aria-live="polite" className="text-center">
        <span className="block text-4xl font-black leading-none text-title">{value}</span>
        <span className="text-base text-soft">{words(value)}</span>
      </output>
      <button type="button" className={button} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
        <AddIcon className="h-6 w-6" />
        {t('common.more')}
      </button>
    </div>
  )
}

export default CountStepper
