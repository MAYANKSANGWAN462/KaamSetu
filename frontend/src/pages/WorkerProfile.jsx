// WorkerProfile.jsx
import { useState, useEffect } from 'react'
import { useNavigate, useParams, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useAuth } from '../context/AuthContext'
import toast from 'react-hot-toast'
import api from '../services/api'
import Page from '../components/common/Page'
import {
  BackIcon, CalendarIcon, CategoryIcon, JobIcon, LoadingIcon, LocationIcon, MessageIcon,
  SearchIcon, StarIcon,
} from '../components/common/icons'

const stagger = (i) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: i * 0.07, duration: 0.5, ease: [0.16, 1, 0.3, 1] }
})

const RatingStars = ({ rating = 0, size = 'sm' }) => {
  const sz = size === 'lg' ? 'w-5 h-5' : 'w-4 h-4'
  return (
    <div className="flex gap-0.5 items-center">
      {[1, 2, 3, 4, 5].map(i => (
        <StarIcon className={`${sz} ${i <= Math.round(rating) ? 'text-[#c8933a]' : 'text-[#e6e8ec] dark:text-white/10'}`} key={i} />
      ))}
      <span className="text-xs text-[#6b7280] ml-1">{Number(rating).toFixed(1)}</span>
    </div>
  )
}

const InfoRow = ({ icon, label, value }) => (
  <div className="flex items-start gap-3">
    <div className="w-8 h-8 rounded-xl bg-[#f6f7f9] dark:bg-white/[0.06] border border-[#e6e8ec] dark:border-white/10 flex items-center justify-center flex-shrink-0 mt-0.5 text-[#c8933a]">
      {icon}
    </div>
    <div className="min-w-0">
      <p className="text-sm font-bold text-[#6b7280] mb-0.5">{label}</p>
      <p className="text-sm font-semibold text-gray-800 dark:text-gray-200 break-words">{value || '—'}</p>
    </div>
  </div>
)

const WorkerProfile = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()
  const [worker, setWorker] = useState(null)
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)
  const [hasInteraction, setHasInteraction] = useState(false)
  const [contacting, setContacting] = useState(false)

  useEffect(() => { fetchData() }, [id])

  useEffect(() => {
    if (!user?._id || !id || user.activeMode !== 'hirer') return
    const check = async () => {
      try {
        const { applicationService } = await import('../services')
        const res = await applicationService.checkInteraction({ workerId: id })
        setHasInteraction(!!res?.hasInteraction)
      } catch (err) { console.error('[WorkerProfile] interaction check failed:', err) }
    }
    check()
  }, [user?._id, id])

  const fetchData = async () => {
    try {
      const [wRes, rRes] = await Promise.all([
        api.get(`/workers/${id}`),
        api.get(`/reviews/worker/${id}`)
      ])
      setWorker(wRes?.data?.data || wRes?.data || null)
      setReviews(rRes?.data?.data?.reviews || [])
    } catch (err) { console.error(err) } finally { setLoading(false) }
  }

  const handleContact = async () => {
    if (!user) {
      navigate(`/login?redirect=${encodeURIComponent(location.pathname)}`)
      return
    }
    setContacting(true)
    try {
      const { applicationService } = await import('../services')
      await applicationService.contactWorker({ workerId: id })
      setHasInteraction(true)
      toast.success('Request sent — you can now message this worker')
    } catch (err) {
      console.error('[WorkerProfile] contact failed:', err)
      toast.error(err?.response?.data?.message || 'Could not contact this worker')
    } finally { setContacting(false) }
  }

  const convId = user?._id && id ? [user._id, id].sort().join('_') : null
  const isOwn = worker?.isOwn || (user?._id && String(user._id) === String(id))
  const workerName = worker?.userId?.name || worker?.name || 'Worker'
  const workerInitial = workerName[0].toUpperCase()
  const photo = worker?.userId?.profilePhoto || worker?.profilePhoto
  const wageAmount = worker?.wage?.amount || worker?.dailyRate || worker?.hourlyRate || 0
  const wageUnit = worker?.wage?.unit || 'daily'
  const yearsExp = worker?.yearsOfExperience || worker?.experience

  if (loading) return (
    <Page width="4xl" center>
      <div className="flex flex-col items-center gap-4">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#d4963e] to-[#b86e2a] flex items-center justify-center animate-pulse">
          <span className="text-white font-black text-xl">K</span>
        </div>
        <div className="flex gap-1.5">
          {[0, 1, 2].map(i => (
            <div key={i} className="w-2 h-2 rounded-full bg-[#c8933a] animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
          ))}
        </div>
      </div>
    </Page>
  )

  if (!worker) return (
    <Page width="4xl" center>
      <div className="text-center">
        <SearchIcon className="w-10 h-10 mx-auto mb-3 text-[#c8933a]" />
        <p className="font-bold text-gray-700 dark:text-gray-300">Worker not found</p>
      </div>
    </Page>
  )

  return (
    <Page width="4xl">

      {/* Back button */}
      <motion.div {...stagger(0)}>
        <button onClick={() => navigate(-1)}
          className="flex items-center gap-1.5 text-xs font-semibold text-[#6b7280] hover:text-[#c8933a] transition-colors duration-200 mb-5 sm:mb-6">
          <BackIcon className="w-3.5 h-3.5" />
          Back
        </button>
      </motion.div>

      {/* ── HERO CARD ── */}
      <motion.div {...stagger(1)}
        className="bg-white dark:bg-white/[0.04] rounded-2xl sm:rounded-3xl border border-[#e6e8ec] dark:border-white/8 p-5 sm:p-7 shadow-sm mb-4 sm:mb-5"
      >
        {/* Avatar + info row */}
        <div className="flex items-start gap-4">
          {/* Avatar */}
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl sm:rounded-3xl overflow-hidden bg-gradient-to-br from-[#d4963e] to-[#b86e2a] flex items-center justify-center text-white font-black text-2xl sm:text-3xl flex-shrink-0 shadow-md shadow-[#c8833a]/20">
            {photo
              ? <img src={photo} alt={workerName} className="w-full h-full object-cover" />
              : workerInitial}
          </div>

          {/* Name + category + rating */}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-1">
              <h1 className="text-lg sm:text-2xl font-black text-gray-900 dark:text-white leading-tight break-words">{workerName}</h1>
              {worker.isAvailable && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-xs font-bold flex-shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Available
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-[#6b7280] mb-2 capitalize">{worker.category}</p>
            <RatingStars rating={worker.rating?.avg || 0} size="lg" />
            <p className="text-[11px] text-[#94a3b8] mt-0.5">({worker.rating?.count || 0} reviews)</p>
          </div>
        </div>

        {/* Wage block — full-width on mobile, inline on sm+ */}
        <div className="mt-4 sm:mt-0 sm:absolute sm:hidden">
          {/* Mobile wage strip */}
        </div>
        <div className="flex items-center justify-between mt-4 sm:mt-5 pt-4 sm:pt-5 border-t border-[#e6e8ec] dark:border-white/8">
          <div>
            <p className="text-sm font-bold text-[#6b7280] mb-0.5">Wage</p>
            <p className="text-xl sm:text-2xl font-black text-[#c8933a]">₹{wageAmount}</p>
            <p className="text-xs text-[#6b7280] capitalize">per {wageUnit}</p>
          </div>

          {/* Action buttons inline with wage on sm+, stacked below on xs */}
          <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 items-end sm:items-center">
            {user?.activeMode === 'hirer' && !isOwn && (
              !hasInteraction ? (
                <motion.button
                  whileHover={{ scale: 1.02, y: -1 }} whileTap={{ scale: 0.97 }}
                  onClick={handleContact}
                  disabled={contacting}
                  className="flex items-center justify-center gap-2 px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl sm:rounded-2xl bg-gradient-to-br from-[#d4963e] to-[#b86e2a] text-white font-bold text-sm shadow-lg shadow-[#c8833a]/25 hover:shadow-[#c8833a]/40 transition-all duration-300 disabled:opacity-60 whitespace-nowrap"
                >
                  {contacting ? (
                    <LoadingIcon className="animate-spin w-4 h-4" />
                  ) : (
                    <MessageIcon className="w-4 h-4" />
                  )}
                  <span className="hidden xs:inline sm:inline">Contact Worker</span>
                  <span className="xs:hidden sm:hidden">Contact</span>
                </motion.button>
              ) : (
                <motion.button
                  whileHover={{ scale: 1.02, y: -1 }} whileTap={{ scale: 0.97 }}
                  onClick={() => navigate(`/messages/${convId}`)}
                  className="flex items-center justify-center gap-2 px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl sm:rounded-2xl bg-gradient-to-br from-[#d4963e] to-[#b86e2a] text-white font-bold text-sm shadow-lg shadow-[#c8833a]/25 hover:shadow-[#c8833a]/40 transition-all duration-300 whitespace-nowrap"
                >
                  <MessageIcon className="w-4 h-4" />
                  <span className="hidden xs:inline sm:inline">Message Worker</span>
                  <span className="xs:hidden sm:hidden">Message</span>
                </motion.button>
              )
            )}

            {!user && (
              <motion.button
                whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
                onClick={() => navigate(`/login?redirect=${encodeURIComponent(location.pathname)}`)}
                className="flex items-center justify-center gap-2 px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl sm:rounded-2xl bg-gradient-to-br from-[#d4963e] to-[#b86e2a] text-white font-bold text-sm shadow-lg shadow-[#c8833a]/25 transition-all duration-300 whitespace-nowrap"
              >
                Sign in to hire
              </motion.button>
            )}
          </div>
        </div>
      </motion.div>

      {/* ── BODY GRID ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">

        {/* Main column */}
        <motion.div {...stagger(2)} className="lg:col-span-2 space-y-4 sm:space-y-5">

          {/* About */}
          {worker.bio && (
            <div className="bg-white dark:bg-white/[0.04] rounded-2xl sm:rounded-3xl border border-[#e6e8ec] dark:border-white/8 p-5 sm:p-7 shadow-sm">
              <h2 className="text-sm font-bold text-[#6b7280] mb-3">About</h2>
              <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">{worker.bio}</p>
            </div>
          )}

          {/* Skills */}
          {(worker.skills || []).length > 0 && (
            <div className="bg-white dark:bg-white/[0.04] rounded-2xl sm:rounded-3xl border border-[#e6e8ec] dark:border-white/8 p-5 sm:p-7 shadow-sm">
              <h2 className="text-sm font-bold text-[#6b7280] mb-4">Skills</h2>
              <div className="flex flex-wrap gap-2">
                {(worker.skills || []).map(skill => (
                  <span key={skill}
                    className="px-3 py-1.5 rounded-xl bg-[#f6f7f9] dark:bg-white/[0.06] border border-[#e6e8ec] dark:border-white/10 text-xs font-semibold text-gray-700 dark:text-gray-300">
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Reviews */}
          <div className="bg-white dark:bg-white/[0.04] rounded-2xl sm:rounded-3xl border border-[#e6e8ec] dark:border-white/8 p-5 sm:p-7 shadow-sm">
            <h2 className="text-sm font-bold text-[#6b7280] mb-4">
              Reviews ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <div className="text-center py-8">
                <StarIcon className="w-8 h-8 mx-auto mb-2 text-[#c8933a]" />
                <p className="text-sm text-[#6b7280]">No reviews yet</p>
              </div>
            ) : (
              <div className="space-y-4">
                {reviews.map(r => (
                  <div key={r._id} className="pb-4 border-b border-[#e6e8ec] dark:border-white/8 last:border-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <RatingStars rating={r.rating} />
                      <span className="text-xs text-[#94a3b8] flex-shrink-0">
                        {new Date(r.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </span>
                    </div>
                    {r.comment && <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">{r.comment}</p>}
                    <p className="text-xs text-[#6b7280] mt-1">— {r.reviewerId?.name || 'Anonymous'}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </motion.div>

        {/* Sidebar — details */}
        <motion.div {...stagger(3)} className="space-y-4">
          <div className="bg-white dark:bg-white/[0.04] rounded-2xl sm:rounded-3xl border border-[#e6e8ec] dark:border-white/8 p-5 sm:p-6 shadow-sm space-y-5">
            <h2 className="text-sm font-bold text-[#6b7280]">Details</h2>

            <InfoRow
              icon={<CategoryIcon className="w-4 h-4" />}
              label="Category"
              value={worker.category}
            />

            <InfoRow
              icon={<LocationIcon className="w-4 h-4" />}
              label="Location"
              value={worker.location?.address || (typeof worker.location === 'string' ? worker.location : null)}
            />

            {!!yearsExp && (
              <InfoRow
                icon={<JobIcon className="w-4 h-4" />}
                label="Experience"
                value={`${yearsExp} ${yearsExp === 1 ? 'year' : 'years'}`}
              />
            )}

            {worker.availability?.days?.length > 0 && (
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-[#f6f7f9] dark:bg-white/[0.06] border border-[#e6e8ec] dark:border-white/10 flex items-center justify-center flex-shrink-0 mt-0.5 text-[#c8933a]">
                  <CalendarIcon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#6b7280] mb-1">Available Days</p>
                  <div className="flex flex-wrap gap-1">
                    {worker.availability.days.map(day => (
                      <span key={day} className="px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[11px] font-semibold">
                        {day.slice(0, 3)}
                      </span>
                    ))}
                  </div>
                  {worker.availability.note && (
                    <p className="text-xs text-[#6b7280] mt-1">{worker.availability.note}</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </Page>
  )
}

export { WorkerProfile as default }
