// Purpose: Compact, minimal footer. Neutral surface + amber accent.
// Kept short on purpose — the old tall footer forced extra scroll on every page.
import { Link } from 'react-router-dom'
import { Trans, useTranslation } from 'react-i18next'
import { config } from '../../config'
import KaamSetuWordmark from './KaamSetuWordmark'
import { HeartIcon } from './icons'

const Footer = () => {
  const { t } = useTranslation()
  const currentYear = new Date().getFullYear()

  const links = [
    { label: t('common.findWork'), href: '/jobs' },
    { label: t('common.findWorker'), href: '/workers' },
    { label: t('common.messages'), href: '/messages' },
    { label: t('common.about'), href: '#' },
    { label: t('common.privacy'), href: '#' },
    { label: t('common.terms'), href: '#' },
  ]

  return (
    <footer className="site-footer hidden md:block shrink-0 border-t border-gray-200 dark:border-white/10 bg-white dark:bg-[#0b0e14]">
      <div className="max-w-screen-xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">

          {/* Brand (5a font + 5b bridge) */}
          <Link to="/" className="inline-flex min-h-12 w-fit items-center">
            <KaamSetuWordmark size="sm" />
          </Link>

          {/* Links — wrap on mobile, inline on desktop */}
          <nav className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {links.map((link) => (
              <Link
                key={link.label}
                to={link.href}
                className="inline-flex min-h-12 items-center text-sm text-gray-600 dark:text-gray-400 hover:text-amber-600 dark:hover:text-amber-400 transition-colors duration-200"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        {/* Bottom bar */}
        <div className="mt-6 pt-5 border-t border-gray-100 dark:border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="text-xs text-gray-600 dark:text-gray-400">
            © {currentYear} {config.appName}.{' '}
            <Trans i18nKey="common.madeWithLove" components={{ heart: <HeartIcon className="inline w-3 h-3 text-red-700 dark:text-red-300" /> }} />
          </p>
          <a
            href="mailto:support@kaamsetu.com"
            className="inline-flex min-h-12 items-center text-xs text-gray-600 dark:text-gray-400 hover:text-amber-600 dark:hover:text-amber-400 transition-colors duration-200"
          >
            support@kaamsetu.com
          </a>
        </div>
      </div>
    </footer>
  )
}

export default Footer
