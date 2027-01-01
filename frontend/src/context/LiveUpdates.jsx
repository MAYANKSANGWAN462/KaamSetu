// Purpose: The only listener for changes on the server. The server says what kind of thing
// changed (backend/constants/notifications.js) and its IDs. Here that becomes "ask again for
// these", and only what is on the screen right now is really asked for.
import { useEffect, useRef } from 'react'
import { useAuth } from './AuthContext'
import { useSocket } from './SocketContext'
import outbox from '../services/outbox'
import queryClient from '../services/queryClient'

const COLLECT_MS = 100 // one action often brings several changes
const JUST_OPENED_MS = 2000

/** The beginnings of all keys (hooks/queries.js) that a change touches. */
const keysOf = ({ kind, jobId, conversationId, personId }) => {
  const work = [['home'], ['myJobs'], ['myWork'], ...(jobId ? [['job', jobId]] : [])]
  switch (kind.split('.')[0]) {
    case 'application':
    case 'job':
    case 'payment':
      return work
    case 'contact':
      return [...work, ['chats'], ['worker']]
    case 'message':
      return [['chat', conversationId], ['chats'], ['unread'], ['home']]
    case 'profile':
      return [['worker', personId], ['person', personId], ['chats'], ['home'], ['myWork'], ['job']]
    case 'review':
      return [['worker', personId], ...(jobId ? [['job', jobId]] : [])]
    case 'news':
      return [['news']]
    default:
      return []
  }
}

const LiveUpdates = () => {
  const { user, refreshUser } = useAuth()
  const socket = useSocket()
  const userId = user?._id
  const refreshMe = useRef(refreshUser)
  refreshMe.current = refreshUser

  useEffect(() => {
    if (!socket) return undefined
    const openedAt = Date.now()
    const wanted = new Map()
    let isFirst = true
    let timer

    const onChanged = (change) => {
      keysOf(change).forEach((key) => wanted.set(key.join(), key))
      if (change.personId === userId && change.kind.startsWith('profile')) refreshMe.current()
      timer ??= setTimeout(() => {
        timer = undefined
        const list = [...wanted.values()]
        wanted.clear()
        list.forEach((queryKey) => queryClient.invalidateQueries({ queryKey }))
      }, COLLECT_MS)
    }

    // Whatever happened while the line was cut is not sent again, so ask for everything on the
    // screen. Not when the page was opened a moment ago: then it is fresh.
    const onConnect = () => {
      if (!isFirst || Date.now() - openedAt > JUST_OPENED_MS) queryClient.invalidateQueries()
      isFirst = false
      outbox.flush()
    }

    socket.on('changed', onChanged)
    socket.on('connect', onConnect)
    return () => {
      clearTimeout(timer)
      socket.off('changed', onChanged)
      socket.off('connect', onConnect)
    }
  }, [socket, userId])

  // What the last person saw is forgotten
  const lastUser = useRef(userId)
  useEffect(() => {
    const last = lastUser.current
    lastUser.current = userId
    if (last && last !== userId) queryClient.removeQueries({ predicate: ({ queryKey }) => queryKey.at(-1) === last })
  }, [userId])

  // Messages that are not sent yet belong to this person
  useEffect(() => {
    if (!userId) return undefined
    outbox.open(userId)
    const flush = () => outbox.flush()
    window.addEventListener('online', flush)
    return () => {
      window.removeEventListener('online', flush)
      outbox.close()
    }
  }, [userId])

  return null
}

export default LiveUpdates
