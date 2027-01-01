// Purpose: Under my own message: on its way, sent, or seen. Live.
import { useTranslation } from 'react-i18next'
import { SeenIcon, SentIcon, WaitingIcon } from '../common/icons'

const STATES = {
  sending: { Icon: WaitingIcon, words: 'messages.sending' },
  waiting: { Icon: WaitingIcon, words: 'messages.waiting' },
  sent: { Icon: SentIcon, words: 'messages.sent' },
  seen: { Icon: SeenIcon, words: 'messages.seen', color: 'text-emerald-800 dark:text-emerald-400' },
}

const MessageState = ({ state }) => {
  const { t } = useTranslation()
  const { Icon, words, color = '' } = STATES[state]
  return (
    <span className={`inline-flex items-center gap-1.5 ${color}`}>
      <Icon className="h-3.5 w-3.5 flex-shrink-0" /> {t(words)}
    </span>
  )
}

export default MessageState
