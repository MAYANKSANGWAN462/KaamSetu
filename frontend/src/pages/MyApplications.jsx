import React, { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { jobService, paymentService, applicationService } from '../services'
import { useAuth } from '../context/AuthContext'
import { useSocket } from '../context/SocketContext'
import toast from 'react-hot-toast'
import Page from '../components/common/Page'
import {
  ApplicationIcon, CloseIcon, DoneIcon, LoadingIcon, LocationIcon, MessageIcon, MoneyIcon,
  NextIcon, TimeIcon, JobIcon,
} from '../components/common/icons'

const stagger = (i) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: i * 0.06, duration: 0.45, ease: [0.16, 1, 0.3, 1] }
})

const StatusBadge = ({ status }) => {
  const map = {
    accepted:  { label: 'Accepted',  cls: 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-200/70 dark:border-emerald-500/20' },
    rejected:  { label: 'Rejected',  cls: 'bg-red-100 dark:bg-red-500/15 text-red-700 dark:text-red-400 border-red-200/70 dark:border-red-500/20' },
    pending:   { label: 'Pending',   cls: 'bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-200/70 dark:border-amber-500/20' },
    withdrawn: { label: 'Withdrawn', cls: 'bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-400 border-gray-200/70 dark:border-white/10' },
    abandoned: { label: 'Abandoned', cls: 'bg-orange-100 dark:bg-orange-500/15 text-orange-700 dark:text-orange-400 border-orange-200/70 dark:border-orange-500/20' },
  }
  const { label, cls } = map[status] || map.pending
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${cls}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current" />{label}
    </span>
  )
}

const JobStatusBadge = ({ status }) => {
  const map = {
    open:        { label: 'Open',        cls: 'text-emerald-600 dark:text-emerald-400' },
    filled:      { label: 'Filled',      cls: 'text-blue-600 dark:text-blue-400' },
    in_progress: { label: 'In Progress', cls: 'text-violet-600 dark:text-violet-400' },
    completed:   { label: 'Completed',   cls: 'text-[#c8933a]' },
    cancelled:   { label: 'Cancelled',   cls: 'text-red-500' },
  }
  const { label, cls } = map[status] || {}
  if (!label) return null
  return <span className={`text-xs font-bold ${cls}`}>{label}</span>
}

const SkeletonRow = () => (
  <div className="flex items-center gap-4 bg-white dark:bg-white/[0.04] rounded-2xl border border-[#e6e8ec] dark:border-white/8 p-5 animate-pulse">
    <div className="w-10 h-10 rounded-2xl bg-[#e6e8ec] dark:bg-white/10 flex-shrink-0" />
    <div className="flex-1 space-y-2">
      <div className="h-4 w-1/2 bg-[#e6e8ec] dark:bg-white/10 rounded-lg" />
      <div className="h-3 w-1/3 bg-[#e6e8ec] dark:bg-white/10 rounded-lg" />
    </div>
    <div className="h-7 w-20 bg-[#e6e8ec] dark:bg-white/10 rounded-xl" />
  </div>
)

// Per-application payment section — fetches and displays payment, allows worker to confirm
const PaymentSection = ({ app, refreshKey }) => {
  const [payment, setPayment] = useState(undefined) // undefined = not fetched yet
  const [loading, setLoading] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const jobStatus = app.jobId?.status

  // Only try to fetch payment when job is completed and application is accepted
  const shouldFetch = app.status === 'accepted' && jobStatus === 'completed'

  useEffect(() => {
    if (!shouldFetch) return
    let cancelled = false
    const fetch = async () => {
      setLoading(true)
      try {
        const res = await paymentService.getApplicationPayment(app._id)
        if (!cancelled) setPayment(res.data)
      } catch {
        if (!cancelled) setPayment(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    fetch()
    return () => { cancelled = true }
  // refreshKey causes a re-fetch when hirer logs payment (via socket event)
  }, [app._id, shouldFetch, refreshKey])

  const handleConfirm = async () => {
    if (!payment) return
    setConfirming(true)
    try {
      const res = await paymentService.confirmPayment(payment._id)
      setPayment(res.data)
      toast.success('Payment confirmed! Thank you.')
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to confirm payment')
    } finally {
      setConfirming(false)
    }
  }

  if (!shouldFetch) return null
  if (loading) return (
    <div className="mt-2 h-8 bg-[#e6e8ec] dark:bg-white/10 rounded-xl animate-pulse" />
  )

  if (!payment) return (
    <div className="mt-2 flex items-center gap-2 px-3 py-2 bg-amber-50 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/20 rounded-xl text-xs text-amber-700 dark:text-amber-400">
      <TimeIcon className="w-3.5 h-3.5 flex-shrink-0" />
      Job completed — waiting for hirer to log payment
    </div>
  )

  // Online payment — already settled, no worker confirmation needed
  if (payment.status === 'paid_online') return (
    <div className="mt-2 flex items-center gap-2 px-3 py-2 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-500/20 rounded-xl text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
      <DoneIcon className="w-3.5 h-3.5 flex-shrink-0" />
      <span>
        Online payment of <span className="font-black">₹{payment.amount}</span> received
        {payment.onlineMethod && <span className="font-normal opacity-70 ml-1 capitalize">· via {payment.onlineMethod}</span>}
        {payment.note && <span className="font-normal opacity-70 ml-1">· {payment.note}</span>}
      </span>
    </div>
  )

  // Online payment pending (order created, checkout not completed yet)
  if (payment.status === 'pending_online') return (
    <div className="mt-2 flex items-center gap-2 px-3 py-2 bg-blue-50 dark:bg-blue-500/10 border border-blue-200/70 dark:border-blue-500/20 rounded-xl text-xs text-blue-700 dark:text-blue-400">
      <LoadingIcon className="animate-spin w-3.5 h-3.5 flex-shrink-0" />
      Online payment of ₹{payment.amount} in progress — waiting for hirer to complete checkout
    </div>
  )

  // Cash payment confirmed by worker
  if (payment.status === 'confirmed_by_worker') return (
    <div className="mt-2 flex items-center gap-2 px-3 py-2 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-500/20 rounded-xl text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
      <DoneIcon className="w-3.5 h-3.5 flex-shrink-0" />
      Cash payment confirmed — ₹{payment.amount} received
      {payment.note && <span className="text-emerald-600/70 dark:text-emerald-400/70 font-normal ml-1">· {payment.note}</span>}
    </div>
  )

  // Cash: logged by hirer, worker hasn't confirmed yet
  return (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 bg-[#c8933a]/5 border border-[#c8933a]/20 rounded-xl">
      <div className="flex items-center gap-2 text-xs text-gray-700 dark:text-gray-300">
        <MoneyIcon className="w-3.5 h-3.5 text-[#c8933a] flex-shrink-0" />
        <span>
          Hirer logged <span className="font-bold text-[#c8933a]">₹{payment.amount}</span> cash payment
          {payment.note && <span className="text-[#6b7280] ml-1">· {payment.note}</span>}
        </span>
      </div>
      <button onClick={handleConfirm} disabled={confirming}
        className="flex w-full sm:w-auto min-h-12 items-center justify-center gap-1.5 px-4 rounded-xl bg-gradient-to-br from-[#d4963e] to-[#b86e2a] text-white text-sm font-bold disabled:opacity-50 transition-opacity whitespace-nowrap">
        {confirming ? (
          <LoadingIcon className="animate-spin w-3.5 h-3.5" />
        ) : (
          <DoneIcon className="w-3.5 h-3.5" />
        )}
        Confirm Receipt
      </button>
    </div>
  )
}

const MyApplications = () => {
  const navigate = useNavigate()
  const { user } = useAuth()
  const socket = useSocket()
  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [withdrawingId, setWithdrawingId] = useState(null)
  // Track per-application payment refresh triggers (keyed by applicationId)
  const [paymentRefreshKeys, setPaymentRefreshKeys] = useState({})

  useEffect(() => {
    const fetch = async () => {
      try {
        const res = await jobService.getMyApplications()
        setApplications(res?.data || [])
      } catch { setError('Failed to load applications.') }
      finally { setLoading(false) }
    }
    fetch()
  }, [])

  // Live payment notification — bump the refresh key for the affected app
  useEffect(() => {
    if (!socket) return
    const handlePaymentLogged = ({ applicationId }) => {
      if (!applicationId) return
      toast.success('Hirer logged a payment for one of your jobs!')
      setPaymentRefreshKeys(prev => ({ ...prev, [applicationId]: Date.now() }))
    }
    socket.on('paymentLogged', handlePaymentLogged)
    return () => socket.off('paymentLogged', handlePaymentLogged)
  }, [socket])

  const handleWithdraw = async (appId) => {
    const confirmed = window.confirm(
      'Are you sure you want to withdraw this application? The hirer will be notified.'
    )
    if (!confirmed) return
    setWithdrawingId(appId)
    try {
      await applicationService.withdrawApplication(appId)
      setApplications(prev =>
        prev.map(a => a._id === appId ? { ...a, status: 'withdrawn' } : a)
      )
      toast.success('Application withdrawn.')
    } catch (err) {
      toast.error(err?.response?.data?.message || err || 'Failed to withdraw application')
    } finally {
      setWithdrawingId(null)
    }
  }

  return (
    <Page width="3xl">
      <motion.div {...stagger(0)} className="mb-7">
        <h1 className="text-3xl font-black text-gray-900 dark:text-white">My Applications</h1>
        <p className="text-sm text-[#6b7280] mt-1">Track all the jobs you've applied to.</p>
      </motion.div>

      <AnimatePresence>
        {error && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="flex items-center gap-3 bg-red-50 dark:bg-red-500/10 border border-red-200/70 dark:border-red-500/20 text-red-600 dark:text-red-400 px-4 py-3 rounded-2xl text-xs font-semibold mb-5">
            {error}
          </motion.div>
        )}
      </AnimatePresence>

      {loading ? (
        <div className="space-y-3">{[...Array(4)].map((_, i) => <SkeletonRow key={i} />)}</div>
      ) : applications.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="text-center py-20 bg-white dark:bg-white/[0.04] rounded-3xl border border-[#e6e8ec] dark:border-white/8 border-dashed">
          <ApplicationIcon className="w-10 h-10 mx-auto mb-3 text-[#c8933a]" />
          <p className="font-black text-gray-700 dark:text-gray-300 text-lg mb-1">No applications yet</p>
          <p className="text-sm text-[#6b7280] mb-6">Browse job posts from hirers and apply to get started.</p>
          <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
            onClick={() => navigate('/search')}
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl bg-gradient-to-br from-[#d4963e] to-[#b86e2a] text-white font-bold text-sm shadow-lg shadow-[#c8833a]/25">
            Browse Jobs
          </motion.button>
        </motion.div>
      ) : (
        <div className="space-y-3">
          {applications.map((app, i) => {
            const job = app.jobId || {}
            const hirerId = typeof app.hirerId === 'string' ? app.hirerId : app.hirerId?._id
              || (typeof job.createdBy === 'string' ? job.createdBy : job.createdBy?._id)
            const convId = hirerId && user?._id ? [user._id, hirerId].sort().join('_') : null

            return (
              <motion.div key={app._id} {...stagger(i)}
                className="bg-white dark:bg-white/[0.04] rounded-2xl border border-[#e6e8ec] dark:border-white/8 px-5 py-4 shadow-sm hover:shadow-md transition-shadow duration-300"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-[#c8933a]/10 border border-[#c8933a]/20 flex items-center justify-center text-[#c8933a] flex-shrink-0">
                      <JobIcon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-gray-900 dark:text-white truncate">
                        {job.title || 'Job Application'}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-0.5">
                        <p className="text-xs text-[#6b7280] flex items-center gap-1">
                          <LocationIcon className="w-3.5 h-3.5" />
                          {job.location?.city || job.location?.address || 'Location not specified'}
                        </p>
                        {job.status && (
                          <>
                            <span className="text-[#e6e8ec] dark:text-white/20">·</span>
                            <JobStatusBadge status={job.status} />
                          </>
                        )}
                        <span className="text-[#e6e8ec] dark:text-white/20">·</span>
                        <span className="text-xs text-[#6b7280]">
                          {new Date(app.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                        </span>
                      </div>
                      {job.wage?.amount > 0 && (
                        <p className="text-xs font-bold text-[#c8933a] mt-0.5">₹{job.wage.amount} / {job.wage.unit || 'day'}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex w-full flex-wrap items-center gap-2 md:w-auto md:flex-shrink-0">
                    <div className="w-full md:w-auto"><StatusBadge status={app.status} /></div>
                    {(app.status === 'accepted' || app.status === 'pending') && convId && (
                      <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                        onClick={() => navigate(`/messages/${convId}`)}
                        className="flex flex-1 md:flex-none min-h-12 items-center justify-center gap-1.5 px-3 rounded-xl border border-[#c8933a]/50 text-[#c8933a] text-sm whitespace-nowrap font-bold hover:bg-[#c8933a]/5 transition-all duration-200">
                        <MessageIcon className="w-3.5 h-3.5" />
                        Message
                      </motion.button>
                    )}
                    {(app.status === 'pending' || app.status === 'accepted') && (
                      <motion.button
                        whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                        onClick={() => handleWithdraw(app._id)}
                        disabled={withdrawingId === app._id}
                        className="flex flex-1 md:flex-none min-h-12 items-center justify-center gap-1 px-3 rounded-xl border border-red-200/70 dark:border-red-500/20 text-red-600 dark:text-red-400 text-sm whitespace-nowrap font-bold hover:bg-red-50 dark:hover:bg-red-500/10 transition-all duration-200 disabled:opacity-50">
                        {withdrawingId === app._id ? (
                          <LoadingIcon className="animate-spin w-3.5 h-3.5" />
                        ) : (
                          <CloseIcon className="w-3.5 h-3.5" />
                        )}
                        {app.status === 'accepted' ? 'Leave Job' : 'Withdraw'}
                      </motion.button>
                    )}
                    {job._id && (
                      <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                        onClick={() => navigate(`/jobs/${job._id}`)}
                        className="flex flex-1 md:flex-none min-h-12 items-center justify-center gap-1.5 rounded-xl border border-[#e6e8ec] dark:border-white/10 px-3 text-sm font-bold whitespace-nowrap text-[#6b7280] dark:text-gray-300 hover:text-[#c8933a] transition-colors duration-200">
                        View
                        <NextIcon className="w-3.5 h-3.5" />
                      </motion.button>
                    )}
                  </div>
                </div>

                {/* Payment section — only renders when job is completed + app is accepted */}
                <PaymentSection app={app} refreshKey={paymentRefreshKeys[app._id]} />
              </motion.div>
            )
          })}
        </div>
      )}
    </Page>
  )
}

export default MyApplications
