// Purpose: The language of the website. Each phone keeps its own. The account gets a copy, so
// emails are in the right language.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import { useAuth } from './AuthContext'
import { authService } from '../services'
import { changeLanguage } from '../i18n'
import { saveLanguage, savedLanguage } from '../locales/languages'

const LanguageContext = createContext(null)

export const useLanguage = () => useContext(LanguageContext)

/** chosen: false until someone picked a language on this phone. changing: the code on its way. */
export const LanguageProvider = ({ children }) => {
  const { user } = useAuth()
  const { t, i18n } = useTranslation()
  const [chosen, setChosen] = useState(savedLanguage)
  const [changing, setChanging] = useState(null)
  const userId = user?._id

  const choose = useCallback(async (code) => {
    setChanging(code)
    try {
      await changeLanguage(code)
      saveLanguage(code)
      setChosen(code)
      if (userId) authService.updateLanguage(code).catch(() => {})
      return true
    } catch {
      toast.error(t('errors.noInternet'))
      return false
    } finally {
      setChanging(null)
    }
  }, [userId, t])

  // Chosen before signing in, and the account has none yet. null comes from the server.
  // undefined is a login saved by an older version, which does not know.
  const accountLanguage = user?.language
  useEffect(() => {
    if (userId && chosen && accountLanguage === null) authService.updateLanguage(chosen).catch(() => {})
  }, [userId, accountLanguage]) // eslint-disable-line react-hooks/exhaustive-deps

  const value = useMemo(
    () => ({ language: i18n.language, chosen: Boolean(chosen), changing, choose }),
    [i18n.language, chosen, changing, choose]
  )
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}
