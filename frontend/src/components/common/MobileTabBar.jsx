// Purpose: The bar at the bottom of a phone. The middle button is the main action of what
// the person chose at home. Computers use the Header instead.
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useChoice } from '../../context/ChoiceContext'
import { AddIcon, HomeIcon, JobIcon, MessageIcon, ProfileIcon, SearchIcon, SignInIcon } from './icons'

const HOME = { to: '/', label: 'Home', Icon: HomeIcon, match: [] }
const MESSAGES = { to: '/messages', label: 'Messages', Icon: MessageIcon, match: ['/messages'] }
const ME = { to: '/profile', label: 'My details', Icon: ProfileIcon, match: ['/profile', '/worker/setup', '/worker/more'] }
const SIGN_IN = { to: '/login', label: 'Sign in', Icon: SignInIcon, match: ['/login', '/register'] }
const FIND_WORK = { to: '/jobs', label: 'Find work', Icon: SearchIcon, match: ['/jobs'] }
const FIND_WORKER = { to: '/workers', label: 'Workers', Icon: SearchIcon, match: ['/workers'] }

/** Also used by the Header, so phones and computers offer the same things. */
export const useTabs = () => {
  const { isAuthenticated } = useAuth()
  const { choice, wantsWorker } = useChoice()
  const { pathname } = useLocation()

  const mine = wantsWorker
    ? { to: '/my-jobs', label: 'My jobs', Icon: JobIcon, match: ['/my-jobs'] }
    : { to: '/my-applications', label: 'My work', Icon: JobIcon, match: ['/my-applications'] }
  const main = wantsWorker
    ? { to: '/post-job', label: 'Post a job', Icon: AddIcon, match: ['/post-job'] }
    : FIND_WORK

  const tabs = !choice
    ? [HOME, FIND_WORK, FIND_WORKER, isAuthenticated ? ME : SIGN_IN]
    : isAuthenticated
      ? [HOME, mine, { ...main, isMain: true }, MESSAGES, ME]
      : [HOME, { ...main, isMain: true }, SIGN_IN]

  return tabs.map((tab) => ({
    ...tab,
    active: tab.to === pathname || tab.match.some((path) => pathname === path || pathname.startsWith(`${path}/`)),
  }))
}

const MobileTabBar = () => (
  <nav
    aria-label="Main"
    className="tab-bar fixed inset-x-0 bottom-0 z-50 flex h-[var(--tabbar-space)] items-stretch border-t border-gray-200 bg-white pb-safe dark:border-white/10 dark:bg-[#0b0e14] md:hidden no-select"
  >
    {useTabs().map(({ to, label, Icon, active, isMain }) => (
      <Link
        key={to}
        to={to}
        aria-current={active ? 'page' : undefined}
        className={`relative flex min-w-0 flex-1 flex-col items-center justify-end gap-1 pb-2 text-xs font-semibold leading-none ${
          active || isMain ? 'text-brand' : 'text-gray-600 dark:text-gray-300'
        }`}
      >
        {active && <span className="absolute inset-x-3 top-0 h-[3px] rounded-b-full bg-[#a8601f] dark:bg-[#e0a458]" />}
        {isMain ? (
          <span className="absolute -top-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#a8601f] to-[#8a4b16] text-white shadow-lg ring-4 ring-white dark:ring-[#0b0e14]">
            <Icon className="h-7 w-7" />
          </span>
        ) : (
          <Icon className="h-6 w-6" />
        )}
        <span className="whitespace-nowrap max-[380px]:tracking-tight">{label}</span>
      </Link>
    ))}
  </nav>
)

export default MobileTabBar
