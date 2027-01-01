import React, { useState, useEffect, useCallback } from 'react'
import { useSearchParams, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { jobService } from '../services'
import JobCard from '../components/hirer/JobCard'
import WorkerCard from '../components/worker/WorkerCard'
import { motion, AnimatePresence } from 'framer-motion'
import debounce from 'lodash/debounce'
import toast from 'react-hot-toast'
import { JOB_CATEGORIES, SKILL_LIST } from '../utils/constants'
import useGeolocation from '../hooks/useGeolocation'
import api from '../services/api'
import Page from '../components/common/Page'
import {
  CloseIcon, ErrorIcon, ExpandIcon, FilterIcon, JobIcon, LoadingIcon, SearchIcon, StarIcon,
  WorkerIcon, categoryIcon,
} from '../components/common/icons'

const WAGE_MAX = 5000
const RATING_OPTIONS = [1, 2, 3, 4, 5]

const SkeletonCard = () => (
  <div className="bg-white dark:bg-white/[0.04] rounded-2xl border border-[#e6e8ec] dark:border-white/8 p-5 animate-pulse">
    <div className="flex gap-3 mb-4">
      <div className="w-12 h-12 rounded-2xl bg-[#e6e8ec] dark:bg-white/10 flex-shrink-0" />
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

const ChipGroup = ({ options, selected, onToggle }) => (
  <div className="flex flex-wrap gap-2">
    {options.map(opt => {
      const val = typeof opt === 'string' ? opt : opt.value
      const lbl = typeof opt === 'string' ? opt : opt.label
      const active = Array.isArray(selected) ? selected.includes(val) : selected === val
      return (
        <button key={val} type="button" onClick={() => onToggle(val)}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all duration-200 ${
            active
              ? 'bg-gradient-to-br from-[#d4963e] to-[#b86e2a] border-transparent text-white shadow-sm'
              : 'bg-[#f6f7f9] dark:bg-white/[0.04] border-[#e6e8ec] dark:border-white/10 text-[#6b7280] hover:border-[#c8933a]/50 hover:text-[#c8933a]'
          }`}>
          {lbl}
        </button>
      )
    })}
  </div>
)

const RangeSlider = ({ min, max, value, onChange, prefix = '₹' }) => (
  <div>
    <div className="flex justify-between items-center mb-2">
      <span className="text-xs font-semibold text-[#6b7280]">{prefix}{min.toLocaleString()}</span>
      <span className="text-xs font-bold text-[#c8933a]">{prefix}{value.toLocaleString()}</span>
      <span className="text-xs font-semibold text-[#6b7280]">{prefix}{max.toLocaleString()}</span>
    </div>
    <input type="range" min={min} max={max} value={value}
      onChange={e => onChange(Number(e.target.value))}
      className="w-full h-1.5 rounded-full appearance-none cursor-pointer"
      style={{ background: `linear-gradient(to right, #c8933a ${(value/max)*100}%, #e6e8ec ${(value/max)*100}%)` }} />
  </div>
)

const StarRating = ({ value, onChange }) => (
  <div className="flex gap-1.5">
    {RATING_OPTIONS.map(star => (
      <button key={star} type="button" onClick={() => onChange(star === value ? 0 : star)}
        className="transition-all duration-200 hover:scale-110">
        <StarIcon className={`w-6 h-6 ${star <= value ? 'text-[#c8933a]' : 'text-[#e6e8ec] dark:text-white/10'}`} />
      </button>
    ))}
    {value > 0 && <span className="text-xs font-semibold text-[#6b7280] self-center ml-1 inline-flex items-center gap-1">{value} <StarIcon className="w-3 h-3" /> & above</span>}
  </div>
)

const SORT_OPTIONS = [
  { value: 'distance', label: 'Nearest' },
  { value: 'wage',     label: 'Highest Pay' },
  { value: 'rating',   label: 'Best Rated' },
  { value: 'recent',   label: 'Most Recent' },
]

const Search = () => {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const geo = useGeolocation()

  const [results, setResults]         = useState([])
  const [loading, setLoading]         = useState(true)
  const [error, setError]             = useState(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [page, setPage]               = useState(1)
  const [hasMore, setHasMore]         = useState(false)
  // unauthenticated tab
  const [tabType, setTabType]         = useState(searchParams.get('type') || 'jobs')

  // Mode-aware search type — worker sees jobs, hirer sees workers
  const searchType = !user
    ? tabType
    : user.activeMode === 'worker' ? 'jobs' : 'workers'

  const [filters, setFilters] = useState({
    keyword:      searchParams.get('q') || '',
    categories:   searchParams.get('category') ? [searchParams.get('category')] : [],
    skills:       [],
    distance:     25,
    maxWage:      WAGE_MAX,
    minRating:    0,
    availability: 'all',
    sort:         searchParams.get('sortBy') || 'distance',
  })

  const set = (key, val) => setFilters(p => ({ ...p, [key]: val }))

  const toggleCategory = val =>
    setFilters(p => ({
      ...p,
      categories: p.categories.includes(val)
        ? p.categories.filter(c => c !== val)
        : [...p.categories, val],
    }))

  const addSkill    = skill => { if (!filters.skills.includes(skill)) set('skills', [...filters.skills, skill]) }
  const removeSkill = skill => set('skills', filters.skills.filter(s => s !== skill))

  // FIX: clearFilters no longer references removed skillInput state
  const clearFilters = () => setFilters({
    keyword: '', categories: [], skills: [],
    distance: 25, maxWage: WAGE_MAX, minRating: 0, availability: 'all', sort: 'distance',
  })

  const fetchResults = useCallback(async (f, pg = 1) => {
    try {
      setLoading(true)
      setError(null)
      const params = {}
      if (f.keyword)          params.q         = f.keyword
      if (f.categories?.length) params.category = f.categories[0]
      if (f.distance)         params.radiusKm  = f.distance
      if (f.sort)             params.sort      = f.sort
      if (geo.latitude)       params.lat       = String(geo.latitude)
      if (geo.longitude)      params.lng       = String(geo.longitude)
      if (f.maxWage < WAGE_MAX) params.maxWage = f.maxWage
      params.page  = pg
      params.limit = 9

      let data = []
      if (searchType === 'jobs') {
        const res = await jobService.getJobs(params)
        data = res?.jobs || res?.data?.jobs || []
      } else {
        if (f.skills?.length)    params.skill     = f.skills[0]   // backend supports single skill filter
        if (f.minRating > 0)     params.minRating = f.minRating
        if (f.availability === 'available') params.isAvailable = true
        const res = await api.get('/workers', { params })
        const d = res.data
        data = d?.data?.workers || d?.workers || (Array.isArray(d) ? d : [])
      }

      if (pg === 1) setResults(data)
      else setResults(prev => [...prev, ...data])
      setHasMore(data.length === 9)

      // Sync URL params
      const urlP = {}
      if (f.keyword)         urlP.q        = f.keyword
      if (f.categories?.[0]) urlP.category = f.categories[0]
      if (f.sort)            urlP.sortBy   = f.sort
      setSearchParams(urlP, { replace: true })
    } catch (err) {
      setError(err?.message || 'Failed to load results')
      if (pg === 1) setResults([])
    } finally {
      setLoading(false) }
  }, [searchType, geo.latitude, geo.longitude, setSearchParams])

  const debouncedFetch = useCallback(
    debounce(f => { setPage(1); fetchResults(f, 1) }, 350),
    [fetchResults]
  )

  useEffect(() => {
    debouncedFetch(filters)
    return () => debouncedFetch.cancel()
  }, [filters, searchType])

  useEffect(() => {
    if (geo.latitude && geo.longitude) fetchResults(filters, 1)
  }, [geo.latitude, geo.longitude])

  const handleApply = async (jobId) => {
    if (!user) { navigate(`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`); return }
    try {
      await jobService.applyForJob(jobId, {})
      toast.success('Applied successfully!')
      fetchResults(filters, 1)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Unable to apply')
    }
  }

  const loadMore = () => {
    const next = page + 1
    setPage(next)
    fetchResults(filters, next)
  }

  const activeFilterCount = [
    filters.categories.length > 0,
    filters.skills.length > 0,
    filters.distance !== 25,
    filters.maxWage < WAGE_MAX,
    filters.minRating > 0,
    filters.availability !== 'all',
  ].filter(Boolean).length

  // ── SIDEBAR ─────────────────────────────────────────────────────
  // Plain markup, not a component of its own: as a component made here it would be thrown
  // away on every tap, so the panel jumped to its top and the pay slider let go.
  const filterFields = (
    <div className="bg-white dark:bg-white/[0.04] rounded-3xl border border-[#e6e8ec] dark:border-white/8 p-6 shadow-sm space-y-6">

      {/* Sort */}
      <div>
        <p className="text-sm font-bold text-[#6b7280] mb-3">Sort By</p>
        <ChipGroup options={SORT_OPTIONS} selected={filters.sort} onToggle={v => set('sort', v)} />
      </div>
      <div className="h-px bg-[#e6e8ec] dark:bg-white/8" />

      {/* Category */}
      <div>
        <p className="text-sm font-bold text-[#6b7280] mb-3">Category</p>
        <div className="flex flex-wrap gap-2 max-h-44 overflow-y-auto">
          <button type="button" onClick={() => set('categories', [])}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all duration-200 ${
              filters.categories.length === 0
                ? 'bg-gradient-to-br from-[#d4963e] to-[#b86e2a] border-transparent text-white'
                : 'bg-[#f6f7f9] dark:bg-white/[0.04] border-[#e6e8ec] dark:border-white/10 text-[#6b7280] hover:border-[#c8933a]/50'
            }`}>All</button>
          {(JOB_CATEGORIES || []).map(cat => {
            const val = typeof cat === 'string' ? cat : cat.value
            const lbl = typeof cat === 'string' ? cat : cat.label
            const Icon = categoryIcon(val)
            return (
              <button key={val} type="button" onClick={() => toggleCategory(val)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all duration-200 ${
                  filters.categories.includes(val)
                    ? 'bg-gradient-to-br from-[#d4963e] to-[#b86e2a] border-transparent text-white shadow-sm'
                    : 'bg-[#f6f7f9] dark:bg-white/[0.04] border-[#e6e8ec] dark:border-white/10 text-[#6b7280] hover:border-[#c8933a]/50 hover:text-[#c8933a]'
                }`}><Icon className="w-3.5 h-3.5" />{lbl}</button>
            )
          })}
        </div>
      </div>
      <div className="h-px bg-[#e6e8ec] dark:bg-white/8" />

      {/* Distance */}
      <div>
        <p className="text-sm font-bold text-[#6b7280] mb-3">Distance</p>
        <div className="flex gap-2 flex-wrap">
          {[5, 10, 25, 50, 100].map(d => (
            <button key={d} type="button" onClick={() => set('distance', d)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all duration-200 ${
                filters.distance === d
                  ? 'bg-gradient-to-br from-[#d4963e] to-[#b86e2a] border-transparent text-white'
                  : 'bg-[#f6f7f9] dark:bg-white/[0.04] border-[#e6e8ec] dark:border-white/10 text-[#6b7280] hover:border-[#c8933a]/50'
              }`}>{d} km</button>
          ))}
        </div>
      </div>
      <div className="h-px bg-[#e6e8ec] dark:bg-white/8" />

      {/* Max Wage */}
      <div>
        <p className="text-sm font-bold text-[#6b7280] mb-3">Max Wage / Day</p>
        <RangeSlider min={0} max={WAGE_MAX} value={filters.maxWage} onChange={v => set('maxWage', v)} />
      </div>

      {/* Workers-only filters */}
      {searchType === 'workers' && (
        <>
          <div className="h-px bg-[#e6e8ec] dark:bg-white/8" />
          <div>
            <p className="text-sm font-bold text-[#6b7280] mb-3">
              Skills {filters.skills.length > 0 && <span className="text-[#c8933a]">({filters.skills.length})</span>}
            </p>
            {filters.skills.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-3">
                {filters.skills.map(skill => (
                  <span key={skill}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#c8933a]/10 border border-[#c8933a]/20 text-xs font-semibold text-[#c8933a]">
                    {skill}
                    <button onClick={() => removeSkill(skill)} className="text-[#c8933a]/60 hover:text-red-500">
                      <CloseIcon className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto">
              {(SKILL_LIST || []).map(skill => {
                const selected = filters.skills.includes(skill)
                return (
                  <button key={skill} type="button"
                    onClick={() => selected ? removeSkill(skill) : addSkill(skill)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all duration-200 ${
                      selected
                        ? 'bg-gradient-to-br from-[#d4963e] to-[#b86e2a] border-transparent text-white shadow-sm'
                        : 'bg-[#f6f7f9] dark:bg-white/[0.04] border-[#e6e8ec] dark:border-white/10 text-[#6b7280] hover:border-[#c8933a]/50 hover:text-[#c8933a]'
                    }`}>{skill}</button>
                )
              })}
            </div>
          </div>
          <div className="h-px bg-[#e6e8ec] dark:bg-white/8" />

          <div>
            <p className="text-sm font-bold text-[#6b7280] mb-3">Minimum Rating</p>
            <StarRating value={filters.minRating} onChange={v => set('minRating', v)} />
          </div>
          <div className="h-px bg-[#e6e8ec] dark:bg-white/8" />

          <div>
            <p className="text-sm font-bold text-[#6b7280] mb-3">Availability</p>
            <ChipGroup
              options={[{ value: 'all', label: 'All' }, { value: 'available', label: 'Available Now' }]}
              selected={filters.availability}
              onToggle={v => set('availability', v)}
            />
          </div>
        </>
      )}

      {activeFilterCount > 0 && (
        <button type="button" onClick={clearFilters}
          className="w-full py-2.5 rounded-2xl border border-[#e6e8ec] dark:border-white/10 text-xs font-bold text-[#6b7280] hover:border-[#c8933a]/40 hover:text-[#c8933a] transition-all duration-200">
          Reset Filters
          <span className="ml-2 px-2 py-0.5 rounded-full bg-[#c8933a]/15 text-[#c8933a] text-[10px]">
            {activeFilterCount}
          </span>
        </button>
      )}
    </div>
  )


  return (
    <Page width="6xl">

      {/* ── HEADER ── */}
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }} className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h1 className="text-2xl font-black text-gray-900 dark:text-white">
              {searchType === 'jobs' ? 'Find Jobs' : 'Find Workers'}
            </h1>
            <p className="text-sm text-[#6b7280] mt-0.5">
              {loading ? 'Searching…' : `${results.length} result${results.length !== 1 ? 's' : ''} found`}
            </p>
          </div>

          {/* Tab switcher — unauthenticated only */}
          {!user && (
            <div className="flex gap-1 p-1 bg-white dark:bg-white/[0.04] rounded-2xl border border-[#e6e8ec] dark:border-white/10">
              {[{ val: 'jobs', label: 'Jobs', Icon: JobIcon }, { val: 'workers', label: 'Workers', Icon: WorkerIcon }].map(({ val, label, Icon }) => (
                <button key={val} onClick={() => setTabType(val)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all duration-300 ${
                    tabType === val
                      ? 'bg-gradient-to-br from-[#d4963e] to-[#b86e2a] text-white shadow-sm'
                      : 'text-[#6b7280] hover:text-[#c8933a]'
                  }`}><Icon className="w-4 h-4" />{label}</button>
              ))}
            </div>
          )}

          {/* Mobile filter toggle */}
          <button onClick={() => setSidebarOpen(p => !p)}
            className="lg:hidden flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white dark:bg-white/[0.04] border border-[#e6e8ec] dark:border-white/10 text-sm font-semibold text-gray-700 dark:text-gray-300">
            <FilterIcon className="w-4 h-4" />
            Filters
            {activeFilterCount > 0 && (
              <span className="w-5 h-5 rounded-full bg-[#c8933a] text-white text-[10px] font-black flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Keyword search */}
        <div className="relative max-w-xl">
          <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none">
            <SearchIcon className="w-4 h-4 text-[#94a3b8]" />
          </div>
          <input type="text" value={filters.keyword} onChange={e => set('keyword', e.target.value)}
            placeholder={searchType === 'jobs' ? 'Search jobs by title or description…' : 'Search workers by skill or category…'}
            className="w-full rounded-2xl bg-white dark:bg-white/[0.04] border border-[#e6e8ec] dark:border-white/10 pl-11 pr-10 py-3.5 text-base text-gray-800 dark:text-gray-200 placeholder:text-[#94a3b8] outline-none focus:border-[#c8933a]/60 focus:shadow-[0_0_0_3px_rgba(200,147,58,0.12)] transition-all duration-300" />
          {filters.keyword && (
            <button onClick={() => set('keyword', '')}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#c8933a] transition-colors duration-200">
              <CloseIcon className="w-4 h-4" />
            </button>
          )}
        </div>
      </motion.div>

      <div className="flex gap-6">
        {/* Desktop sidebar */}
        <div className="hidden lg:block w-72 flex-shrink-0 sticky top-[calc(var(--header-h)+1rem)] self-start max-h-[calc(var(--app-height)-var(--header-h)-2rem)] overflow-y-auto overscroll-contain rounded-3xl">
          {filterFields}
        </div>

        {/* Mobile sidebar drawer */}
        <AnimatePresence>
          {sidebarOpen && (
            <>
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                onClick={() => setSidebarOpen(false)}
                className="fixed inset-0 bg-black/40 z-[60] lg:hidden" />
              <motion.div
                initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="fixed right-0 top-0 bottom-0 w-[min(22rem,90vw)] bg-[#f6f7f9] dark:bg-[#0b0e14] z-[60] flex flex-col pt-safe lg:hidden">
                <div className="flex shrink-0 items-center justify-between px-4 py-3 border-b border-[#e6e8ec] dark:border-white/10">
                  <h3 className="text-lg font-black text-gray-900 dark:text-white">Filters</h3>
                  <button onClick={() => setSidebarOpen(false)}
                    className="h-12 px-4 gap-2 rounded-xl border border-[#e6e8ec] dark:border-white/10 flex items-center justify-center text-base font-semibold text-gray-700 dark:text-gray-200">
                    <CloseIcon className="w-4 h-4" />
                    Close
                  </button>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 pb-[calc(1rem+var(--safe-bottom))]">
                  {filterFields}
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* Results */}
        <div className="flex-1 min-w-0">
          <AnimatePresence>
            {error && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="flex items-center gap-3 bg-red-50 dark:bg-red-500/10 border border-red-200/70 dark:border-red-500/20 text-red-600 dark:text-red-400 px-4 py-3 rounded-2xl text-xs font-semibold mb-5">
                <ErrorIcon className="w-4 h-4 flex-shrink-0" />
                {error}
                <button onClick={() => fetchResults(filters, 1)} className="ml-auto underline">Retry</button>
              </motion.div>
            )}
          </AnimatePresence>

          {loading && page === 1 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {[...Array(6)].map((_, i) => <SkeletonCard key={i} />)}
            </div>
          ) : results.length === 0 ? (
            <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
              className="text-center py-20 bg-white dark:bg-white/[0.04] rounded-3xl border border-[#e6e8ec] dark:border-white/8">
              <SearchIcon className="w-10 h-10 mx-auto mb-3 text-[#c8933a]" />
              <p className="font-bold text-gray-700 dark:text-gray-300 text-lg mb-1">No results found</p>
              <p className="text-sm text-[#6b7280] mb-5">Try adjusting your filters or broadening your search.</p>
              <button onClick={clearFilters}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-br from-[#d4963e] to-[#b86e2a] text-white text-sm font-bold shadow-sm hover:shadow-md transition-all duration-300">
                Clear all filters
              </button>
            </motion.div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {results.map((item, i) => (
                  <motion.div key={item._id || i}
                    initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(i * 0.05, 0.3), duration: 0.4 }}>
                    {searchType === 'jobs'
                      ? <JobCard job={item} onApply={handleApply} />
                      : <WorkerCard worker={item} />
                    }
                  </motion.div>
                ))}
              </div>
              {hasMore && (
                <div className="flex justify-center mt-8">
                  <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                    onClick={loadMore} disabled={loading}
                    className="flex items-center gap-2 px-8 py-3.5 rounded-2xl border border-[#e6e8ec] dark:border-white/10 bg-white dark:bg-white/[0.04] text-sm font-bold text-gray-700 dark:text-gray-300 hover:border-[#c8933a]/50 hover:text-[#c8933a] transition-all duration-300 disabled:opacity-50">
                    {loading
                      ? <LoadingIcon className="animate-spin w-4 h-4" />
                      : <>Load more <ExpandIcon className="w-4 h-4" /></>
                    }
                  </motion.button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </Page>
  )
}

export default Search