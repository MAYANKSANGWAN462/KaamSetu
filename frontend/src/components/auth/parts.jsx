// Purpose: The pieces that signing in and signing up share.
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ErrorIcon, HideIcon, LoadingIcon, ViewIcon } from '../common/icons'

export const GoogleButton = ({ onClick, children }) => (
  <button type="button" onClick={onClick} className="btn btn-plain w-full">
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 flex-shrink-0">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
    {children}
  </button>
)

export const Or = () => {
  const { t } = useTranslation()
  return (
    <div className="flex items-center gap-3 text-base text-soft">
      <span className="h-px flex-1 bg-gray-300 dark:bg-white/15" />
      {t('auth.or')}
      <span className="h-px flex-1 bg-gray-300 dark:bg-white/15" />
    </div>
  )
}

export const FormError = ({ children }) => children ? (
  <p role="alert" className="flex items-center gap-3 rounded-2xl bg-red-50 px-4 py-3 text-base font-semibold text-red-800 dark:bg-red-500/10 dark:text-red-200">
    <ErrorIcon className="h-5 w-5 flex-shrink-0" />
    {children}
  </p>
) : null

export const Field = ({ id, label, onChange, ...input }) => (
  <div>
    <label htmlFor={id} className="field-label">{label}</label>
    <input id={id} required onChange={(e) => onChange(e.target.value)} className="field" {...input} />
  </div>
)

export const PasswordField = ({ id, label, onChange, ...input }) => {
  const { t } = useTranslation()
  const [shown, setShown] = useState(false)
  const Icon = shown ? HideIcon : ViewIcon
  return (
    <div>
      <label htmlFor={id} className="field-label">{label}</label>
      <div className="flex gap-2">
        <input id={id} required type={shown ? 'text' : 'password'} onChange={(e) => onChange(e.target.value)} className="field min-w-0 flex-1" {...input} />
        <button type="button" onClick={() => setShown(!shown)} className="btn btn-plain min-w-24 px-3">
          <Icon className="h-5 w-5" />
          {shown ? t('auth.hide') : t('auth.show')}
        </button>
      </div>
    </div>
  )
}

export const SendButton = ({ busy, busyWords, children }) => (
  <button type="submit" disabled={busy} className="btn btn-main btn-big">
    {busy && <LoadingIcon className="h-5 w-5 animate-spin" />}
    {busy ? busyWords : children}
  </button>
)
