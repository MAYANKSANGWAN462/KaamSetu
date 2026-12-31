// Purpose: WhatsApp/Instagram-style two-pane messenger — conversation list (left)
// + chat window with a fixed input (right). One authenticated socket (SocketContext)
// drives real-time delivery, typing, and read state. The page itself never scrolls: the
// list and the messages each scroll on their own (see data-shell in styles/index.css).
// Switching chats does not load this screen again, so everything here depends on
// conversationId.
import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import { useSocket } from '../context/SocketContext'
import { messageService, userService } from '../services'
import useVisibleHeight from '../hooks/useVisibleHeight'

/* ── helpers ────────────────────────────────────────────── */

const senderIdOf = (msg) => String(msg?.senderId?._id ?? msg?.senderId ?? '')

const contentOf = (msg) => msg?.content ?? msg?.message ?? ''

const formatTime = (iso) => {
  if (!iso) return ''
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
}

const formatListTime = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  const diffDays = Math.floor((Date.now() - d) / 86400000)
  if (diffDays === 0) return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 7) return d.toLocaleDateString('en-IN', { weekday: 'short' })
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

const formatDateLabel = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  const today = new Date()
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return 'Today'
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

const groupByDate = (messages) => {
  const groups = {}
  messages.forEach((m) => {
    const key = formatDateLabel(m.createdAt)
    if (!groups[key]) groups[key] = []
    groups[key].push(m)
  })
  return Object.entries(groups)
}

const Avatar = ({ photo, name, size = 'md' }) => {
  const s = size === 'lg' ? 'w-10 h-10 text-sm' : 'w-12 h-12 text-lg'
  const initial = (name || 'U')[0].toUpperCase()
  return photo ? (
    <img src={photo} alt={name} className={`${s} rounded-2xl object-cover border-2 border-[#e6e8ec] dark:border-white/10`} />
  ) : (
    <div className={`${s} rounded-2xl bg-gradient-to-br from-[#d4963e] to-[#b86e2a] flex items-center justify-center text-white font-black shadow-sm shadow-[#c8833a]/20`}>
      {initial}
    </div>
  )
}

// The text box grows up to four lines, then scrolls inside
const LINE_PX = 24
const BOX_MAX_PX = LINE_PX * 4 + 26

// Closer to the newest message than this counts as reading the newest message
const NEAR_END_PX = 80

/* ── component ──────────────────────────────────────────── */

const Messenger = () => {
  const { conversationId } = useParams()
  const { user } = useAuth()
  const socket = useSocket()
  const navigate = useNavigate()

  const [conversations, setConversations] = useState([])
  const [loadingConvs, setLoadingConvs] = useState(true)
  const [search, setSearch] = useState('')

  const [messages, setMessages] = useState([])
  const [loadedChat, setLoadedChat] = useState(null) // the chat `messages` belongs to
  const [otherUser, setOtherUser] = useState(null)
  const [drafts, setDrafts] = useState({}) // unsent text of each chat
  const [sending, setSending] = useState(false)
  const [peerTyping, setPeerTyping] = useState(false)
  const [hasNew, setHasNew] = useState(false) // a message arrived below while reading older ones

  const listRef = useRef(null)
  const boxRef = useRef(null)
  const atEnd = useRef(true)
  const typingTimer = useRef(null)

  const loadingMsgs = Boolean(conversationId) && loadedChat !== conversationId
  const input = drafts[conversationId] || ''
  const setInput = (text) => setDrafts((prev) => ({ ...prev, [conversationId]: text }))

  const myId = String(user?._id || '')
  const otherUserId = conversationId
    ? conversationId.split('_').find((id) => id !== myId)
    : null

  /* ── screen: fill it exactly, above the keyboard; an open chat gets all of a phone ── */
  useVisibleHeight()
  useLayoutEffect(() => {
    document.documentElement.dataset.shell = conversationId ? 'messages-open' : 'messages'
    return () => { delete document.documentElement.dataset.shell }
  }, [conversationId])

  /* ── conversation list ── */
  const fetchConversations = useCallback(async () => {
    try {
      const res = await messageService.getConversations()
      setConversations(Array.isArray(res) ? res : res?.data || [])
    } catch {
      setConversations([])
    } finally {
      setLoadingConvs(false)
    }
  }, [])

  useEffect(() => { fetchConversations() }, [fetchConversations])

  /* ── active conversation: history + peer ── */
  useEffect(() => {
    if (!conversationId || !otherUserId) {
      setMessages([])
      setOtherUser(null)
      setLoadedChat(null)
      return
    }
    let cancelled = false
    setPeerTyping(false)
    setHasNew(false)

    ;(async () => {
      try {
        const [msgRes, userRes] = await Promise.all([
          messageService.getMessages(conversationId),
          userService.getUserById(otherUserId),
        ])
        if (cancelled) return
        setMessages(msgRes?.data?.messages || msgRes?.messages || [])
        setOtherUser(userRes?.data || userRes || null)
        // Opening a thread clears its unread badge in the list.
        setConversations((prev) =>
          prev.map((c) => (c.conversationId === conversationId ? { ...c, unreadCount: 0 } : c)))
      } catch {
        if (!cancelled) { setMessages([]); setOtherUser(null) }
      } finally {
        if (!cancelled) setLoadedChat(conversationId)
      }
    })()

    return () => { cancelled = true }
  }, [conversationId, otherUserId])

  /* ── socket: join active room + live events ── */
  useEffect(() => {
    if (!socket) return

    const onReceive = (payload) => {
      if (payload?.conversationId !== conversationId) return
      if (senderIdOf(payload) === myId) return
      if (!atEnd.current) setHasNew(true)
      setMessages((prev) => [...prev, {
        _id: payload.messageId || `rx-${Date.now()}`,
        content: payload.content,
        senderId: payload.senderId,
        createdAt: payload.createdAt || new Date().toISOString(),
        isRead: false,
      }])
    }

    const onTyping = ({ userId, isTyping }) => {
      if (String(userId) === myId) return
      if (otherUserId && String(userId) !== String(otherUserId)) return
      setPeerTyping(Boolean(isTyping))
      clearTimeout(typingTimer.current)
      if (isTyping) typingTimer.current = setTimeout(() => setPeerTyping(false), 2500)
    }

    // A message in any conversation refreshes the list previews/unread counts.
    const onNewMessage = () => { fetchConversations() }

    socket.on('receiveMessage', onReceive)
    socket.on('userTyping', onTyping)
    socket.on('newMessage', onNewMessage)

    if (conversationId) socket.emit('joinConversation', conversationId)

    return () => {
      socket.off('receiveMessage', onReceive)
      socket.off('userTyping', onTyping)
      socket.off('newMessage', onNewMessage)
      if (conversationId) socket.emit('leaveConversation', conversationId)
    }
  }, [socket, conversationId, otherUserId, myId, fetchConversations])

  /* ── scrolling: only the message list moves, never the page ── */
  const showNewest = (behavior = 'instant') => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior })
  }

  const handleListScroll = () => {
    const list = listRef.current
    atEnd.current = list.scrollHeight - list.scrollTop - list.clientHeight < NEAR_END_PX
    if (atEnd.current) setHasNew(false)
  }

  // A chat that was just opened starts at the newest message
  useLayoutEffect(() => {
    if (loadingMsgs) return
    atEnd.current = true
    showNewest()
  }, [conversationId, loadingMsgs])

  // Follow new messages, but leave a person who is reading older ones where they are
  useLayoutEffect(() => {
    if (atEnd.current) showNewest()
  }, [messages, peerTyping])

  // The list gets shorter when the keyboard opens or the text box grows
  useEffect(() => {
    if (!conversationId || !listRef.current) return undefined
    const observer = new ResizeObserver(() => { if (atEnd.current) showNewest() })
    observer.observe(listRef.current)
    return () => observer.disconnect()
  }, [Boolean(conversationId)]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ── text box grows with the text ── */
  useLayoutEffect(() => {
    const box = boxRef.current
    if (!box) return
    box.style.height = 'auto'
    const wanted = box.scrollHeight + 2 // the border
    box.style.height = `${Math.min(wanted, BOX_MAX_PX)}px`
    box.style.overflowY = wanted > BOX_MAX_PX ? 'auto' : 'hidden'
  }, [input, conversationId])

  /* ── send ── */
  const handleSend = async () => {
    const text = input.trim()
    if (!text || sending || !otherUserId) return
    setInput('')
    setSending(true)
    const optimistic = {
      _id: `opt-${Date.now()}`,
      content: text,
      senderId: myId,
      createdAt: new Date().toISOString(),
      optimistic: true,
    }
    atEnd.current = true // my own message is always shown
    setMessages((prev) => [...prev, optimistic])
    try {
      const res = await messageService.sendMessage(otherUserId, text)
      const sent = res?.data || res
      setMessages((prev) => prev.map((m) => (m._id === optimistic._id ? sent : m)))
      fetchConversations()
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m._id !== optimistic._id))
      toast.error(typeof err === 'string' ? err : 'Failed to send message')
    } finally {
      setSending(false)
    }
  }

  const handleInputChange = (e) => {
    setInput(e.target.value)
    if (socket && otherUserId) {
      socket.emit('typing', { receiverId: otherUserId, isTyping: true })
    }
  }

  const handleKeyDown = (e) => {
    if (e.key !== 'Enter' || e.shiftKey) return
    // On a phone Enter makes a new line and the Send button sends
    if (window.matchMedia('(pointer: coarse)').matches) return
    // Enter also confirms a word in Indian-language keyboards. That must not send.
    if (e.nativeEvent.isComposing) return
    e.preventDefault()
    handleSend()
  }

  const filteredConvs = conversations.filter(
    (c) => !search || c.name?.toLowerCase().includes(search.toLowerCase()))

  // Until the chat has loaded, the list already knows who it is with
  const other = loadingMsgs
    ? conversations.find((c) => c.conversationId === conversationId)
    : otherUser
  const otherName = other?.name || 'Chat'
  const otherPhoto = other?.profilePhoto
  const grouped = groupByDate(messages)

  /* ── render ── */
  return (
    <div className="flex flex-1 min-h-0 overflow-hidden pb-[var(--tabbar-space)]">

      {/* ── LEFT: conversation list ── */}
      <aside className={`w-full md:w-80 lg:w-96 flex-shrink-0 border-r border-[#e6e8ec] dark:border-white/8 bg-white dark:bg-white/[0.02] flex flex-col ${conversationId ? 'hidden md:flex' : 'flex'}`}>
        <div className="px-5 pt-5 pb-3 border-b border-[#e6e8ec] dark:border-white/8">
          <div className="flex items-center justify-between mb-3">
            <h1 className="text-2xl font-black text-gray-900 dark:text-white">Messages</h1>
            {conversations.some((c) => c.unreadCount > 0) && (
              <span className="px-3 py-1 rounded-full bg-[#c8933a]/10 border border-[#c8933a]/20 text-[#c8933a] text-sm font-bold">
                {conversations.filter((c) => c.unreadCount > 0).length} unread
              </span>
            )}
          </div>
          <div className="relative">
            <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8] pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search conversations…"
              className="w-full rounded-2xl bg-[#f6f7f9] dark:bg-white/[0.04] border border-[#e6e8ec] dark:border-white/10 pl-10 pr-4 py-2.5 text-base text-gray-800 dark:text-gray-200 placeholder:text-[#94a3b8] outline-none focus:border-[#c8933a]/60 transition-all duration-300"
            />
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
          {loadingConvs ? (
            <div className="p-3 space-y-2">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="flex items-center gap-3 px-2 py-3 animate-pulse">
                  <div className="w-12 h-12 rounded-2xl bg-[#e6e8ec] dark:bg-white/10 flex-shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 w-1/3 bg-[#e6e8ec] dark:bg-white/10 rounded-lg" />
                    <div className="h-3 w-2/3 bg-[#e6e8ec] dark:bg-white/10 rounded-lg" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredConvs.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-8">
              <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-[#f6f7f9] to-[#eef0f3] dark:from-white/[0.06] dark:to-white/[0.03] border border-[#e6e8ec] dark:border-white/10 flex items-center justify-center text-2xl mb-3">💬</div>
              <p className="font-bold text-gray-900 dark:text-white mb-1">{search ? 'No results' : 'No messages yet'}</p>
              <p className="text-sm text-[#6b7280] dark:text-gray-400 leading-relaxed">
                {search ? 'No conversations match your search.' : 'Conversations appear here after you apply to a job or contact a worker.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#e6e8ec] dark:divide-white/8">
              {filteredConvs.map((conv) => {
                const isActive = conv.conversationId === conversationId
                return (
                  <button
                    key={conv.conversationId}
                    onClick={() => navigate(`/messages/${conv.conversationId}`)}
                    className={`w-full flex items-center gap-3 px-4 py-3.5 text-left transition-all duration-200 ${
                      isActive
                        ? 'bg-[#c8933a]/[0.08] dark:bg-[#c8933a]/[0.10]'
                        : conv.unreadCount > 0
                          ? 'bg-[#f6f7f9] dark:bg-white/[0.03]'
                          : 'hover:bg-[#f6f7f9] dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <Avatar photo={conv.profilePhoto} name={conv.name} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-0.5">
                        <p className={`text-base truncate ${conv.unreadCount > 0 ? 'font-black text-gray-900 dark:text-white' : 'font-bold text-gray-800 dark:text-gray-200'}`}>
                          {conv.name || 'Unknown'}
                        </p>
                        <span className="text-sm text-[#6b7280] dark:text-gray-400 flex-shrink-0 ml-2">{formatListTime(conv.lastMessageTime)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <p className={`text-sm truncate ${conv.unreadCount > 0 ? 'text-gray-700 dark:text-gray-300 font-semibold' : 'text-[#6b7280] dark:text-gray-400'}`}>
                          {conv.lastMessage || 'No messages yet'}
                        </p>
                        {conv.unreadCount > 0 && (
                          <span className="flex-shrink-0 min-w-[24px] h-6 rounded-full bg-[#c8933a] text-white text-sm font-black flex items-center justify-center px-1.5">
                            {conv.unreadCount > 9 ? '9+' : conv.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </aside>

      {/* ── RIGHT: chat window ── */}
      <section className={`flex-1 flex-col min-w-0 min-h-0 ${conversationId ? 'flex' : 'hidden md:flex'}`}>
        {!conversationId ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center px-8">
            <div className="w-24 h-24 rounded-[2rem] bg-gradient-to-br from-[#f6f7f9] to-[#eef0f3] dark:from-white/[0.06] dark:to-white/[0.03] border border-[#e6e8ec] dark:border-white/10 flex items-center justify-center text-4xl mb-5 shadow-sm">💬</div>
            <p className="font-black text-xl text-gray-900 dark:text-white mb-1">Your messages</p>
            <p className="text-sm text-[#6b7280] max-w-xs">Select a conversation to start chatting.</p>
          </div>
        ) : (
          <>
            {/* chat header */}
            <div className="flex-shrink-0 bg-white/90 dark:bg-[#0b0e14]/90 backdrop-blur-xl border-b border-[#e6e8ec] dark:border-white/8 pl-2 pr-4 md:px-4 py-2 pt-[calc(0.5rem+var(--safe-top))] md:pt-2 flex items-center gap-2 md:gap-3">
              <button
                onClick={() => navigate('/messages')}
                className="md:hidden h-12 px-3 rounded-xl border border-[#e6e8ec] dark:border-white/10 flex flex-shrink-0 items-center gap-1 text-base font-semibold text-gray-700 dark:text-gray-200"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                </svg>
                Back
              </button>
              <button
                onClick={() => otherUserId && navigate(`/worker/${otherUserId}`)}
                className="flex items-center gap-3 min-w-0 min-h-12"
              >
                <Avatar photo={otherPhoto} name={otherName} size="lg" />
                <div className="min-w-0 text-left">
                  <p className="font-bold text-base leading-tight text-gray-900 dark:text-white truncate">{otherName}</p>
                  <p className="text-sm text-[#6b7280] dark:text-gray-400">
                    {peerTyping ? <span className="text-[#c8933a] font-medium">typing…</span> : 'View profile'}
                  </p>
                </div>
              </button>
            </div>

            {/* messages */}
            <div className="relative flex flex-1 min-h-0 flex-col">
            <div
              ref={listRef}
              onScroll={handleListScroll}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-5 space-y-1"
            >
              {loadingMsgs ? (
                <div className="space-y-4">
                  {[false, true, false, true, false].map((me, i) => (
                    <div key={i} className={`flex ${me ? 'justify-end' : 'justify-start'}`}>
                      <div className={`h-10 rounded-2xl animate-pulse ${me ? 'bg-[#c8933a]/20' : 'bg-[#e6e8ec] dark:bg-white/10'}`} style={{ width: `${120 + i * 26}px` }} />
                    </div>
                  ))}
                </div>
              ) : messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center">
                  <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-[#f6f7f9] to-[#eef0f3] dark:from-white/[0.06] dark:to-white/[0.03] border border-[#e6e8ec] dark:border-white/10 flex items-center justify-center text-2xl mb-3">👋</div>
                  <p className="font-bold text-gray-900 dark:text-white mb-1">Say hello</p>
                  <p className="text-sm text-[#6b7280]">Send a message to start the conversation.</p>
                </div>
              ) : (
                grouped.map(([date, msgs]) => (
                  <div key={date}>
                    <div className="flex items-center gap-3 my-4">
                      <div className="flex-1 h-px bg-[#e6e8ec] dark:bg-white/8" />
                      <span className="text-sm font-semibold text-[#6b7280] dark:text-gray-400 px-3 py-1 rounded-full bg-[#f6f7f9] dark:bg-white/[0.04] border border-[#e6e8ec] dark:border-white/8">{date}</span>
                      <div className="flex-1 h-px bg-[#e6e8ec] dark:bg-white/8" />
                    </div>
                    <div className="space-y-1.5">
                      {msgs.map((msg) => {
                        const isMe = senderIdOf(msg) === myId
                        return (
                          <motion.div
                            key={msg._id}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.2 }}
                            className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
                          >
                            <div className="max-w-[80%] min-w-0">
                              <div className={`px-4 py-2.5 rounded-2xl text-base leading-normal whitespace-pre-wrap [overflow-wrap:anywhere] ${
                                isMe
                                  ? 'bg-gradient-to-br from-[#d4963e] to-[#b86e2a] text-white rounded-br-sm shadow-sm'
                                  : 'bg-white dark:bg-white/[0.07] border border-[#e6e8ec] dark:border-white/10 text-gray-800 dark:text-gray-200 rounded-bl-sm shadow-sm'
                              } ${msg.optimistic ? 'opacity-70' : ''}`}>
                                {contentOf(msg)}
                              </div>
                              <p className={`text-sm text-[#6b7280] dark:text-gray-400 mt-1 ${isMe ? 'text-right' : 'text-left'}`}>
                                {formatTime(msg.createdAt)}
                              </p>
                            </div>
                          </motion.div>
                        )
                      })}
                    </div>
                  </div>
                ))
              )}

              <AnimatePresence>
                {peerTyping && (
                  <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex justify-start">
                    <div className="px-4 py-3 bg-white dark:bg-white/[0.07] border border-[#e6e8ec] dark:border-white/10 rounded-2xl rounded-bl-sm">
                      <div className="flex gap-1 items-center">
                        {[0, 1, 2].map((i) => (
                          <div key={i} className="w-1.5 h-1.5 rounded-full bg-[#c8933a] animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

            </div>

            {hasNew && (
              <button
                type="button"
                onClick={() => showNewest('smooth')}
                className="absolute bottom-3 left-1/2 -translate-x-1/2 flex min-h-12 items-center gap-2 whitespace-nowrap rounded-full bg-gradient-to-r from-[#d4963e] to-[#b86e2a] px-5 text-base font-bold text-white shadow-lg shadow-black/20"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 5v14m0 0l-6-6m6 6l6-6" />
                </svg>
                New message
              </button>
            )}
            </div>

            {/* fixed input */}
            <div className="flex-shrink-0 bg-white/95 dark:bg-[#0b0e14]/95 backdrop-blur-xl border-t border-[#e6e8ec] dark:border-white/8 px-3 md:px-4 pt-2 md:pt-3 pb-[calc(0.5rem+var(--safe-bottom))] md:pb-3">
              <div className="flex items-end gap-2 md:gap-3">
                <textarea
                  ref={boxRef}
                  rows={1}
                  value={input}
                  onChange={handleInputChange}
                  onKeyDown={handleKeyDown}
                  placeholder="Type a message…"
                  className="flex-1 min-w-0 rounded-2xl bg-[#f6f7f9] dark:bg-white/[0.06] border border-[#e6e8ec] dark:border-white/10 px-4 py-3 text-base text-gray-800 dark:text-gray-200 placeholder:text-[#94a3b8] outline-none focus:border-[#c8933a]/50 resize-none"
                  style={{ lineHeight: `${LINE_PX}px` }}
                />
                <motion.button
                  whileTap={{ scale: 0.93 }}
                  onMouseDown={(e) => e.preventDefault()} // keeps the keyboard open
                  onClick={handleSend}
                  disabled={!input.trim() || sending}
                  className="h-[50px] px-4 gap-2 rounded-2xl bg-gradient-to-br from-[#d4963e] to-[#b86e2a] flex items-center justify-center text-base font-bold text-white shadow-lg shadow-[#c8833a]/25 disabled:opacity-40 flex-shrink-0"
                >
                  {sending ? (
                    <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-30" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
                      <path className="opacity-80" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                    </svg>
                  )}
                  Send
                </motion.button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  )
}

export default Messenger
