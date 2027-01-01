// Purpose: The red number on "Messages" and "News".
import { useTranslation } from 'react-i18next'

const CountBadge = ({ count, className = '' }) => {
  const { t } = useTranslation()
  if (!count) return null
  return (
    <span className={`flex h-5 min-w-5 items-center justify-center rounded-full bg-red-700 px-1 text-xs font-bold leading-none text-white ${className}`}>
      {count > 9 ? '9+' : count}
      <span className="sr-only"> {t('news.new')}</span>
    </span>
  )
}

export default CountBadge
