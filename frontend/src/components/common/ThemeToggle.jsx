// Purpose: Changes between the light and the dark look. The word says what a tap gives.
import { useTranslation } from 'react-i18next'
import { useTheme } from '../../context/ThemeContext'
import { DayIcon, NightIcon } from './icons'

/** Picture above, word below. The bell next to it uses the same look. */
export const headerButton =
  'relative flex h-12 min-w-12 flex-col items-center justify-center gap-1 rounded-xl px-1.5 text-xs font-semibold leading-none text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/10'

const ThemeToggle = () => {
  const { t } = useTranslation()
  const { toggleTheme, isDark } = useTheme()
  const Icon = isDark ? DayIcon : NightIcon
  return (
    <button type="button" onClick={toggleTheme} className={headerButton}>
      <Icon className="h-5 w-5" />
      {isDark ? t('common.light') : t('common.dark')}
    </button>
  )
}

export default ThemeToggle
