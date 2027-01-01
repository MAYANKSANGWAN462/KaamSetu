// Purpose: Reads something aloud for people who do not read easily. Shows nothing when the
// phone has no voice for the language.
import { useTranslation } from 'react-i18next'
import useSpeech from '../../hooks/useSpeech'
import { ListenIcon, StopIcon } from './icons'

const ListenButton = ({ text, className = '' }) => {
  const { t } = useTranslation()
  const { canSpeak, speaking, speak, stop } = useSpeech()
  if (!canSpeak) return null
  return (
    <button type="button" onClick={() => (speaking ? stop() : speak(text))} className={`btn btn-plain ${className}`}>
      {speaking ? <StopIcon className="h-5 w-5 text-brand" /> : <ListenIcon className="h-5 w-5 text-brand" />}
      {speaking ? t('common.stop') : t('common.listen')}
    </button>
  )
}

export default ListenButton
