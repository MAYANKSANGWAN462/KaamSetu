// Purpose: "News" in the header: the list, how many are new, and a pop-up for the newest one.
// Everything comes from the server, so it is the same on every device of the person.
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import { useAuth } from '../../context/AuthContext'
import { keys, useNews } from '../../hooks/queries'
import { notificationService } from '../../services'
import queryClient from '../../services/queryClient'
import { errorText } from '../../utils/errors'
import { agoText } from '../../utils/format'
import CountBadge from './CountBadge'
import { LoadingIcon, NotificationIcon } from './icons'
import { newsInWords } from './news'
import { Problem, Waiting } from './Notice'
import { headerButton } from './ThemeToggle'

// Before, each browser kept its own copy
const forgetOldCopies = () => {
  try {
    Object.keys(localStorage).filter((key) => key.startsWith('kaamsetu_notifs_')).forEach((key) => localStorage.removeItem(key))
  } catch {
    // Nothing was kept on this phone
  }
}

/** Shown as read at once. Comes back as new when the server refuses. */
const markRead = async (me, id) => {
  const queryKey = keys.news(me)
  await queryClient.cancelQueries({ queryKey })
  const before = queryClient.getQueryData(queryKey)
  const isMeant = (line) => !line.isRead && (!id || line._id === id)
  queryClient.setQueryData(queryKey, (data) => data && ({
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      unreadCount: id ? Math.max(0, page.unreadCount - 1) : 0,
      notifications: page.notifications.map((line) => (isMeant(line) ? { ...line, isRead: true } : line)),
    })),
  }))
  try {
    await (id ? notificationService.markRead(id) : notificationService.markAllRead())
  } catch (error) {
    queryClient.setQueryData(queryKey, before)
    toast.error(errorText(error))
  }
}

const Picture = ({ Icon, color }) => (
  <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${color}`}><Icon className="h-5 w-5" /></span>
)

const NotificationBell = () => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const me = user?._id
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const boxRef = useRef(null)
  const { data, error, isFetching, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useNews()

  const lines = data?.pages.flatMap((page) => page.notifications) || []
  const newest = lines[0]
  // The open chat is being read right now. Its line is cleared in a moment.
  const isOnScreen = (line) => line.link === pathname && line.type === 'newMessage' && document.visibilityState === 'visible'
  const unread = (data?.pages[0].unreadCount || 0) - lines.filter((line) => !line.isRead && isOnScreen(line)).length

  useEffect(forgetOldCopies, [])

  const openLine = (line) => {
    if (!line.isRead) markRead(me, line._id)
    setOpen(false)
    navigate(line.link)
  }

  // One pop-up for the newest line, also for what came while there was no internet. Nothing for
  // what was there when the page was opened.
  const shownUntil = useRef(null)
  const openRef = useRef(openLine)
  openRef.current = openLine
  useEffect(() => {
    if (!data) return
    const time = newest?.createdAt || ''
    const last = shownUntil.current
    shownUntil.current = last && last > time ? last : time
    if (last === null || time <= last || newest.isRead || isOnScreen(newest)) return
    const { Icon, color, title, body } = newsInWords(newest, t)
    toast((popUp) => (
      <button type="button" onClick={() => { toast.dismiss(popUp.id); openRef.current(newest) }} className="flex min-h-12 items-center gap-3 text-left text-base">
        <Picture Icon={Icon} color={color} />
        <span className="min-w-0 [overflow-wrap:anywhere]">
          <span className="block font-bold">{title}</span>
          <span className="line-clamp-2">{body}</span>
        </span>
      </button>
    ), { duration: 6000 })
  }, [data]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return undefined
    const close = (event) => { if (!boxRef.current?.contains(event.target)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  if (!user) return null

  return (
    <div className="md:relative" ref={boxRef}>
      <button type="button" onClick={() => setOpen((before) => !before)} aria-expanded={open} className={headerButton}>
        <NotificationIcon className="h-5 w-5" />
        {t('news.news')}
        <CountBadge count={unread} className="absolute right-0 top-0" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.15 }}
            className="absolute inset-x-0 top-full z-50 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl shadow-black/20 dark:border-white/15 dark:bg-[#141824] md:left-auto md:w-96"
          >
            <h2 className="mb-0 px-4 py-3">{t('news.forYou')}</h2>
            <div className="max-h-[min(420px,55vh)] divide-y divide-gray-200 overflow-y-auto overscroll-contain border-t border-gray-200 dark:divide-white/10 dark:border-white/10">
              {!data && (error && !isFetching ? <Problem error={error} fallback="news.notLoaded" onRetry={refetch} /> : <Waiting />)}
              {data && !lines.length && <p className="px-4 py-8 text-center text-base text-soft">{t('news.nothing')}</p>}
              {lines.map((line) => {
                const { Icon, color, title, body } = newsInWords(line, t)
                return (
                  <button
                    key={line._id}
                    type="button"
                    onClick={() => openLine(line)}
                    className={`flex min-h-16 w-full items-start gap-3 px-4 py-3 text-left ${line.isRead ? '' : 'bg-[#fff6e8] dark:bg-[#e0a458]/10'}`}
                  >
                    <Picture Icon={Icon} color={color} />
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      <span className="block text-base font-bold text-title">{title}</span>
                      <span className="line-clamp-3 text-base text-soft">{body}</span>
                      <span className="text-xs text-soft">{agoText(line.createdAt)}</span>
                    </span>
                  </button>
                )
              })}
              {hasNextPage && (
                <div className="p-3">
                  <button type="button" onClick={() => fetchNextPage()} disabled={isFetchingNextPage} className="btn btn-plain w-full">
                    {isFetchingNextPage && <LoadingIcon className="h-5 w-5 animate-spin" />}
                    {t('news.older')}
                  </button>
                </div>
              )}
            </div>
            {unread > 0 && (
              <div className="border-t border-gray-200 p-3 dark:border-white/10">
                <button type="button" onClick={() => markRead(me)} className="btn btn-plain w-full">{t('news.allSeen')}</button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default NotificationBell
