import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '../context/AuthContext'
import { rememberPage, takePage } from '../utils/afterLogin'
import RegisterForm from '../components/auth/RegisterForm'
import Page, { PageWidth } from '../components/common/Page'
import { ErrorIcon, LoadingIcon, LocationIcon, MessageIcon, SafeIcon } from '../components/common/icons'
import SceneBackground from '../components/common/SceneBackground'

const Register = () => {
  const { register, googleLogin } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [error, setError] = useState('')
  const [googleLoading, setGoogleLoading] = useState(false)

  // Handle Google OAuth redirect callback — Google sends ?code= back to this page
  useEffect(() => {
    const code = searchParams.get('code')
    if (!code) {
      // Kept for the way through Google. Coming here without a page forgets an older one.
      const wanted = searchParams.get('redirect')
      if (wanted) rememberPage(wanted)
      else takePage()
      return
    }

    setSearchParams({}, { replace: true })
    setGoogleLoading(true)

    googleLogin(code, window.location.origin + '/register')
      .then((result) => {
        if (result?.success) {
          navigate(takePage(), { replace: true })
        } else {
          setError(result?.message || 'Signing up with Google did not work')
        }
      })
      .catch(() => setError('Signing up with Google did not work. Please try again.'))
      .finally(() => setGoogleLoading(false))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const handleSubmit = async (userData) => {
    const result = await register(userData)
    if (result.success) {
      navigate(takePage(), { replace: true })
    }
    return result
  }

  return (
    <Page flush>
      <div className="flex flex-1">

      {/* ── LEFT PANEL ── */}
      <div className="hidden lg:flex lg:w-5/12 relative overflow-hidden flex-col justify-between p-12">
        <SceneBackground place="panel" />

        <div className="relative space-y-5">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          >
            <h2 className="text-3xl font-black scene-title leading-tight mb-3">
              Work and workers<br />
              <span className="scene-accent">near you</span>
            </h2>
            <p className="scene-text text-base leading-relaxed">
              Look for work, or find a worker. You can always do both.
            </p>
          </motion.div>

          {[
            { Icon: SafeIcon, text: 'One account to work and to hire' },
            { Icon: LocationIcon, text: 'Find work or workers near you' },
            { Icon: MessageIcon, text: 'Talk here before you meet' },
          ].map(({ Icon, text }, i) => (
            <motion.div
              key={text}
              initial={{ opacity: 0, x: -14 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3 + i * 0.08, duration: 0.45 }}
              className="flex items-center gap-3 bg-white dark:bg-[#0d1525] rounded-2xl border border-white dark:border-white/15 px-4 py-3.5"
            >
              <Icon className="w-5 h-5 flex-shrink-0 text-brand" />
              <p className="text-gray-800 dark:text-gray-100 text-sm leading-snug">{text}</p>
            </motion.div>
          ))}
        </div>

        <div className="relative">
          <p className="inline-block rounded-lg bg-black/70 px-3 py-1.5 text-sm text-white">© KaamSetu. All rights reserved.</p>
        </div>
      </div>

      {/* ── RIGHT PANEL ── */}
      <div className="flex flex-1 min-w-0 flex-col py-[var(--page-gap)]">
        <PageWidth width="md" className="my-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-md"
        >
          <div className="mb-5">
            <h1 className="text-2xl font-black text-gray-900 dark:text-white mb-1.5">Create account</h1>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Already registered?{' '}
              <Link to={`/login${searchParams.size ? `?${searchParams}` : ''}`} className="inline-flex min-h-12 items-center text-brand font-bold underline underline-offset-4">
                Sign in
              </Link>
            </p>
          </div>

          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-3 bg-red-50 dark:bg-red-500/10 border border-red-200/70 dark:border-red-500/20 text-red-700 dark:text-red-400 px-4 py-3 rounded-2xl text-base font-semibold mb-6"
              >
                <ErrorIcon className="w-4 h-4 flex-shrink-0" />
                {error}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="bg-white dark:bg-white/[0.04] rounded-3xl border border-[#e6e8ec] dark:border-white/[0.08] p-5 sm:p-7 shadow-sm">
            {googleLoading ? (
              <div className="flex flex-col items-center justify-center py-10 gap-3">
                <LoadingIcon className="animate-spin w-8 h-8 text-amber-500" />
                <p className="text-sm text-gray-600 dark:text-gray-400">Creating your account with Google...</p>
              </div>
            ) : (
              <RegisterForm onSubmit={handleSubmit} />
            )}
          </div>

          <p className="text-center mt-4 text-xs text-gray-600 dark:text-gray-400">
            By signing up you agree to our{' '}
            <span className="text-brand cursor-pointer hover:underline">Terms</span>
            {' '}and{' '}
            <span className="text-brand cursor-pointer hover:underline">Privacy Policy</span>
          </p>
        </motion.div>
        </PageWidth>
      </div>
      </div>
    </Page>
  )
}

export default Register