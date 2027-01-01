// frontend/src/components/common/NotificationBell.jsx
// Bell icon in header — shows dropdown of recent notifications + socket-driven toasts
import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '../../context/AuthContext'
import { useSocket } from '../../context/SocketContext'
import toast from 'react-hot-toast'
import { headerButton } from './ThemeToggle'
import {
  ApplicationIcon, CancelledIcon, ContactIcon, DoneIcon, MessageIcon, NotificationIcon,
  RefusedIcon,
} from './icons'

const MAX_STORED = 30

// Persist notifications in localStorage per user
const storageKey = (userId) => `kaamsetu_notifs_${userId}`

const loadNotifs = (userId) => {
  try { return JSON.parse(localStorage.getItem(storageKey(userId)) || '[]') } catch { return [] }
}

const saveNotifs = (userId, notifs) => {
  try { localStorage.setItem(storageKey(userId), JSON.stringify(notifs.slice(0, MAX_STORED))) } catch {}
}

const formatTime = (iso) => {
  if (!iso) return ''
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1)  return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24)  return hrs === 1 ? '1 hour ago' : `${hrs} hours ago`
  const days = Math.floor(hrs / 24)
  return days === 1 ? 'yesterday' : `${days} days ago`
}

const ICONS = {
  newApplication:       { Icon: ApplicationIcon, color: 'bg-blue-100 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400' },
  applicationAccepted:  { Icon: DoneIcon, color: 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-400' },
  applicationRejected:  { Icon: RefusedIcon, color: 'bg-red-100 dark:bg-red-500/15 text-red-700 dark:text-red-400' },
  hirerContact:         { Icon: ContactIcon, color: 'bg-amber-100 dark:bg-amber-500/15 text-[#95541a] dark:text-amber-400' },
  newMessage:           { Icon: MessageIcon, color: 'bg-purple-100 dark:bg-purple-500/15 text-purple-600 dark:text-purple-400' },
  jobCancelled:         { Icon: CancelledIcon, color: 'bg-red-100 dark:bg-red-500/15 text-red-700 dark:text-red-400' },
  applicationStatus:    { Icon: NotificationIcon, color: 'bg-[#f6f7f9] dark:bg-white/[0.06] text-brand' },
}

const toastIcon = (type) => {
  const { Icon, color } = ICONS[type]
  return (
    <span className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${color}`}>
      <Icon className="w-4 h-4" />
    </span>
  )
}

const NotificationBell = () => {
  const { user } = useAuth()
  const socket = useSocket()
  const navigate  = useNavigate()
  const [open, setOpen]             = useState(false)
  const [notifs, setNotifs]         = useState([])
  const [unread, setUnread]         = useState(0)
  const dropdownRef = useRef(null)

  // Load persisted notifications on mount
  useEffect(() => {
    if (!user?._id) return
    const stored = loadNotifs(user._id)
    setNotifs(stored)
    setUnread(stored.filter(n => !n.read).length)
  }, [user?._id])

  // Real-time events over the shared authenticated socket
  useEffect(() => {
    if (!socket || !user?._id) return

    const addNotif = (notif) => {
      setNotifs(prev => {
        const updated = [notif, ...prev].slice(0, MAX_STORED)
        saveNotifs(user._id, updated)
        return updated
      })
      setUnread(u => u + 1)
    }

    // New application received (hirer)
    const onNewApplication = (payload) => {
      const notif = {
        id: `${Date.now()}`, type: 'newApplication', read: false,
        title: 'Someone wants your work',
        body: `${payload.workerName || 'A worker'} wants: ${payload.jobTitle || 'your job'}`,
        link: `/jobs/${payload.jobId}`,
        createdAt: new Date().toISOString(),
      }
      addNotif(notif)
      toast(notif.body, { icon: toastIcon('newApplication'), duration: 4000 })
    }

    // Hirer contacts worker
    const onHirerContact = (payload) => {
      const notif = {
        id: `${Date.now()}`, type: 'hirerContact', read: false,
        title: 'Someone needs a worker',
        body: 'A person wants to talk to you about work.',
        link: '/messages',
        createdAt: new Date().toISOString(),
      }
      addNotif(notif)
      toast(notif.body, { icon: toastIcon('hirerContact'), duration: 4000 })
    }

    // Application status update (worker)
    const onStatusUpdate = (payload) => {
      const accepted = payload.status === 'accepted'
      const notif = {
        id: `${Date.now()}`,
        type: accepted ? 'applicationAccepted' : 'applicationRejected',
        read: false,
        title: accepted ? 'You got the work' : 'Not chosen this time',
        body: accepted
          ? 'Tap to see the work and to talk.'
          : 'Another person got this work. Look for other work.',
        link: payload.jobId ? `/jobs/${payload.jobId}` : null,
        createdAt: new Date().toISOString(),
      }
      addNotif(notif)
      toast(notif.body, {
        icon: toastIcon(notif.type), duration: 5000,
      })
    }

    // Job cancelled (worker who applied)
    const onJobCancelled = (payload) => {
      const notif = {
        id: `${Date.now()}`, type: 'jobCancelled', read: false,
        title: 'A job is closed',
        body: `${payload.title || 'A job'} is closed. Look for other work.`,
        link: '/my-applications',
        createdAt: new Date().toISOString(),
      }
      addNotif(notif)
      toast(notif.body, { icon: toastIcon('jobCancelled'), duration: 4000 })
    }

    // New direct message (receiver not necessarily in the thread)
    const onNewMessage = (payload) => {
      const convId = payload.conversationId
      // The person is looking at this chat already
      if (document.visibilityState === 'visible' && window.location.pathname === `/messages/${convId}`) return
      const notif = {
        id: `${Date.now()}`, type: 'newMessage', read: false,
        title: payload.senderName || 'New message',
        body: payload.preview || 'You have a new message',
        link: convId ? `/messages/${convId}` : '/messages',
        createdAt: payload.createdAt || new Date().toISOString(),
      }
      addNotif(notif)
      toast(notif.body, { icon: toastIcon('newMessage'), duration: 4000 })
    }

    socket.on('newApplication', onNewApplication)
    socket.on('hirerContact', onHirerContact)
    socket.on('applicationStatusUpdate', onStatusUpdate)
    socket.on('jobCancelled', onJobCancelled)
    socket.on('newMessage', onNewMessage)

    return () => {
      socket.off('newApplication', onNewApplication)
      socket.off('hirerContact', onHirerContact)
      socket.off('applicationStatusUpdate', onStatusUpdate)
      socket.off('jobCancelled', onJobCancelled)
      socket.off('newMessage', onNewMessage)
    }
  }, [socket, user?._id])

  // Close on outside click
  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setOpen(false)
    }
    if (open) document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const markAllRead = () => {
    const updated = notifs.map(n => ({ ...n, read: true }))
    setNotifs(updated)
    setUnread(0)
    if (user?._id) saveNotifs(user._id, updated)
  }

  const handleNotifClick = (notif) => {
    // Mark this one read
    const updated = notifs.map(n => n.id === notif.id ? { ...n, read: true } : n)
    setNotifs(updated)
    setUnread(updated.filter(n => !n.read).length)
    if (user?._id) saveNotifs(user._id, updated)
    setOpen(false)
    if (notif.link) navigate(notif.link)
  }

  const clearAll = () => {
    setNotifs([])
    setUnread(0)
    if (user?._id) saveNotifs(user._id, [])
  }

  if (!user) return null

  return (
    <div className="md:relative" ref={dropdownRef}>
      <button type="button" onClick={() => setOpen((before) => !before)} aria-expanded={open} className={headerButton}>
        <NotificationIcon className="h-5 w-5" />
        News
        {unread > 0 && (
          <span className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-700 px-1 text-xs font-bold text-white">
            {unread > 9 ? '9+' : unread}
            <span className="sr-only"> new</span>
          </span>
        )}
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
            <h2 className="mb-0 px-4 py-3">News for you</h2>
            <div className="max-h-[min(420px,55vh)] divide-y divide-gray-200 overflow-y-auto border-y border-gray-200 dark:divide-white/10 dark:border-white/10">
              {notifs.length === 0 ? (
                <p className="px-4 py-8 text-center text-base text-soft">Nothing new. We tell you here when someone answers or writes to you.</p>
              ) : (
                notifs.map((notif) => {
                  const { Icon, color } = ICONS[notif.type] || ICONS.applicationStatus
                  return (
                    <button
                      key={notif.id}
                      type="button"
                      onClick={() => handleNotifClick(notif)}
                      className={`flex min-h-16 w-full items-start gap-3 px-4 py-3 text-left ${notif.read ? '' : 'bg-[#fff6e8] dark:bg-[#e0a458]/10'}`}
                    >
                      <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${color}`}><Icon className="h-5 w-5" /></span>
                      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                        <span className="block text-base font-bold text-title">{notif.title}</span>
                        <span className="line-clamp-2 text-base text-soft">{notif.body}</span>
                        <span className="text-xs text-soft">{formatTime(notif.createdAt)}</span>
                      </span>
                    </button>
                  )
                })
              )}
            </div>
            {notifs.length > 0 && (
              <div className="grid grid-cols-2 gap-2 p-3">
                <button type="button" onClick={markAllRead} disabled={!unread} className="btn btn-plain px-2">All seen</button>
                <button type="button" onClick={clearAll} className="btn btn-plain px-2">Clear all</button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default NotificationBell
