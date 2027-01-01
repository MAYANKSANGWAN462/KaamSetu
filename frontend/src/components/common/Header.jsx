// Purpose: The top of every page. Phones show only the name, the look and the news, because
// their links are in the bar at the bottom. Computers show the same links here.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import CountBadge from './CountBadge'
import LanguageSwitcher from './LanguageSwitcher'
import { useAuth } from '../../context/AuthContext'
import { useTabs } from './MobileTabBar'
import ThemeToggle from './ThemeToggle'
import KaamSetuWordmark from './KaamSetuWordmark'
import NotificationBell from './NotificationBell'

const Header = () => {
  const { t } = useTranslation()
  const { isAuthenticated } = useAuth()
  const tabs = useTabs()
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])

  return (
    <header
      className={`site-header sticky top-0 z-40 h-[var(--header-h)] shrink-0 bg-white/95 pt-safe backdrop-blur-xl dark:bg-[#0b0e14]/95 ${
        scrolled ? 'shadow-md shadow-black/5 dark:shadow-black/40' : ''
      }`}
    >
      <div className="relative mx-auto flex h-16 max-w-screen-xl items-center gap-1 px-4 sm:px-6">
        <Link to="/" className="flex min-h-12 shrink-0 items-center no-select">
          <KaamSetuWordmark size="sm" />
        </Link>

        <nav aria-label={t('common.mainMenu')} className="ml-4 hidden items-center gap-1 md:flex lg:ml-8">
          {tabs.map(({ to, label, active, isMain, count }) => (
            <Link
              key={to}
              to={to}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-12 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-base font-semibold lg:px-4 ${
                isMain
                  ? 'bg-gradient-to-br from-[#a8601f] to-[#8a4b16] text-white'
                  : active
                    ? 'bg-[#a8601f]/10 text-brand'
                    : 'text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-white/10'
              }`}
            >
              {label}
              <CountBadge count={count} />
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <LanguageSwitcher />
          <ThemeToggle />
          {isAuthenticated ? <NotificationBell /> : (
            <Link to="/login" className="btn btn-plain whitespace-nowrap px-4 md:hidden">{t('common.signIn')}</Link>
          )}
        </div>
      </div>
    </header>
  )
}

export default Header
