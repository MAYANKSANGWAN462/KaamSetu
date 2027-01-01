// Purpose: Sign in with Google, or with email and password.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useGoogleLogin } from '@react-oauth/google'
import { useTranslation } from 'react-i18next'
import { errorText } from '../../utils/errors'
import { validateEmail } from '../../utils/validators'
import { Field, FormError, GoogleButton, Or, PasswordField, SendButton } from './parts'

const LoginForm = ({ onSubmit }) => {
  const { t } = useTranslation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const withGoogle = useGoogleLogin({ flow: 'auth-code', ux_mode: 'redirect', redirect_uri: `${window.location.origin}/login` })

  const submit = async (event) => {
    event.preventDefault()
    if (!validateEmail(email)) return setError('auth.writeEmail')
    if (!password) return setError('auth.writePassword')
    setError(null)
    setBusy(true)
    const result = await onSubmit(email, password)
    setBusy(false)
    return result?.success === false && setError(result.error)
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <GoogleButton onClick={() => withGoogle()}>{t('auth.googleSignIn')}</GoogleButton>
      <Or />
      <Field id="email" label={t('auth.email')} type="email" autoComplete="email" value={email} onChange={setEmail} />
      <PasswordField id="password" label={t('auth.password')} autoComplete="current-password" value={password} onChange={setPassword} />
      <FormError>{error && errorText(error, 'auth.notSignedIn')}</FormError>
      <SendButton busy={busy} busyWords={t('auth.signingIn')}>{t('common.signIn')}</SendButton>
      <Link to="/forgot-password" className="btn w-full text-brand underline underline-offset-4">{t('auth.forgot')}</Link>
    </form>
  )
}

export default LoginForm
