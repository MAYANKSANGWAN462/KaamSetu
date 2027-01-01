// Purpose: Collects and validates registration details before account creation.
import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useGoogleLogin } from '@react-oauth/google'
import { validateName, validateEmail, validatePassword } from '../../utils/validators'
import {
  DoneIcon, EmailIcon, ErrorIcon, ExpandIcon, HideIcon, LoadingIcon, LockIcon, NextIcon,
  ProfileIcon, RefusedIcon, SafeIcon, ViewIcon,
} from '../common/icons'

// const LANGUAGES = [
//   { value: 'en', label: 'English', flag: '🇬🇧' },
//   { value: 'hi', label: 'हिन्दी', flag: '🇮🇳' },
//   { value: 'pa', label: 'ਪੰਜਾਬੀ', flag: '🇮🇳' },
//   { value: 'ta', label: 'தமிழ்', flag: '🇮🇳' },
//   { value: 'bn', label: 'বাংলা', flag: '🇮🇳' },
// ]

const PasswordStrength = ({ password }) => {
  const getStrength = () => {
    if (!password) return { score: 0, label: '', color: '' }
    let score = 0
    if (password.length >= 8) score++
    if (password.length >= 10) score++
    if (/[A-Z]/.test(password)) score++
    if (/[0-9]/.test(password)) score++
    if (/[^A-Za-z0-9]/.test(password)) score++
    if (score <= 1) return { score, label: 'Weak', color: 'bg-red-500' }
    if (score <= 3) return { score, label: 'Fair', color: 'bg-amber-500' }
    return { score, label: 'Strong', color: 'bg-green-500' }
  }

  const { score, label, color } = getStrength()
  if (!password) return null

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      className="mt-2"
    >
      <div className="flex gap-1 mb-1">
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className={`flex-1 h-1 rounded-full transition-all duration-500 ${
              i <= score ? color : 'bg-gray-200 dark:bg-white/10'
            }`}
          />
        ))}
      </div>
      <p className={`text-xs font-medium ${
        label === 'Weak' ? 'text-red-500' :
        label === 'Fair' ? 'text-amber-500' : 'text-green-500'
      }`}>
        {label} password
      </p>
    </motion.div>
  )
}

const RegisterForm = ({ onSubmit }) => {
  const [formData, setFormData] = useState({
  name: '',
  email: '',
  password: '',
  confirmPassword: '',
})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [focusedField, setFocusedField] = useState(null)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const googleSignUpRedirect = useGoogleLogin({
    flow: 'auth-code',
    ux_mode: 'redirect',
    redirect_uri: window.location.origin + '/register',
  })

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value })
    if (error) setError('')
  }

  const validateForm = () => {
    if (!validateName(formData.name)) {
      setError('Name must be at least 2 characters')
      return false
    }
    if (!validateEmail(formData.email)) {
      setError('Please enter a valid email address')
      return false
    }
    if (!validatePassword(formData.password)) {
      setError('Password must be at least 8 characters')
      return false
    }
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match')
      return false
    }
    return true
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validateForm()) return
    setError('')
    setLoading(true)
    const { confirmPassword, ...submitData } = formData
    // localStorage.setItem('language', submitData.language || 'en')
    try {
      const result = await onSubmit(submitData)
      if (result && result.success === false) {
        setError(result.message || 'Registration failed. Please try again.')
      }
    } catch (err) {
      const msg =
        err?.response?.data?.message || err?.message || 'Registration failed. Please try again.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  const inputBase = (field) => `
    w-full rounded-xl px-4 py-3.5 text-base font-medium
    bg-gray-50 dark:bg-white/5
    border-2 transition-all duration-300 outline-none
    text-gray-900 dark:text-gray-100
    placeholder:text-gray-400 dark:placeholder:text-gray-500
    ${focusedField === field
      ? 'border-amber-400 dark:border-amber-400 shadow-[0_0_0_4px_rgba(251,191,36,0.12)]'
      : 'border-gray-200 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/20'
    }
  `

  const LabelIcon = ({ children }) => (
    <span className={`w-4 h-4 transition-colors duration-300 ${focusedField ? 'text-amber-500' : 'text-gray-400'}`}>
      {children}
    </span>
  )

  return (
    <form onSubmit={handleSubmit} className="space-y-4">

      {/* Google Sign Up Button */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.02, duration: 0.4 }}
      >
        <button
          type="button"
          onClick={() => googleSignUpRedirect()}
          className="w-full flex items-center justify-center gap-3 rounded-xl border-2 border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 px-4 py-3 text-sm font-medium text-gray-700 dark:text-gray-200 hover:border-gray-300 dark:hover:border-white/20 hover:bg-gray-50 dark:hover:bg-white/10 transition-all duration-300"
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5 flex-shrink-0">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
          </svg>
          Sign up with Google
        </button>
      </motion.div>

      {/* Divider */}
      <div className="flex items-center gap-3">
        <div className="flex-1 h-px bg-gray-200 dark:bg-white/10" />
        <span className="text-xs text-gray-400">or</span>
        <div className="flex-1 h-px bg-gray-200 dark:bg-white/10" />
      </div>

      {/* Error Alert */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            className="flex items-center gap-3 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-400 px-4 py-3 rounded-xl text-sm font-medium"
          >
            <ErrorIcon className="w-4 h-4 flex-shrink-0" />
            {error}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full Name */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05, duration: 0.4 }}
      >
        <label className="block text-sm font-semibold text-gray-500 dark:text-gray-400 mb-2">
          Full Name
        </label>
        <div className="relative">
          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
            <ProfileIcon className={`w-4 h-4 transition-colors duration-300 ${focusedField === 'name' ? 'text-amber-500' : 'text-gray-400'}`} />
          </div>
          <input
            type="text"
            name="name"
            value={formData.name}
            onChange={handleChange}
            onFocus={() => setFocusedField('name')}
            onBlur={() => setFocusedField(null)}
            className={inputBase('name') + ' pl-10'}
            placeholder="Your full name"
            required
          />
        </div>
      </motion.div>

      {/* Email */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1, duration: 0.4 }}
      >
        <label className="block text-sm font-semibold text-gray-500 dark:text-gray-400 mb-2">
          Email Address
        </label>
        <div className="relative">
          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
            <EmailIcon className={`w-4 h-4 transition-colors duration-300 ${focusedField === 'email' ? 'text-amber-500' : 'text-gray-400'}`} />
          </div>
          <input
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            onFocus={() => setFocusedField('email')}
            onBlur={() => setFocusedField(null)}
            className={inputBase('email') + ' pl-10'}
            placeholder="example@email.com"
            required
          />
        </div>
      </motion.div>

      {/* Language
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15, duration: 0.4 }}
      >
        <label className="block text-sm font-semibold text-gray-500 dark:text-gray-400 mb-2">
          Preferred Language
        </label>
        <div className="relative">
          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-base">
            {LANGUAGES.find(l => l.value === formData.language)?.flag}
          </div>
          <select
            name="language"
            value={formData.language}
            onChange={handleChange}
            onFocus={() => setFocusedField('language')}
            onBlur={() => setFocusedField(null)}
            className={inputBase('language') + ' pl-10 appearance-none cursor-pointer'}
          >
            {LANGUAGES.map(lang => (
              <option key={lang.value} value={lang.value}>
                {lang.flag} {lang.label}
              </option>
            ))}
          </select>
          <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
            <ExpandIcon className="w-4 h-4 text-gray-400" />
          </div>
        </div>
      </motion.div> */}

      {/* Password */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.4 }}
      >
        <label className="block text-sm font-semibold text-gray-500 dark:text-gray-400 mb-2">
          Password
        </label>
        <div className="relative">
          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
            <LockIcon className={`w-4 h-4 transition-colors duration-300 ${focusedField === 'password' ? 'text-amber-500' : 'text-gray-400'}`} />
          </div>
          <input
            type={showPassword ? 'text' : 'password'}
            name="password"
            value={formData.password}
            onChange={handleChange}
            onFocus={() => setFocusedField('password')}
            onBlur={() => setFocusedField(null)}
            className={inputBase('password') + ' pl-10 pr-11'}
            placeholder="Minimum 8 characters"
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-amber-500 transition-colors duration-200"
          >
            {showPassword ? (
              <HideIcon className="w-4 h-4" />
            ) : (
              <ViewIcon className="w-4 h-4" />
            )}
          </button>
        </div>
        <PasswordStrength password={formData.password} />
      </motion.div>

      {/* Confirm Password */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25, duration: 0.4 }}
      >
        <label className="block text-sm font-semibold text-gray-500 dark:text-gray-400 mb-2">
          Confirm Password
        </label>
        <div className="relative">
          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
            <SafeIcon className={`w-4 h-4 transition-colors duration-300 ${focusedField === 'confirmPassword' ? 'text-amber-500' : 'text-gray-400'}`} />
          </div>
          <input
            type={showConfirm ? 'text' : 'password'}
            name="confirmPassword"
            value={formData.confirmPassword}
            onChange={handleChange}
            onFocus={() => setFocusedField('confirmPassword')}
            onBlur={() => setFocusedField(null)}
            className={`${inputBase('confirmPassword')} pl-10 pr-11 ${
              formData.confirmPassword && formData.password !== formData.confirmPassword
                ? '!border-red-400 dark:!border-red-400'
                : formData.confirmPassword && formData.password === formData.confirmPassword
                ? '!border-green-400 dark:!border-green-400'
                : ''
            }`}
            placeholder="Re-enter your password"
            required
          />
          <button
            type="button"
            onClick={() => setShowConfirm(!showConfirm)}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-amber-500 transition-colors duration-200"
          >
            {showConfirm ? (
              <HideIcon className="w-4 h-4" />
            ) : (
              <ViewIcon className="w-4 h-4" />
            )}
          </button>
          {/* Match indicator */}
          <AnimatePresence>
            {formData.confirmPassword && (
              <motion.div
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.5 }}
                className="absolute right-10 top-1/2 -translate-y-1/2"
              >
                {formData.password === formData.confirmPassword ? (
                  <DoneIcon className="w-4 h-4 text-green-500" />
                ) : (
                  <RefusedIcon className="w-4 h-4 text-red-400" />
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>

      {/* Terms note */}
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3, duration: 0.4 }}
        className="text-xs text-gray-400 dark:text-gray-500 text-center leading-relaxed"
      >
        By creating an account, you agree to our{' '}
        <span className="text-amber-600 dark:text-amber-400 hover:underline cursor-pointer">Terms of Service</span>
        {' '}and{' '}
        <span className="text-amber-600 dark:text-amber-400 hover:underline cursor-pointer">Privacy Policy</span>
      </motion.p>

      {/* Submit Button */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.4 }}
      >
        <motion.button
          whileHover={{ scale: 1.01, y: -1 }}
          whileTap={{ scale: 0.98 }}
          type="submit"
          disabled={loading}
          className="relative w-full overflow-hidden rounded-xl py-3.5 font-semibold text-sm tracking-wide text-white
            bg-gradient-to-r from-[#d4963e] to-[#b86e2a]
           
            disabled:opacity-60 disabled:cursor-not-allowed
            shadow-lg shadow-amber-500/25 hover:shadow-amber-500/40
            transition-all duration-300"
        >
          <AnimatePresence mode="wait">
            {loading ? (
              <motion.span
                key="loading"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="flex items-center justify-center gap-2"
              >
                <LoadingIcon className="animate-spin w-4 h-4" />
                Creating your account...
              </motion.span>
            ) : (
              <motion.span
                key="idle"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="flex items-center justify-center gap-2"
              >
                Create Account
                <NextIcon className="w-4 h-4" />
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>
      </motion.div>
    </form>
  )
}

export default RegisterForm