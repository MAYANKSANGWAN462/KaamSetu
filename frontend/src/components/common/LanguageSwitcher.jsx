// Purpose: The language button at the top of every page. It shows the language in its own
// letters, so a person who ended up in the wrong one still finds the way back.
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLanguage } from '../../context/LanguageContext'
import { findLanguage } from '../../locales/languages'
import LanguageChoices from './LanguageChoices'
import { headerButton } from './ThemeToggle'
import { LanguageIcon } from './icons'

const LanguageSwitcher = () => {
  const { t } = useTranslation()
  const { language } = useLanguage()
  const [open, setOpen] = useState(false)
  const box = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const close = (event) => {
      if (event.key === 'Escape' || (event.type === 'mousedown' && !box.current?.contains(event.target))) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  return (
    <div ref={box} className="md:relative">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={headerButton}>
        <LanguageIcon className="h-5 w-5" />
        <span className="whitespace-nowrap">{findLanguage(language).name}</span>
      </button>
      {open && (
        <div className="absolute inset-x-0 top-full z-50 rounded-2xl border border-gray-200 bg-white p-4 shadow-2xl shadow-black/20 dark:border-white/15 dark:bg-[#141824] md:left-auto md:w-96">
          <h2>{t('common.language')}</h2>
          <LanguageChoices onDone={() => setOpen(false)} />
        </div>
      )}
    </div>
  )
}

export default LanguageSwitcher
