// Purpose: Messages on their way, and texts that are not finished. Both are kept on the phone,
// so nothing that someone typed is lost when the internet breaks or the page closes.
//
// A message leaves this list only when the server has it. Without an answer it is sent again
// with the same ID, and the server writes it once (backend/db/migrations/012_message_once.js).
import toast from 'react-hot-toast'
import { errorText } from '../utils/errors'
import { newId } from '../utils/newId'
import messageService from './messageService'
import queryClient from './queryClient'

const RETRY_MS = 15000
// "I come at 8" must not arrive tomorrow. After this long the person decides.
const SEND_ALONE_MS = 60 * 60 * 1000

const EMPTY = { messages: [], drafts: {} }
const storageKey = (userId) => `kaamsetu-outbox-${userId}`

let me = null
let state = EMPTY
let sending = null
let sendAgain = false
let timer
const listeners = new Set()

const read = () => {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(storageKey(me)) || '{}') }
  } catch {
    return state // not readable on this phone: what is in memory counts
  }
}

const show = (next) => {
  state = next
  listeners.forEach((listener) => listener())
}

/** Starts from the saved copy, because another tab may have changed it. */
const change = (edit) => {
  if (!me) return
  const next = edit(read())
  try {
    localStorage.setItem(storageKey(me), JSON.stringify(next))
  } catch {
    // No room. It stays until the page is closed.
  }
  show(next)
}

const changeMessage = (clientId, fields) =>
  change((all) => ({ ...all, messages: all.messages.map((m) => (m.clientId === clientId ? { ...m, ...fields } : m)) }))

const remove = (clientId) => change((all) => ({ ...all, messages: all.messages.filter((m) => m.clientId !== clientId) }))

const setDraft = (conversationId, text) =>
  change(({ messages, drafts: { [conversationId]: _old, ...drafts } }) => ({
    messages,
    drafts: text ? { ...drafts, [conversationId]: text } : drafts,
  }))

const isTooOld = (message) => Date.now() - new Date(message.createdAt) > SEND_ALONE_MS

/** Sends one message. True when the next one can be tried. */
async function sendOne({ clientId, conversationId, receiverId, content }) {
  const owner = me
  changeMessage(clientId, { status: 'sending' })
  try {
    const { data: saved } = await messageService.sendMessage(receiverId, content, clientId)
    if (me !== owner) return false
    // First into the chat, then out of this list, so it never disappears in between
    queryClient.setQueryData(['chat', conversationId, owner], (list) =>
      (list && !list.some((m) => m._id === saved._id) ? [...list, saved] : list))
    queryClient.invalidateQueries({ queryKey: ['chats'] })
    remove(clientId)
    return true
  } catch (error) {
    if (me !== owner) return false
    const status = error.response?.status
    // No: take it back. The text returns to the box, before anything typed since.
    if (status >= 400 && status < 500 && ![401, 408, 429].includes(status)) {
      const draft = state.drafts[conversationId]
      remove(clientId)
      setDraft(conversationId, draft ? `${content}\n${draft}` : content)
      toast.error(errorText(error, 'messages.notSent'))
      return true
    }
    changeMessage(clientId, { status: 'waiting' })
    return Boolean(status) && status !== 429
  }
}

async function sendAll() {
  const tried = new Set()
  for (;;) {
    const next = state.messages.find((m) => !tried.has(m.clientId) && m.status !== 'ask')
    if (!next) return
    tried.add(next.clientId)
    if (isTooOld(next)) changeMessage(next.clientId, { status: 'ask' })
    else if (!(await sendOne(next))) return
  }
}

const flush = async () => {
  if (!me) return
  if (sending) {
    sendAgain = true
    return
  }
  clearTimeout(timer)
  sending = sendAll()
  await sending.catch((error) => console.error('[outbox]', error))
  sending = null
  if (sendAgain) {
    sendAgain = false
    flush()
  } else if (state.messages.some((m) => m.status !== 'ask')) {
    timer = setTimeout(flush, RETRY_MS)
  }
}

const onOtherTab = (event) => {
  if (me && event.key === storageKey(me)) show(read())
}

const outbox = {
  open(userId) {
    me = userId
    show(read())
    window.addEventListener('storage', onOtherTab)
    flush()
  },
  close() {
    me = null
    clearTimeout(timer)
    window.removeEventListener('storage', onOtherTab)
    show(EMPTY)
  },
  flush,
  send({ conversationId, receiverId, content }) {
    const message = {
      clientId: newId(), conversationId, receiverId, content, createdAt: new Date().toISOString(), status: 'sending',
    }
    change((all) => ({ ...all, messages: [...all.messages, message] }))
    flush()
  },
  /** An old message, after the person said yes. */
  sendNow(clientId) {
    changeMessage(clientId, { status: 'sending', createdAt: new Date().toISOString() })
    flush()
  },
  remove,
  setDraft,
  subscribe(listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  get: () => state,
}

export default outbox
