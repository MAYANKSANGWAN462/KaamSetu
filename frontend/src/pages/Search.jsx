// Purpose: The two lists: work (/jobs) and workers (/workers). What is chosen stays in the
// address, so Back from a job finds the same list again.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { jobService, workerService } from '../services'
import usePlace from '../hooks/usePlace'
import { SORT_OPTIONS } from '../utils/constants'
import { errorText } from '../utils/errors'
import { workLabel } from '../utils/words'
import Page from '../components/common/Page'
import PlaceBar from '../components/common/PlaceBar'
import { Nothing, Problem, Waiting } from '../components/common/Notice'
import WorkPicker from '../components/form/WorkPicker'
import JobCard from '../components/job/JobCard'
import WorkerCard from '../components/worker/WorkerCard'
import { ExpandIcon, FilterIcon, SearchIcon, categoryIcon } from '../components/common/icons'

const KINDS = {
  jobs: {
    title: 'Find work',
    what: 'Work',
    search: (query) => jobService.getJobs(query).then(({ data, jobs }) => ({ rows: jobs, total: data.data.pagination.total })),
    row: (job) => <JobCard key={job._id} job={job} />,
    words: 'Words in the job',
    none: 'There is no work here right now',
    sorts: SORT_OPTIONS.filter((option) => option.value !== 'rating'),
  },
  workers: {
    title: 'Find a worker',
    what: 'Workers',
    search: (query) => workerService.getWorkers(query).then(({ data, workers }) => ({ rows: workers, total: data.data.pagination.total })),
    row: (worker) => <WorkerCard key={worker._id} worker={worker} />,
    words: 'What the worker can do',
    none: 'There are no workers here right now',
    sorts: SORT_OPTIONS,
  },
}

const DISTANCES = [5, 10, 25, 50, 200]
const PAGE_SIZE = 12

const Search = ({ kind }) => {
  const { title, what, search, row, words, none, sorts } = KINDS[kind]
  const [params, setParams] = useSearchParams()
  const placeState = usePlace()
  const { place } = placeState
  const [picking, setPicking] = useState(false)
  const [more, setMore] = useState(false)
  const [typed, setTyped] = useState(params.get('q') || '')
  const [list, setList] = useState({ rows: [], total: 0, page: 1, elsewhere: '' })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const latest = useRef(0)

  // Older links say "sortBy", and carry the city as "location"
  const category = params.get('category') || ''
  const q = params.get('q') || ''
  const radius = Number(params.get('radius')) || 50
  const sort = params.get('sort') || params.get('sortBy') || 'distance'
  const oldCity = params.get('location') || ''

  const change = (values) =>
    setParams((before) => {
      const after = new URLSearchParams(before)
      for (const [name, value] of Object.entries(values)) {
        if (value) after.set(name, value)
        else after.delete(name)
      }
      return after
    }, { replace: true })

  useEffect(() => {
    if (!oldCity) return
    placeState.pickCity(oldCity)
    change({ location: '' })
  }, [oldCity]) // eslint-disable-line react-hooks/exhaustive-deps

  const load = useCallback(async (page, elsewhereBefore = '') => {
    const turn = (latest.current += 1)
    setLoading(true)
    setError('')
    const query = {
      category,
      sort,
      page,
      limit: PAGE_SIZE,
      [kind === 'jobs' ? 'q' : 'skill']: q,
    }
    const here = !place || elsewhereBefore
      ? {}
      : place.city ? { city: place.city } : { lat: place.lat, lng: place.lng, radiusKm: radius }
    try {
      let found = await search({ ...query, ...here })
      let elsewhere = elsewhereBefore
      // Never an empty screen while there is something in another place
      if (page === 1 && found.total === 0 && place) {
        found = await search(query)
        if (found.total) elsewhere = place.city || 'your place'
      }
      if (turn !== latest.current) return
      setList((before) => ({ ...found, page, elsewhere, rows: page === 1 ? found.rows : [...before.rows, ...found.rows] }))
    } catch (problem) {
      if (turn === latest.current) setError(errorText(problem, 'The list did not load.'))
    } finally {
      if (turn === latest.current) setLoading(false)
    }
  }, [kind, search, category, q, sort, radius, place])

  useEffect(() => { load(1) }, [load])

  const Picture = categoryIcon(category)
  const isFiltered = Boolean(category || q)

  return (
    <Page width="6xl">
      <h1 className="mb-4 text-3xl font-black text-title">{title}</h1>

      <div className="space-y-3">
        <PlaceBar what={what} {...placeState} />

        <section className="panel">
          <div className="grid gap-3 sm:grid-cols-2">
            <button type="button" aria-expanded={picking} onClick={() => setPicking(!picking)} className="choice">
              {category ? <Picture className="h-7 w-7 flex-shrink-0 text-[#c8933a]" /> : <SearchIcon className="h-6 w-6 flex-shrink-0 text-[#c8933a]" />}
              <span className="flex-1">{category ? workLabel(category) : 'All kinds of work'}</span>
              <ExpandIcon className={`h-4 w-4 flex-shrink-0 ${picking ? 'rotate-180' : ''}`} />
            </button>
            <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="choice">
              <FilterIcon className="h-6 w-6 flex-shrink-0 text-[#c8933a]" />
              <span className="flex-1">More choices</span>
              <ExpandIcon className={`h-4 w-4 flex-shrink-0 ${more ? 'rotate-180' : ''}`} />
            </button>
          </div>

          {picking && (
            <div className="mt-4 space-y-3 border-t border-gray-200 pt-4 dark:border-white/10">
              <button type="button" aria-pressed={!category} onClick={() => { change({ category: '' }); setPicking(false) }} className="choice w-full">
                All kinds of work
              </button>
              <WorkPicker value={category} onChange={(value) => { change({ category: value }); setPicking(false) }} />
            </div>
          )}

          {place?.lat !== undefined && (
            <div className="mt-4" role="group" aria-label="How far">
              <p className="field-label">How far?</p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {DISTANCES.map((km) => (
                  <button key={km} type="button" aria-pressed={radius === km} onClick={() => change({ radius: km })} className="choice min-h-12 justify-center px-1">
                    {km} km
                  </button>
                ))}
              </div>
            </div>
          )}

          {more && (
            <div className="mt-4 space-y-4 border-t border-gray-200 pt-4 dark:border-white/10">
              <form onSubmit={(e) => { e.preventDefault(); change({ q: typed.trim() }) }}>
                <label htmlFor="words" className="field-label">{words}</label>
                <div className="flex gap-2">
                  <input id="words" value={typed} onChange={(e) => setTyped(e.target.value)} className="field min-w-0 flex-1" />
                  <button type="submit" className="btn btn-plain">Search</button>
                </div>
              </form>
              <div role="group" aria-label="Which first">
                <p className="field-label">Which first?</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {sorts.map((option) => (
                    <button key={option.value} type="button" aria-pressed={sort === option.value} onClick={() => change({ sort: option.value, sortBy: '' })} className="choice min-h-12 justify-center text-center">
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      <div className="mt-6" aria-live="polite">
        {list.elsewhere && !loading && !error && (
          <p className="mb-4 rounded-2xl bg-amber-100 px-4 py-3 text-base font-semibold text-amber-900 dark:bg-amber-500/15 dark:text-amber-100">
            No {what.toLowerCase()} in {list.elsewhere} today. Here {kind === 'jobs' ? 'is' : 'are'} {what.toLowerCase()} in other places.
          </p>
        )}
        {error ? (
          <Problem onRetry={() => load(1)}>{error}</Problem>
        ) : loading && list.page === 1 && !list.rows.length ? (
          <Waiting>Looking…</Waiting>
        ) : !list.rows.length && !loading ? (
          <div className="space-y-3">
            <Nothing Icon={SearchIcon} title={none}>Please look again tomorrow, or choose another kind of work.</Nothing>
            {isFiltered && (
              <button type="button" onClick={() => { setTyped(''); change({ category: '', q: '' }) }} className="btn btn-main btn-big">Show all kinds of work</button>
            )}
          </div>
        ) : (
          <>
            <ul className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 ${loading ? 'opacity-60' : ''}`}>{list.rows.map(row)}</ul>
            {list.rows.length < list.total && (
              <button type="button" disabled={loading} onClick={() => load(list.page + 1, list.elsewhere)} className="btn btn-plain btn-big mt-5">
                {loading ? 'Please wait…' : 'Show more'}
              </button>
            )}
          </>
        )}
      </div>
    </Page>
  )
}

export default Search
