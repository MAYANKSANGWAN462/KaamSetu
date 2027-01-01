// Purpose: Sign in with Google, or with email and password.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useGoogleLogin } from '@react-oauth/google'
import { validateEmail } from '../../utils/validators'
import { Field, FormError, GoogleButton, Or, PasswordField, SendButton } from './parts'

const LoginForm = ({ onSubmit }) => {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const withGoogle = useGoogleLogin({ flow: 'auth-code', ux_mode: 'redirect', redirect_uri: `${window.location.origin}/login` })

  const submit = async (event) => {
    event.preventDefault()
    if (!validateEmail(email)) return setError('Please write your full email address.')
    setError('')
    setBusy(true)
    const result = await onSubmit(email, password)
    setBusy(false)
    return result?.success === false && setError(result.message)
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <GoogleButton onClick={() => withGoogle()}>Sign in with Google</GoogleButton>
      <Or />
      <Field id="email" label="Email" type="email" autoComplete="email" value={email} onChange={setEmail} />
      <PasswordField id="password" label="Password" autoComplete="current-password" value={password} onChange={setPassword} />
      <FormError>{error}</FormError>
      <SendButton busy={busy} busyWords="Signing in…">Sign in</SendButton>
      <Link to="/forgot-password" className="btn w-full text-brand underline underline-offset-4">I forgot my password</Link>
    </form>
  )
}

export default LoginForm
