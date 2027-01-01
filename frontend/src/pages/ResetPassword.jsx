import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import axios from 'axios'
import { useTranslation } from 'react-i18next'
import { errorText } from '../utils/errors'
import { validatePassword } from '../utils/validators'
import Page from '../components/common/Page'
import { FormError, PasswordField, SendButton } from '../components/auth/parts'
import { DoneIcon } from '../components/common/icons'

const ResetPassword = () => {
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const token = searchParams.get('token')

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState(null)

  if (!token) {
    return (
      <Page width="md" center title={t('auth.newPasswordTitle')}>
        <div className="text-center space-y-4">
          <p className="text-gray-600 dark:text-gray-400">{t('auth.linkOver')}</p>
          <Link to="/forgot-password" className="inline-flex min-h-12 items-center text-brand font-bold underline underline-offset-4">
            {t('auth.newLink')}
          </Link>
        </div>
      </Page>
    )
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)

    if (!validatePassword(password)) {
      setError('auth.passwordShort')
      return
    }

    if (password !== confirmPassword) {
      setError('auth.passwordsDiffer')
      return
    }

    setLoading(true)
    try {
      await axios.post(`${import.meta.env.VITE_API_URL}/api/auth/reset-password`, { token, password })
      setDone(true)
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Page width="md" center title={t('auth.newPasswordTitle')}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md"
      >
        {/* Logo */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex min-h-12 items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#a8601f] to-[#8a4b16] flex items-center justify-center">
              <span className="text-white font-black text-sm">K</span>
            </div>
            <span className="text-gray-900 dark:text-white font-black text-xl tracking-tight">
              Kaam<span className="text-brand">Setu</span>
            </span>
          </Link>
        </div>

        <div className="bg-white dark:bg-white/[0.04] rounded-3xl border border-[#e6e8ec] dark:border-white/[0.08] p-5 sm:p-8 shadow-sm">
          {done ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center space-y-4"
            >
              <div className="w-16 h-16 mx-auto bg-green-100 dark:bg-green-500/10 rounded-full flex items-center justify-center">
                <DoneIcon className="w-8 h-8 text-green-600 dark:text-green-400" />
              </div>
              <h2 className="text-xl font-black text-gray-900 dark:text-white">{t('auth.passwordChanged')}</h2>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                {t('auth.passwordChangedText')}
              </p>
              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => navigate('/login')}
                className="btn btn-main btn-big"
              >
                {t('common.signIn')}
              </motion.button>
            </motion.div>
          ) : (
            <>
              <div className="mb-6">
                <h1 className="text-2xl font-black text-gray-900 dark:text-white mb-1.5">{t('auth.newPasswordTitle')}</h1>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {t('auth.newPasswordText')}
                </p>
              </div>

              <form onSubmit={handleSubmit} noValidate className="space-y-5">
                <PasswordField id="password" label={t('auth.newPassword')} autoComplete="new-password" placeholder={t('auth.atLeast8')} value={password} onChange={setPassword} />
                <PasswordField id="again" label={t('auth.passwordAgain')} autoComplete="new-password" value={confirmPassword} onChange={setConfirmPassword} />
                <FormError>{error && errorText(error)}</FormError>
                <SendButton busy={loading} busyWords={t('common.saving')}>{t('auth.saveNewPassword')}</SendButton>
              </form>
            </>
          )}
        </div>

        <p className="text-center mt-6 text-sm text-gray-600 dark:text-gray-400">
          <Link to="/login" className="inline-flex min-h-12 items-center text-brand font-bold underline underline-offset-4">
            {t('auth.backToSignIn')}
          </Link>
        </p>
      </motion.div>
    </Page>
  )
}

export default ResetPassword
