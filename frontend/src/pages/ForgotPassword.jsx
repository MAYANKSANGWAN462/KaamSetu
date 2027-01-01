import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import axios from 'axios'
import { Trans, useTranslation } from 'react-i18next'
import { SAFE_VALUES } from '../i18n'
import { errorText } from '../utils/errors'
import { validateEmail } from '../utils/validators'
import Page from '../components/common/Page'
import { Field, FormError, SendButton } from '../components/auth/parts'
import { EmailIcon } from '../components/common/icons'

const ForgotPassword = () => {
  const { t } = useTranslation()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState(null)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    if (!validateEmail(email)) {
      setError('auth.writeEmail')
      return
    }
    setLoading(true)
    try {
      await axios.post(`${import.meta.env.VITE_API_URL}/api/auth/forgot-password`, { email })
      setSent(true)
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Page width="md" center title={t('auth.forgotTitle')}>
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
          {sent ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center space-y-4"
            >
              <div className="w-16 h-16 mx-auto bg-green-100 dark:bg-green-500/10 rounded-full flex items-center justify-center">
                <EmailIcon className="w-8 h-8 text-green-600 dark:text-green-400" />
              </div>
              <h2 className="text-xl font-black text-gray-900 dark:text-white">{t('auth.checkEmail')}</h2>
              <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                <Trans i18nKey="auth.linkSent" values={{ email }} {...SAFE_VALUES} components={{ b: <strong className="[overflow-wrap:anywhere]" /> }} />
              </p>
              <p className="text-base text-soft">
                {t('auth.nothingCame')}{' '}
                <button
                  onClick={() => { setSent(false); setEmail('') }}
                  className="inline-flex min-h-12 items-center text-brand font-bold underline underline-offset-4"
                >
                  {t('common.tryAgain')}
                </button>
              </p>
            </motion.div>
          ) : (
            <>
              <div className="mb-6">
                <h1 className="text-2xl font-black text-gray-900 dark:text-white mb-1.5">{t('auth.forgotTitle')}</h1>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {t('auth.forgotText')}
                </p>
              </div>

              <form onSubmit={handleSubmit} noValidate className="space-y-5">
                <Field id="email" label={t('auth.email')} type="email" autoComplete="email" value={email} onChange={setEmail} />
                <FormError>{error && errorText(error)}</FormError>
                <SendButton busy={loading} busyWords={t('auth.sending')}>{t('auth.sendLink')}</SendButton>
              </form>
            </>
          )}
        </div>

        <p className="text-center mt-6 text-sm text-gray-600 dark:text-gray-400">
          {t('auth.remember')}{' '}
          <Link to="/login" className="inline-flex min-h-12 items-center text-brand font-bold underline underline-offset-4">
            {t('common.signIn')}
          </Link>
        </p>
      </motion.div>
    </Page>
  )
}

export default ForgotPassword
