// ManageJobs.jsx — admin view: list, filter, and moderate (reopen/cancel) job posts.
import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'
import adminService from '../../services/adminService'
import Page from '../../components/common/Page'
import AskBox from '../../components/common/AskBox'
import { JobIcon, SearchIcon } from '../../components/common/icons'

const stagger = (i) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: i * 0.07, duration: 0.45, ease: [0.16, 1, 0.3, 1] }
})

const STATUS_WORDS = { all: 'All', open: 'Open', filled: 'Workers found', in_progress: 'Work going on', completed: 'Work finished', cancelled: 'Closed' }

const ManageJobs = () => {
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [askId, setAskId] = useState(null) // the job that is about to be closed
  const [error, setError] = useState('')

  const fetchJobs = useCallback(async () => {
    setLoading(true)
    try {
      setError('')
      const params = {}
      if (filter !== 'all') params.status = filter
      if (search.trim()) params.q = search.trim()
      const res = await adminService.getJobs(params)
      setJobs(res?.data || [])
    } catch (err) {
      setError(typeof err === 'string' ? err : 'Failed to load jobs.')
    } finally {
      setLoading(false)
    }
  }, [filter, search])

  useEffect(() => {
    const t = setTimeout(fetchJobs, 300)
    return () => clearTimeout(t)
  }, [fetchJobs])

  const handleModerate = async (job, status) => {
    setBusyId(job._id)
    try {
      await adminService.moderateJob(job._id, status)
      toast.success(`Job: ${STATUS_WORDS[status]}`)
      setAskId(null)
      setJobs((prev) => prev.map((j) => (j._id === job._id ? { ...j, status } : j)))
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to moderate job')
    } finally {
      setBusyId(null)
    }
  }

  const statusColor = (s) => ({
    open:        'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-400',
    filled:      'bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-400',
    in_progress: 'bg-violet-100 dark:bg-violet-500/15 text-violet-700 dark:text-violet-400',
    completed:   'bg-[#c8933a]/15 text-brand',
    cancelled:   'bg-red-100 dark:bg-red-500/15 text-red-700 dark:text-red-400',
  }[s] || 'bg-amber-100 dark:bg-amber-500/15 text-amber-900 dark:text-amber-400')

  return (
    <Page width="5xl">
      <motion.div {...stagger(0)} className="mb-7">
        <h1 className="text-3xl font-black text-gray-900 dark:text-white">Manage Jobs</h1>
      </motion.div>

      <motion.div {...stagger(1)} className="flex flex-col sm:flex-row flex-wrap gap-3 mb-5">
        <div className="relative flex-1 min-w-0 sm:min-w-48">
          <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none">
            <SearchIcon className="w-4 h-4 text-gray-600 dark:text-gray-400" />
          </div>
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search jobs…"
            className="w-full rounded-2xl bg-white dark:bg-white/[0.04] border border-[#e6e8ec] dark:border-white/10 pl-11 pr-4 py-3 text-base text-gray-800 dark:text-gray-200 placeholder:text-gray-500 outline-none focus:border-[#c8933a]/60 transition-all duration-300" />
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {Object.keys(STATUS_WORDS).map((s) => (
            <button key={s} onClick={() => setFilter(s)}
              className={`min-h-12 px-4 rounded-xl text-sm font-bold transition-all duration-200 ${
                filter === s
                  ? 'bg-gradient-to-br from-[#a8601f] to-[#8a4b16] text-white shadow-sm'
                  : 'bg-white dark:bg-white/[0.04] border border-[#e6e8ec] dark:border-white/10 text-gray-600 dark:text-gray-400 hover:border-[#c8933a]/50 hover:text-[#95541a]'
              }`}>{STATUS_WORDS[s]}</button>
          ))}
        </div>
      </motion.div>

      <AnimatePresence>
        {error && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="flex items-center gap-3 bg-red-50 dark:bg-red-500/10 border border-red-200/70 dark:border-red-500/20 text-red-700 dark:text-red-400 px-4 py-3 rounded-2xl text-sm font-semibold mb-5">
            {error} <button onClick={fetchJobs} className="ml-auto min-h-12 px-3 underline">Try again</button>
          </motion.div>
        )}
      </AnimatePresence>

      {loading ? (
        <div className="space-y-3">{[...Array(4)].map((_, i) => (
          <div key={i} className="bg-white dark:bg-white/[0.04] rounded-2xl border border-[#e6e8ec] dark:border-white/8 p-5 animate-pulse">
            <div className="space-y-2">
              <div className="h-5 w-1/2 bg-[#e6e8ec] dark:bg-white/10 rounded-lg" />
              <div className="h-3 w-3/4 bg-[#e6e8ec] dark:bg-white/10 rounded-lg" />
            </div>
          </div>
        ))}</div>
      ) : jobs.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="text-center py-16 bg-white dark:bg-white/[0.04] rounded-3xl border border-[#e6e8ec] dark:border-white/8">
          <JobIcon className="w-10 h-10 mx-auto mb-3 text-brand" />
          <p className="font-bold text-gray-600 dark:text-gray-400">No jobs found</p>
        </motion.div>
      ) : (
        <div className="space-y-3">
          {jobs.map((job, i) => (
            <motion.div key={job._id}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i * 0.04, 0.3), duration: 0.4 }}
              className="bg-white dark:bg-white/[0.04] rounded-2xl border border-[#e6e8ec] dark:border-white/8 px-5 py-4 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex-1 min-w-0 basis-60">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`px-2 py-0.5 rounded-full text-sm font-bold ${statusColor(job.status)}`}>
                      {STATUS_WORDS[job.status] || job.status}
                    </span>
                    {job.category && (
                      <span className="text-xs text-gray-600 dark:text-gray-400 font-semibold">{job.category}</span>
                    )}
                  </div>
                  <h3 className="font-bold text-sm text-gray-900 dark:text-white">{job.title}</h3>
                  {job.description && (
                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5 line-clamp-1">{job.description}</p>
                  )}
                  <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 flex flex-wrap items-center gap-2">
                    {job.hirerId?.name && <span>by {job.hirerId.name}</span>}
                    {job.wage?.amount != null && <><span aria-hidden="true">·</span><span>₹{job.wage.amount} {job.wage.unit}</span></>}
                    {job.location?.address && <><span aria-hidden="true">·</span><span>{job.location.address}</span></>}
                    {job.createdAt && <><span aria-hidden="true">·</span><span>{new Date(job.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span></>}
                  </p>
                </div>
                <div className="flex w-full items-center gap-2 sm:w-auto">
                  {job.status !== 'completed' && job.status !== 'cancelled' && (
                    <button
                      onClick={() => setAskId(job._id)}
                      disabled={busyId === job._id}
                      className="flex-1 sm:flex-none min-h-12 px-4 rounded-xl border border-red-200/70 dark:border-red-500/20 text-red-700 dark:text-red-400 text-sm whitespace-nowrap font-bold hover:bg-red-50 dark:hover:bg-red-500/10 transition-all disabled:opacity-50"
                    >
                      Close
                    </button>
                  )}
                  {(job.status === 'cancelled' || job.status === 'completed') && (
                    <button
                      onClick={() => handleModerate(job, 'open')}
                      disabled={busyId === job._id}
                      className="flex-1 sm:flex-none min-h-12 px-4 rounded-xl border border-emerald-200/70 dark:border-emerald-500/20 text-emerald-800 dark:text-emerald-400 text-sm whitespace-nowrap font-bold hover:bg-emerald-50 dark:hover:bg-emerald-500/10 transition-all disabled:opacity-50"
                    >
                      Open again
                    </button>
                  )}
                  {job.status === 'in_progress' && (
                    <button
                      onClick={() => handleModerate(job, 'completed')}
                      disabled={busyId === job._id}
                      className="flex-1 sm:flex-none min-h-12 px-4 rounded-xl border border-[#c8933a]/40 text-brand text-sm whitespace-nowrap font-bold hover:bg-[#c8933a]/5 transition-all disabled:opacity-50"
                    >
                      Work finished
                    </button>
                  )}
                </div>
                {askId === job._id && (
                  <AskBox
                    question={`Close "${job.title}"?`}
                    note="You can open it again later."
                    yes="Yes, close it"
                    busy={busyId === job._id}
                    onNo={() => setAskId(null)}
                    onYes={() => handleModerate(job, 'cancelled')}
                  />
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </Page>
  )
}

export default ManageJobs
