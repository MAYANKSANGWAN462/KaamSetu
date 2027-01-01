import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import axios from 'axios'
import WorkerCard from '../components/worker/WorkerCard'
import LocationAutocomplete from '../components/common/LocationAutocomplete'
import { JOB_CATEGORIES } from '../utils/constants'
import useGeolocation from '../hooks/useGeolocation'
import { motion, AnimatePresence } from 'framer-motion'
import Page, { PageWidth } from '../components/common/Page'
import {
  AgreementIcon, CategoryIcon, ErrorIcon, FreeIcon, HirerIcon, LocationIcon, NextIcon,
  ProfileIcon, SafeIcon, SearchIcon, WorkerIcon, categoryIcon,
} from '../components/common/icons'
import SceneBackground from '../components/common/SceneBackground'

const stagger = (i, base = 0) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: base + i * 0.08, duration: 0.55, ease: [0.16, 1, 0.3, 1] }
})

const SkeletonCard = () => (
  <div className="rounded-2xl bg-white/60 dark:bg-white/5 border border-[#e6e8ec] dark:border-white/8 p-5 animate-pulse">
    <div className="flex items-center gap-3 mb-4">
      <div className="w-12 h-12 rounded-full bg-[#e6e8ec] dark:bg-white/10" />
      <div className="flex-1 space-y-2">
        <div className="h-4 bg-[#e6e8ec] dark:bg-white/10 rounded-lg w-3/4" />
        <div className="h-3 bg-[#e6e8ec] dark:bg-white/10 rounded-lg w-1/2" />
      </div>
    </div>
    <div className="space-y-2">
      <div className="h-3 bg-[#e6e8ec] dark:bg-white/10 rounded-lg" />
      <div className="h-3 bg-[#e6e8ec] dark:bg-white/10 rounded-lg w-4/5" />
    </div>
  </div>
)

const Home = () => {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [featuredWorkers, setFeaturedWorkers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const geo = useGeolocation()
  const [searchInput, setSearchInput] = useState({ category: '', location: '' })
  const [categoryFocused, setCategoryFocused] = useState(false)
  const [locationFocused, setLocationFocused] = useState(false)
  const categories = JOB_CATEGORIES

  useEffect(() => { fetchFeaturedWorkers() }, [])
  useEffect(() => {
    if (!searchInput.location && geo.manualLocation)
      setSearchInput(p => ({ ...p, location: geo.manualLocation }))
  }, [geo.manualLocation, searchInput.location])

  const fetchFeaturedWorkers = async () => {
    try {
      setLoading(true); setError('')
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/api/workers?limit=6&sort=rating`)
      const d = res.data
      const workers = d?.data?.workers || d?.workers || (Array.isArray(d) ? d : d?.data) || []
      setFeaturedWorkers(Array.isArray(workers) ? workers : [])
    } catch {
      setError('Unable to load featured workers.')
      setFeaturedWorkers([])
    } finally { setLoading(false) }
  }

  const handleSearch = (e) => {
    e.preventDefault()
    const params = new URLSearchParams()
    if (searchInput.category) params.set('category', searchInput.category)
    if (searchInput.location.trim()) {
      params.set('location', searchInput.location.trim())
      geo.updateManualLocation?.(searchInput.location.trim())
    }
    if (geo.latitude && geo.longitude) {
      params.set('latitude', String(geo.latitude))
      params.set('longitude', String(geo.longitude))
    }
    params.set('sortBy', 'distance')
    navigate(`/search?${params.toString()}`)
  }

  return (
    <Page flush>

      {/* ── HERO ── */}
      <section className="relative overflow-hidden min-h-[calc(var(--app-height)-var(--header-h))]">
        <SceneBackground place="hero" />

        {/* On a phone the space at the bottom shows the photo */}
        <PageWidth className="relative pt-8 pb-[15rem] md:pt-10 md:pb-16">
          <motion.div {...stagger(0)} className="text-center mb-8">
            <motion.h1 {...stagger(1)} className="text-5xl md:text-7xl font-black scene-title mb-5 leading-[1.05] tracking-tight">
              Kaam<span className="scene-accent">Setu</span>
            </motion.h1>
            <motion.p {...stagger(2)} className="text-xl md:text-2xl scene-title font-semibold mb-2">
              Find Work. Hire Fast. Connect Locally.
            </motion.p>
            <motion.p {...stagger(3)} className="text-base scene-text max-w-lg mx-auto">
              India's trusted platform for daily-wage workers and hirers — connecting people nearby, instantly.
            </motion.p>
          </motion.div>

          {/* Search Card */}
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: 0.35, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          >
            <form onSubmit={handleSearch}
              className="mx-auto max-w-3xl rounded-3xl bg-white dark:bg-[#0d1525] border border-white dark:border-white/15 p-2 shadow-xl shadow-black/15 dark:shadow-black/50"
            >
              <div className="flex flex-col md:flex-row gap-2">
                {/* Category */}
                <div className="relative flex-1">
                  <div className="absolute z-10 left-4 top-1/2 -translate-y-1/2 pointer-events-none">
                    <CategoryIcon className={`w-4 h-4 transition-colors duration-300 ${categoryFocused ? 'text-amber-500' : 'text-gray-400'}`} />
                  </div>
                  <select
                    value={searchInput.category}
                    onChange={e => setSearchInput(p => ({ ...p, category: e.target.value }))}
                    onFocus={() => setCategoryFocused(true)}
                    onBlur={() => setCategoryFocused(false)}
                    className="w-full rounded-2xl bg-gray-50 dark:bg-[#1a2535] border border-gray-200 dark:border-white/10 pl-11 pr-4 py-4 text-base font-medium text-gray-900 dark:text-white appearance-none outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/30 transition-all duration-300"
                  >
                    <option value="" className="bg-white text-gray-900 dark:bg-[#141824] dark:text-white">All Categories</option>
                    {categories.map(cat => (
                      <option key={cat.value} value={cat.value} className="bg-white text-gray-900 dark:bg-[#141824] dark:text-white">
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Location */}
                <div className="relative flex-1">
                  <div className="absolute z-10 left-4 top-1/2 -translate-y-1/2 pointer-events-none">
                    <LocationIcon className={`w-4 h-4 transition-colors duration-300 ${locationFocused ? 'text-amber-500' : 'text-gray-400'}`} />
                  </div>
                  <LocationAutocomplete
                    value={searchInput.location}
                    onChange={val => setSearchInput(p => ({ ...p, location: val }))}
                    placeholder="City or area…"
                    icon={false}
                    inputClassName="w-full rounded-2xl bg-gray-50 dark:bg-[#1a2535] border border-gray-200 dark:border-white/10 pl-11 pr-4 py-4 text-base font-medium text-gray-900 dark:text-white placeholder:text-gray-400 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/30 transition-all duration-300"
                  />
                </div>

                {/* Button */}
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  type="submit"
                  className="rounded-2xl scene-button px-8 py-4 text-base font-bold text-white transition-all duration-300 whitespace-nowrap"
                >
                  Search
                </motion.button>
              </div>
            </form>
          </motion.div>

          {/* CTA Buttons */}
          <motion.div {...stagger(5, 0.3)} className="flex flex-wrap justify-center gap-3 mt-6 md:mt-8">
            {!user ? (
              <>
                <Link to="/register">
                  <motion.span whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                    className="inline-block scene-button text-white px-8 py-3.5 rounded-2xl font-bold text-base shadow-lg shadow-black/20 transition-all duration-300">
                    Get Started Free
                  </motion.span>
                </Link>
                <Link to="/login">
                  <motion.span whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                    className="inline-block bg-white dark:bg-[#0d1525] border border-white dark:border-white/30 text-gray-800 dark:text-gray-100 hover:text-amber-700 dark:hover:text-amber-400 px-8 py-3.5 rounded-2xl font-semibold text-base transition-all duration-300">
                    Sign In
                  </motion.span>
                </Link>
              </>
            ) : (
              <Link to="/dashboard">
                <motion.span whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                  className="inline-flex items-center gap-2 scene-button text-white px-8 py-3.5 rounded-2xl font-bold text-base shadow-lg shadow-black/20 transition-all duration-300">
                  Go to Dashboard
                  <NextIcon className="w-4 h-4" />
                </motion.span>
              </Link>
            )}
          </motion.div>

          {/* Platform badges */}
          <motion.div {...stagger(6, 0.3)}
            className="flex flex-wrap justify-center gap-2 md:gap-3 mt-6 md:mt-10">
            {[
              { Icon: FreeIcon, label: 'Free to Join' },
              { Icon: LocationIcon, label: 'Hyperlocal' },
              { Icon: SafeIcon, label: 'Verified Users' },
            ].map(({ Icon, label }) => (
              <div key={label} className="flex items-center gap-2 px-3 md:px-4 py-2 rounded-full bg-white dark:bg-[#0d1525] border border-white dark:border-white/20 text-sm font-semibold text-gray-800 dark:text-gray-100 shadow-sm">
                <Icon className="w-4 h-4 text-[#a8601f] dark:text-[#e0a458]" />
                <span>{label}</span>
              </div>
            ))}
          </motion.div>
        </PageWidth>
      </section>

      {/* ── GUEST MODE SECTION ── */}
      {!user && (
        <motion.section
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="py-16 bg-white dark:bg-[#141824] border-y border-[#e6e8ec] dark:border-white/8"
        >
          <PageWidth width="3xl" className="text-center">
            <h2 className="text-2xl md:text-3xl font-black text-gray-900 dark:text-white mb-2">
              One account. Two ways to use it.
            </h2>
            <p className="text-sm text-[#6b7280] dark:text-gray-500 mb-8 max-w-lg mx-auto">
              Sign in once, then switch between Worker and Hirer mode anytime from the header. No separate accounts needed.
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-4">
              {[
                { to: '/register', label: 'I Need Work', sub: 'Browse & apply to jobs', Icon: WorkerIcon, filled: true },
                { to: '/register', label: 'I Need to Hire', sub: 'Post jobs, find workers', Icon: HirerIcon, filled: false },
              ].map(({ to, label, sub, Icon, filled }) => (
                <Link key={label} to={to}>
                  <motion.div
                    whileHover={{ scale: 1.03, y: -2 }}
                    whileTap={{ scale: 0.97 }}
                    className={`flex items-center gap-4 px-8 py-5 rounded-2xl border transition-all duration-300 text-left ${
                      filled
                        ? 'bg-gradient-to-br from-[#d4963e] to-[#b86e2a] border-transparent text-white shadow-lg shadow-[#c8833a]/25'
                        : 'border-[#e6e8ec] dark:border-white/10 hover:border-[#c8933a]/50 dark:hover:border-[#c8933a]/30 text-gray-800 dark:text-white'
                    }`}
                  >
                    <Icon className={`w-7 h-7 flex-shrink-0 ${filled ? 'text-white' : 'text-[#c8933a]'}`} />
                    <div>
                      <p className="font-bold text-sm">{label}</p>
                      <p className={`text-xs mt-0.5 ${filled ? 'text-white/70' : 'text-[#6b7280]'}`}>{sub}</p>
                    </div>
                  </motion.div>
                </Link>
              ))}
            </div>
          </PageWidth>
        </motion.section>
      )}

      {/* ── CATEGORIES ── */}
      <section className="py-16"><PageWidth>
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.55 }}
          className="text-center mb-10"
        >
          <h2 className="text-2xl md:text-3xl font-black text-gray-900 dark:text-white">What are you looking for?</h2>
        </motion.div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3">
          {categories.slice(0, 14).map((cat, i) => {
            const Icon = categoryIcon(cat.value)
            return (
            <motion.div
              key={cat.value}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.04, duration: 0.4 }}
            >
              <Link
                to={`/search?category=${cat.value}`}
                className="group flex flex-col items-center gap-2 p-4 rounded-2xl bg-white dark:bg-white/[0.04] border border-[#e6e8ec] dark:border-white/8 hover:border-[#c8933a]/50 dark:hover:border-[#c8933a]/30 hover:shadow-md hover:shadow-[#c8933a]/10 transition-all duration-300 text-center"
              >
                <Icon className="w-7 h-7 text-[#c8933a]" />
                <span className="text-sm font-semibold text-gray-700 dark:text-gray-300 leading-tight">{cat.label}</span>
              </Link>
            </motion.div>
            )
          })}
        </div>
      </PageWidth></section>

      {/* ── FEATURED WORKERS ── */}
      <section className="py-16 bg-white dark:bg-[#141824]">
        <PageWidth>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.55 }}
            className="flex items-center justify-between mb-8"
          >
            <div>
              <h2 className="text-2xl md:text-3xl font-black text-gray-900 dark:text-white">Featured Workers</h2>
            </div>
            <Link to="/search"
              className="flex items-center gap-1.5 text-sm font-semibold text-[#c8933a] hover:text-[#a8732a] transition-colors duration-200">
              View All
              <NextIcon className="w-4 h-4" />
            </Link>
          </motion.div>

          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                className="flex items-center gap-3 bg-red-50 dark:bg-red-500/10 border border-red-200/70 dark:border-red-500/20 text-red-600 dark:text-red-400 px-4 py-3 rounded-2xl text-sm mb-6"
              >
                <ErrorIcon className="w-4 h-4 flex-shrink-0" />
                {error}
                <button onClick={fetchFeaturedWorkers} className="ml-auto text-xs font-semibold underline">Retry</button>
              </motion.div>
            )}
          </AnimatePresence>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[...Array(6)].map((_, i) => <SkeletonCard key={i} />)}
            </div>
          ) : featuredWorkers.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              className="text-center py-16 rounded-2xl bg-[#f6f7f9] dark:bg-white/[0.03] border border-[#e6e8ec] dark:border-white/8"
            >
              <WorkerIcon className="w-10 h-10 mx-auto mb-3 text-[#c8933a]" />
              <p className="text-gray-600 dark:text-gray-400 font-semibold">No workers yet</p>
              <p className="text-sm text-[#6b7280] mt-1">Check back soon — workers are joining daily.</p>
            </motion.div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {featuredWorkers.map((worker, i) => (
                <motion.div
                  key={worker._id || worker.userId?._id}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.07, duration: 0.45 }}
                >
                  <WorkerCard worker={worker} />
                </motion.div>
              ))}
            </div>
          )}
        </PageWidth>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section className="py-20"><PageWidth>
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.55 }}
          className="text-center mb-12"
        >
          <h2 className="text-2xl md:text-3xl font-black text-gray-900 dark:text-white">How KaamSetu works</h2>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative">
          {/* Connector line (desktop) — sits behind the step icons (z-0) so it
              reads as a link between them and never crosses the numbers or text. */}
          <div className="hidden md:block absolute top-12 left-[calc(16.67%+2rem)] right-[calc(16.67%+2rem)] h-px bg-[#c8933a]/40 z-0 pointer-events-none" />

          {[
            { n: '01', Icon: ProfileIcon, title: 'Create Account', desc: 'Sign up once. Use one account to both find work and hire workers.' },
            { n: '02', Icon: SearchIcon, title: 'Find or Post Work', desc: 'Switch to Worker mode to browse jobs, or Hirer mode to post and find talent nearby.' },
            { n: '03', Icon: AgreementIcon, title: 'Connect & Complete', desc: 'Apply, get hired, chat in-app, and leave a review when the job is done.' },
          ].map(({ n, Icon, title, desc }, i) => (
            <motion.div
              key={n}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1, duration: 0.5 }}
              className="relative z-10 text-center group"
            >
              {/* Step indicator */}
              <div className="relative inline-flex">
                <div className="w-24 h-24 rounded-3xl bg-white dark:bg-[#141824] border border-[#e6e8ec] dark:border-white/10 flex items-center justify-center mb-5">
                  <Icon className="w-9 h-9 text-[#c8933a]" />
                </div>
                <span className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-[#a8601f] text-white text-sm font-black flex items-center justify-center">
                  {i + 1}
                </span>
              </div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">{title}</h3>
              <p className="text-sm text-[#6b7280] leading-relaxed max-w-xs mx-auto">{desc}</p>
            </motion.div>
          ))}
        </div>
      </PageWidth></section>

      {/* ── BOTTOM CTA ── */}
      {!user && (
        <motion.section
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="py-16 px-4"
        >
          <div className="relative max-w-5xl mx-auto overflow-hidden rounded-3xl bg-[#8a4b16] px-6 py-14 text-center">
            <div className="relative">
              <h2 className="text-3xl md:text-4xl font-black text-white mb-4">Ready to get started?</h2>
              <p className="text-white/85 mb-8">Join thousands of workers and hirers already on KaamSetu.</p>
              <Link to="/register">
                <motion.span
                  whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}
                  className="inline-block bg-white text-[#8a4b16] px-10 py-4 rounded-2xl font-bold text-sm shadow-lg shadow-black/10 hover:shadow-black/20 transition-all duration-300"
                >
                  Create Free Account
                </motion.span>
              </Link>
            </div>
          </div>
        </motion.section>
      )}
    </Page>
  )
}

export default Home