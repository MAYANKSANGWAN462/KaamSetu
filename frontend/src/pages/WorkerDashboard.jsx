import React, { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { jobService } from '../services'
import { motion, AnimatePresence } from 'framer-motion'
import JobCard from '../components/hirer/JobCard'
import WorkerAvailabilityForm from '../components/worker/WorkerAvailabilityForm'
import useGeolocation from '../hooks/useGeolocation'
import axios from 'axios'
import Page, { PageWidth } from '../components/common/Page'
import {
  AddIcon, ApplicationIcon, CloseIcon, DoneIcon, LocationIcon, MessageIcon, MoneyIcon, NextIcon,
  StarIcon, WaitingIcon, WarningIcon, JobIcon,
} from '../components/common/icons'
import SceneBackground from '../components/common/SceneBackground'

const stagger = (i) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: i * 0.07, duration: 0.5, ease: [0.16, 1, 0.3, 1] }
})

const StatusBadge = ({ status }) => {
  const map = {
    accepted: { label: 'Accepted', cls: 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' },
    rejected: { label: 'Rejected', cls: 'bg-red-100 dark:bg-red-500/15 text-red-700 dark:text-red-400' },
    pending:  { label: 'Pending',  cls: 'bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400' },
    completed:{ label: 'Completed',cls: 'bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-400' },
  }
  const { label, cls } = map[status] || map.pending
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${cls}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {label}
    </span>
  )
}

const SkeletonCard = () => (
  <div className="bg-white dark:bg-white/[0.04] rounded-2xl border border-[#e6e8ec] dark:border-white/8 p-5 animate-pulse">
    <div className="space-y-3">
      <div className="h-5 w-2/3 bg-[#e6e8ec] dark:bg-white/10 rounded-lg" />
      <div className="h-3 w-1/3 bg-[#e6e8ec] dark:bg-white/10 rounded-lg" />
      <div className="flex gap-2 pt-2">
        <div className="h-7 w-20 bg-[#e6e8ec] dark:bg-white/10 rounded-xl" />
        <div className="h-7 w-16 bg-[#e6e8ec] dark:bg-white/10 rounded-xl" />
      </div>
    </div>
  </div>
)

const RatingStars = ({ rating = 0 }) => (
  <div className="flex gap-0.5">
    {[1,2,3,4,5].map(i => (
      <StarIcon className={`w-4 h-4 ${i <= Math.round(rating) ? 'text-[#c8933a]' : 'text-[#e6e8ec] dark:text-white/10'}`} key={i} />
    ))}
    <span className="text-xs text-[#6b7280] ml-1">{rating.toFixed(1)}</span>
  </div>
)

const WorkerDashboard = () => {
  const { user } = useAuth()
  const navigate = useNavigate()
  const geo = useGeolocation()
  const [applications, setApplications] = useState([])
  const [nearbyJobs, setNearbyJobs] = useState([])
  const [workerProfile, setWorkerProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadingJobs, setLoadingJobs] = useState(true)
  const [error, setError] = useState('')
  const [showPostForm, setShowPostForm] = useState(false)

  const stats = {
    total:    applications.length,
    accepted: applications.filter(a => a.status === 'accepted').length,
    pending:  applications.filter(a => a.status === 'pending').length,
    earnings: applications
      .filter(a => a.status === 'completed')
      .reduce((sum, a) => sum + (a.jobId?.wage?.amount || 0), 0),
  }

  useEffect(() => { fetchDashboardData() }, [])
  useEffect(() => {
    if (geo.latitude && geo.longitude) fetchNearbyJobs()
  }, [geo.latitude, geo.longitude])

  const fetchDashboardData = async () => {
    try {
      const [appsRes, profileRes] = await Promise.allSettled([
        jobService.getMyApplications(),
        axios.get(`${import.meta.env.VITE_API_URL}/api/workers/${user?._id}`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
        }).catch(() => null)
      ])
      if (appsRes.status === 'fulfilled') {
        setApplications(appsRes.value?.data || [])
      }
      if (profileRes.status === 'fulfilled' && profileRes.value) {
        setWorkerProfile(profileRes.value?.data?.data || profileRes.value?.data || null)
      }
    } catch { setError('Failed to load dashboard data') }
    finally { setLoading(false) }
  }

  const fetchNearbyJobs = async () => {
    try {
      const res = await jobService.getJobs({ lat: geo.latitude, lng: geo.longitude, limit: 6 })
      setNearbyJobs(res?.jobs || res?.data?.jobs || [])
    } catch { /* silent */ }
    finally { setLoadingJobs(false) }
  }

  const handlePostSuccess = () => {
    setShowPostForm(false)
    fetchDashboardData()
  }

  const hasProfile = !!workerProfile

  return (
    <Page flush>

      {/* ── GREETING ── */}
      <div className="relative overflow-hidden">
        <SceneBackground place="banner" />

        <PageWidth className="relative py-8 md:py-12">
          <motion.div {...stagger(0)}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="text-3xl font-black scene-title">
                  Hello, {user?.name?.split(' ')[0]}
                </h1>
                <p className="text-base scene-text mt-1 max-w-[13.5rem] md:max-w-sm">Find jobs near you and let hirers find you.</p>
              </div>
              {/* POST AVAILABILITY BUTTON */}
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => setShowPostForm(v => !v)}
                className="flex items-center gap-2 px-5 py-2.5 rounded-2xl scene-button text-white font-bold text-base shadow-lg shadow-black/25 transition-all duration-300"
              >
                {showPostForm ? <CloseIcon className="w-4 h-4" /> : <AddIcon className="w-4 h-4" />}
                {showPostForm ? 'Cancel' : hasProfile ? 'Update Availability' : 'Post Availability'}
              </motion.button>
            </div>
          </motion.div>
        </PageWidth>
      </div>

      <PageWidth className="space-y-8 mt-6 pb-[var(--page-gap)]">

        {/* ── POST AVAILABILITY FORM (inline toggle) ── */}
        <AnimatePresence>
          {showPostForm && (
            <motion.div
              key="post-form"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden"
            >
              <WorkerAvailabilityForm
                existingProfile={workerProfile}
                onSuccess={handlePostSuccess}
                onCancel={() => setShowPostForm(false)}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── PROFILE BANNER ── */}
        <AnimatePresence>
          {!showPostForm && (
            <motion.div {...stagger(1)}>
              {!hasProfile ? (
                <div className="bg-amber-50 dark:bg-amber-500/10 rounded-3xl border border-amber-200/70 dark:border-amber-500/20 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 rounded-2xl bg-amber-100 dark:bg-amber-500/20 flex items-center justify-center flex-shrink-0">
                        <WarningIcon className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                      </div>
                      <div>
                        <p className="font-bold text-amber-800 dark:text-amber-300 text-sm mb-0.5">
                          Post your availability to get hired
                        </p>
                        <p className="text-xs text-amber-700/70 dark:text-amber-400/70">
                          Hirers will be able to find and contact you directly.
                        </p>
                      </div>
                    </div>
                    <motion.button
                      whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                      onClick={() => setShowPostForm(true)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-br from-[#d4963e] to-[#b86e2a] text-white font-bold text-sm shadow-md shadow-[#c8833a]/25"
                    >
                      Post Now
                      <NextIcon className="w-4 h-4" />
                    </motion.button>
                  </div>
                </div>
              ) : (
                /* Profile card — shows current post status */
                <div className="bg-white dark:bg-white/[0.04] rounded-3xl border border-[#e6e8ec] dark:border-white/8 p-6 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#d4963e] to-[#b86e2a] flex items-center justify-center text-white font-black text-xl shadow-md shadow-[#c8833a]/20 flex-shrink-0">
                        {(user?.name || 'W')[0]}
                      </div>
                      <div>
                        <p className="font-black text-gray-900 dark:text-white">{user?.name}</p>
                        <p className="text-xs text-[#6b7280] mt-0.5">{workerProfile.category || 'Worker'}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-3">
                          <RatingStars rating={workerProfile.rating?.avg || 0} />
                          <span className={`inline-flex items-center gap-1 text-xs font-bold ${
                            workerProfile.isAvailable ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#6b7280]'
                          }`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${workerProfile.isAvailable ? 'bg-emerald-500' : 'bg-[#94a3b8]'}`} />
                            {workerProfile.isAvailable ? 'Available for work' : 'Not available'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Post summary pills */}
                    <div className="flex flex-wrap gap-2">
                      {workerProfile.wage?.amount > 0 && (
                        <span className="px-3 py-1.5 rounded-xl bg-[#f6f7f9] dark:bg-white/[0.06] border border-[#e6e8ec] dark:border-white/10 text-xs font-bold text-[#c8933a]">
                          ₹{workerProfile.wage.amount}/{workerProfile.wage.unit === 'daily' ? 'day' : workerProfile.wage.unit}
                        </span>
                      )}
                      {workerProfile.yearsOfExperience > 0 && (
                        <span className="px-3 py-1.5 rounded-xl bg-[#f6f7f9] dark:bg-white/[0.06] border border-[#e6e8ec] dark:border-white/10 text-xs font-semibold text-[#6b7280]">
                          {workerProfile.yearsOfExperience} yrs exp
                        </span>
                      )}
                      {(workerProfile.availability?.days || []).length > 0 && (
                        <span className="px-3 py-1.5 rounded-xl bg-[#f6f7f9] dark:bg-white/[0.06] border border-[#e6e8ec] dark:border-white/10 text-xs font-semibold text-[#6b7280]">
                          {workerProfile.availability.days.map(d => d.slice(0,3)).join(', ')}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Skills row */}
                  {(workerProfile.skills || []).length > 0 && (
                    <div className="mt-4 pt-4 border-t border-[#e6e8ec] dark:border-white/8">
                      <div className="flex flex-wrap gap-1.5">
                        {workerProfile.skills.slice(0, 8).map(skill => (
                          <span key={skill}
                            className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-500/10 text-[#c8933a] border border-amber-200 dark:border-amber-500/30 text-[10px] font-bold">
                            {skill}
                          </span>
                        ))}
                        {workerProfile.skills.length > 8 && (
                          <span className="px-2.5 py-1 rounded-lg bg-[#f6f7f9] dark:bg-white/[0.06] border border-[#e6e8ec] dark:border-white/10 text-[10px] font-semibold text-[#6b7280]">
                            +{workerProfile.skills.length - 8} more
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Bio */}
                  {workerProfile.bio && (
                    <p className="mt-3 text-xs text-[#6b7280] leading-relaxed line-clamp-2">
                      {workerProfile.bio}
                    </p>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── STATS ── */}
        <motion.div {...stagger(2)}>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Applications', value: stats.total,    Icon: ApplicationIcon, color: 'text-[#c8933a]' },
              { label: 'Accepted',     value: stats.accepted, Icon: DoneIcon, color: 'text-emerald-600 dark:text-emerald-400' },
              { label: 'Pending',      value: stats.pending,  Icon: WaitingIcon, color: 'text-amber-600 dark:text-amber-400' },
              { label: 'Earnings',     value: `₹${stats.earnings.toLocaleString()}`, Icon: MoneyIcon, color: 'text-blue-600 dark:text-blue-400' },
            ].map(({ label, value, Icon, color }) => (
              <div key={label}
                className="bg-white dark:bg-white/[0.04] rounded-2xl border border-[#e6e8ec] dark:border-white/8 p-5 shadow-sm">
                <Icon className={`w-6 h-6 mb-2 ${color}`} />
                <p className={`text-2xl font-black ${color}`}>{value}</p>
                <p className="text-xs text-[#6b7280] font-semibold mt-0.5">{label}</p>
              </div>
            ))}
          </div>
        </motion.div>

        {/* ── NEARBY JOBS ── */}
        <motion.div {...stagger(3)}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-xl font-black text-gray-900 dark:text-white">Nearby Jobs</h2>
            </div>
            <Link to="/search" className="flex items-center gap-1 text-sm font-semibold text-[#c8933a] hover:text-[#a8732a] transition-colors duration-200">
              Browse All
              <NextIcon className="w-4 h-4" />
            </Link>
          </div>

          {loadingJobs ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...Array(6)].map((_, i) => <SkeletonCard key={i} />)}
            </div>
          ) : nearbyJobs.length === 0 ? (
            <div className="text-center py-12 bg-white dark:bg-white/[0.04] rounded-2xl border border-[#e6e8ec] dark:border-white/8">
              <LocationIcon className="w-8 h-8 mx-auto mb-2 text-[#c8933a]" />
              <p className="text-sm font-medium text-[#6b7280] mb-1">No jobs near you yet</p>
              <p className="text-xs text-[#94a3b8]">Enable location to see nearby job posts from hirers.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {nearbyJobs.map((job, i) => (
                <motion.div key={job._id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.06, duration: 0.4 }}>
                  <JobCard job={job} />
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>

        {/* ── MY APPLICATIONS ── */}
        <motion.div {...stagger(4)}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-xl font-black text-gray-900 dark:text-white">My Applications</h2>
            </div>
          </div>

          <AnimatePresence>
            {error && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="flex items-center gap-3 bg-red-50 dark:bg-red-500/10 border border-red-200/70 dark:border-red-500/20 text-red-600 dark:text-red-400 px-4 py-3 rounded-2xl text-xs font-semibold mb-4">
                {error}
                <button onClick={fetchDashboardData} className="ml-auto underline">Retry</button>
              </motion.div>
            )}
          </AnimatePresence>

          {loading ? (
            <div className="space-y-3">{[...Array(3)].map((_, i) => <SkeletonCard key={i} />)}</div>
          ) : applications.length === 0 ? (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              className="text-center py-14 bg-white dark:bg-white/[0.04] rounded-2xl border border-[#e6e8ec] dark:border-white/8 border-dashed">
              <ApplicationIcon className="w-10 h-10 mx-auto mb-3 text-[#c8933a]" />
              <p className="font-bold text-gray-700 dark:text-gray-300 mb-1">No applications yet</p>
              <p className="text-sm text-[#6b7280] mb-5">Browse job posts from hirers and apply to get started.</p>
              <Link to="/search">
                <motion.span whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-br from-[#d4963e] to-[#b86e2a] text-white font-bold text-sm shadow-lg shadow-[#c8833a]/25">
                  Browse Jobs
                </motion.span>
              </Link>
            </motion.div>
          ) : (
            <div className="space-y-3">
              {applications.slice(0, 8).map((app, i) => {
                const job = app.jobId || {}
                const hirerId = typeof app.hirerId === 'string' ? app.hirerId : app.hirerId?._id
                const convId = hirerId && user?._id ? [String(user._id), String(hirerId)].sort().join('_') : null
                return (
                  <motion.div key={app._id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05, duration: 0.4 }}
                    className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-white/[0.04] rounded-2xl border border-[#e6e8ec] dark:border-white/8 px-5 py-4 shadow-sm"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-10 h-10 rounded-2xl bg-[#c8933a]/10 border border-[#c8933a]/20 flex items-center justify-center text-[#c8933a] flex-shrink-0">
                        <JobIcon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-gray-900 dark:text-white truncate">
                          {job.title || 'Job Application'}
                        </p>
                        <p className="text-xs text-[#6b7280] mt-0.5">
                          Applied {new Date(app.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <StatusBadge status={app.status} />
                      {(app.status === 'accepted' || app.status === 'pending') && convId && (
                        <motion.button
                          whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                          onClick={() => navigate(`/messages/${convId}`)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#c8933a]/50 text-[#c8933a] text-xs font-bold hover:bg-[#c8933a]/5 transition-all duration-200"
                        >
                          <MessageIcon className="w-3.5 h-3.5" />
                          Message
                        </motion.button>
                      )}
                    </div>
                  </motion.div>
                )
              })}
            </div>
          )}
        </motion.div>
      </PageWidth>
    </Page>
  )
}

export default WorkerDashboard