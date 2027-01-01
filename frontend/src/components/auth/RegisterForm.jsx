// Purpose: Make an account with Google, or with name, email and password.
import { useState } from 'react'
import { useGoogleLogin } from '@react-oauth/google'
import { useTranslation } from 'react-i18next'
import { errorText } from '../../utils/errors'
import { validateEmail, validateName, validatePassword } from '../../utils/validators'
import { Field, FormError, GoogleButton, Or, PasswordField, SendButton } from './parts'

const RegisterForm = ({ onSubmit }) => {
  const { t } = useTranslation()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const withGoogle = useGoogleLogin({ flow: 'auth-code', ux_mode: 'redirect', redirect_uri: `${window.location.origin}/register` })
  const set = (name) => (value) => setForm((before) => ({ ...before, [name]: value }))

  const problem = () => {
    if (!validateName(form.name)) return 'auth.writeName'
    if (!validateEmail(form.email)) return 'auth.writeEmail'
    if (!validatePassword(form.password)) return 'auth.passwordShort'
    if (form.password !== again) return 'auth.passwordsDiffer'
    return null
  }

  const submit = async (event) => {
    event.preventDefault()
    const found = problem()
    setError(found)
    if (found) return
    setBusy(true)
    const result = await onSubmit(form)
    setBusy(false)
    if (result?.success === false) setError(result.error)
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <GoogleButton onClick={() => withGoogle()}>{t('auth.googleSignUp')}</GoogleButton>
      <Or />
      <Field id="name" label={t('common.yourName')} autoComplete="name" value={form.name} onChange={set('name')} />
      <Field id="email" label={t('auth.email')} type="email" autoComplete="email" value={form.email} onChange={set('email')} />
      <PasswordField id="password" label={t('auth.makePassword')} autoComplete="new-password" placeholder={t('auth.atLeast8')} value={form.password} onChange={set('password')} />
      <PasswordField id="again" label={t('auth.passwordAgain')} autoComplete="new-password" value={again} onChange={setAgain} />
      <FormError>{error && errorText(error, 'auth.notMade')}</FormError>
      <SendButton busy={busy} busyWords={t('auth.making')}>{t('auth.makeAccount')}</SendButton>
    </form>
  )
}

export default RegisterForm
