// Purpose: One calm line while nothing comes through. It goes away by itself.
import { useTranslation } from 'react-i18next'
import { useIsOffline } from '../../context/SocketContext'
import { NoInternetIcon } from './icons'

const OfflineLine = () => {
  const { t } = useTranslation()
  const isOffline = useIsOffline()
  // The box is always there, so screen readers notice when the words appear
  return (
    <div role="status" className="offline-line sticky top-[var(--header-h)] z-30 shrink-0 bg-[#fff6e8] text-title dark:bg-[#3a2c17]">
      {isOffline && (
        <p className="flex items-center justify-center gap-3 border-b border-[#a8601f]/30 px-4 py-2.5 text-center text-base font-semibold">
          <NoInternetIcon className="h-5 w-5 flex-shrink-0 text-brand" />
          {t('common.noInternet')}
        </p>
      )}
    </div>
  )
}

export default OfflineLine
