// Purpose: Everything the screens read from the server and keep up to date. One hook for each
// kind. context/LiveUpdates.jsx knows which change belongs to which key.
//
// The last part of every key is the person, so two people on one phone never share an answer.
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import {
  applicationService, homeService, jobService, messageService, notificationService, paymentService,
  userService, workerService,
} from '../services'

const useMe = () => useAuth().user?._id

export const keys = {
  home: (side, me) => ['home', side, me],
  job: (id, me) => ['job', id, me],
  chat: (conversationId, me) => ['chat', conversationId, me],
  news: (me) => ['news', me],
}

/* ── home, my jobs, my work ────────────────────────────── */

export const useHome = (side) => {
  const me = useMe()
  return useQuery({ queryKey: keys.home(side, me), queryFn: () => homeService.getHome(side), enabled: Boolean(me) })
}

export const useMyJobs = () =>
  useQuery({ queryKey: ['myJobs', useMe()], queryFn: async () => (await jobService.getMyJobs()).data })

async function loadMyWork() {
  const [applications, money] = await Promise.all([
    applicationService.getMyApplications(),
    paymentService.getMyPayments('worker'),
  ])
  return {
    applications: applications.data,
    payments: Object.fromEntries(money.data.map((payment) => [payment.applicationId, payment])),
    total: money.confirmedTotal,
  }
}

export const useMyWork = () => useQuery({ queryKey: ['myWork', useMe()], queryFn: loadMyWork })

/* ── one job, one worker ───────────────────────────────── */

/** Everything one person may know about the job, in as few requests as possible. */
async function loadJob(id, me) {
  const { data: job } = await jobService.getJobById(id)
  if (!me) return { job }
  if (job.hirerId._id === me) {
    const [{ data: applications }, payments] = await Promise.all([
      applicationService.getJobApplications(id),
      job.status === 'completed' ? paymentService.getJobPayments(id) : { data: [] },
    ])
    return { job, isMine: true, applications, payments: Object.fromEntries(payments.data.map((p) => [p.applicationId, p])) }
  }
  const { data } = await applicationService.checkInteraction({ jobId: id })
  const application = data?.application || null
  const needsPayment = application?.status === 'accepted' && job.status === 'completed'
  const payment = needsPayment ? (await paymentService.getApplicationPayment(application._id)).data : null
  return { job, application, payment }
}

export const useJob = (id) => {
  const me = useMe()
  return useQuery({ queryKey: keys.job(id, me), queryFn: () => loadJob(id, me) })
}

/** null: this person has no work details. The address may also hold something that is no ID at all. */
async function loadWorker(id) {
  try {
    return (await workerService.getWorkerById(id)).data
  } catch (error) {
    if (error.response?.status === 404) return null
    throw error
  }
}

export const useWorker = (id) => useQuery({ queryKey: ['worker', id, useMe()], queryFn: () => loadWorker(id) })

/* ── messages ──────────────────────────────────────────── */

export const useChats = () =>
  useQuery({ queryKey: ['chats', useMe()], queryFn: async () => (await messageService.getConversations()).data })

export const useChat = (conversationId) => {
  const me = useMe()
  return useQuery({
    queryKey: keys.chat(conversationId, me),
    queryFn: async () => (await messageService.getMessages(conversationId)).data.messages,
    enabled: Boolean(conversationId && me),
  })
}

export const usePerson = (id) =>
  useQuery({ queryKey: ['person', id, useMe()], queryFn: async () => (await userService.getUserById(id)).data, enabled: Boolean(id) })

/** How many messages wait for me, for the number on "Messages". */
export const useUnread = () => {
  const me = useMe()
  const { data } = useQuery({
    queryKey: ['unread', me],
    queryFn: async () => (await messageService.getUnreadCount()).data.unreadCount,
    enabled: Boolean(me),
  })
  return data || 0
}

/* ── news ──────────────────────────────────────────────── */

export const useNews = () => {
  const me = useMe()
  return useInfiniteQuery({
    queryKey: keys.news(me),
    queryFn: ({ pageParam }) => notificationService.getNews(pageParam),
    initialPageParam: undefined,
    getNextPageParam: (page) => page.next ?? undefined,
    enabled: Boolean(me),
  })
}
