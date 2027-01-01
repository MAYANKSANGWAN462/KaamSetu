// Purpose: The three things a screen says while it has nothing to show: wait, nothing here,
// and something went wrong. Each says what is happening and what to do next.
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { errorText } from '../../utils/errors'
import { ErrorIcon, LoadingIcon } from './icons'

export const Waiting = ({ children }) => {
  const { t } = useTranslation()
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-12 text-base font-semibold text-soft">
      <LoadingIcon className="h-6 w-6 animate-spin text-[#c8933a]" />
      {children || t('common.pleaseWait')}
    </div>
  )
}

export const Nothing = ({ Icon, title, children, to, action }) => (
  <div className="panel flex flex-col items-center gap-3 py-10 text-center">
    <Icon className="h-12 w-12 text-[#c8933a]" />
    <p className="text-xl font-bold text-title">{title}</p>
    {children && <p className="max-w-md text-base text-soft">{children}</p>}
    {to && <Link to={to} className="btn btn-main btn-big mt-2 max-w-sm">{action}</Link>}
  </div>
)

/** error: what was thrown. fallback: the key of what to say when the reason is unknown. */
export const Problem = ({ error, fallback, onRetry }) => {
  const { t } = useTranslation()
  const isGone = error?.response?.status === 404 // trying again would not bring it back
  return (
    <div role="alert" className="panel flex flex-col items-center gap-3 py-8 text-center">
      <ErrorIcon className="h-10 w-10 text-red-600 dark:text-red-400" />
      <p className="text-base font-semibold text-title">{errorText(error, fallback)}</p>
      {onRetry && !isGone && <button type="button" onClick={onRetry} className="btn btn-main">{t('common.tryAgain')}</button>}
    </div>
  )
}
