// Purpose: A message that waited too long for the internet. "I come at 8" may be wrong by now,
// so the person decides.
import { useTranslation } from 'react-i18next'
import outbox from '../../services/outbox'

const AskOld = ({ message }) => {
  const { t } = useTranslation()
  return (
    <div className="mt-2 space-y-2">
      <p className="text-base font-semibold text-title">{t('messages.askOld')}</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => outbox.remove(message.clientId)} className="btn btn-plain px-3">{t('messages.delete')}</button>
        <button type="button" onClick={() => outbox.sendNow(message.clientId)} className="btn btn-main px-3">{t('messages.sendNow')}</button>
      </div>
    </div>
  )
}

export default AskOld
