// Purpose: The one plain line that changes between "I want work" and "I want a worker".
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useChoice } from '../../context/ChoiceContext'
import { HirerIcon, OpenIcon, WorkerIcon } from './icons'

const SwitchLine = () => {
  const { t } = useTranslation()
  const { wantsWork, choose } = useChoice()
  const navigate = useNavigate()
  const Icon = wantsWork ? WorkerIcon : HirerIcon

  const change = () => {
    choose(wantsWork ? 'hirer' : 'worker')
    navigate('/')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  return (
    <button type="button" onClick={change} className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-4 py-2 text-left text-base font-semibold text-brand">
      <Icon className="h-6 w-6 flex-shrink-0" />
      <span className="flex-1">{wantsWork ? t('common.switchToHirer') : t('common.switchToWorker')}</span>
      <OpenIcon className="h-4 w-4 flex-shrink-0" />
    </button>
  )
}

export default SwitchLine
