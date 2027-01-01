// Purpose: Make an account with Google, or with name, email and password.
import { useState } from 'react'
import { useGoogleLogin } from '@react-oauth/google'
import { validateEmail, validateName, validatePassword } from '../../utils/validators'
import { Field, FormError, GoogleButton, Or, PasswordField, SendButton } from './parts'

const RegisterForm = ({ onSubmit }) => {
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const withGoogle = useGoogleLogin({ flow: 'auth-code', ux_mode: 'redirect', redirect_uri: `${window.location.origin}/register` })
  const set = (name) => (value) => setForm((before) => ({ ...before, [name]: value }))

  const problem = () => {
    if (!validateName(form.name)) return 'Please write your name.'
    if (!validateEmail(form.email)) return 'Please write your full email address.'
    if (!validatePassword(form.password)) return 'The password needs at least 8 letters or numbers.'
    if (form.password !== again) return 'The two passwords are not the same.'
    return ''
  }

  const submit = async (event) => {
    event.preventDefault()
    const found = problem()
    setError(found)
    if (found) return
    setBusy(true)
    const result = await onSubmit(form)
    setBusy(false)
    if (result?.success === false) setError(result.message)
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <GoogleButton onClick={() => withGoogle()}>Use my Google account</GoogleButton>
      <Or />
      <Field id="name" label="Your name" autoComplete="name" value={form.name} onChange={set('name')} />
      <Field id="email" label="Email" type="email" autoComplete="email" value={form.email} onChange={set('email')} />
      <PasswordField id="password" label="Make a password" autoComplete="new-password" placeholder="At least 8" value={form.password} onChange={set('password')} />
      <PasswordField id="again" label="The same password again" autoComplete="new-password" value={again} onChange={setAgain} />
      <FormError>{error}</FormError>
      <SendButton busy={busy} busyWords="Making your account…">Make my account</SendButton>
    </form>
  )
}

export default RegisterForm
