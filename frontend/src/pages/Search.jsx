// Purpose: The two lists: work (/jobs) and workers (/workers). What is chosen stays in the
// address, so Back from a job finds the same list again.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { jobService, workerService } from '../services'
import usePlace from '../hooks/usePlace'
import { cityLabel, citySpellings } from '../utils/cities'
import { SORTS } from '../utils/constants'
import { skillValue } from '../utils/skills'
import { workLabel } from '../utils/words'
import Page from '../components/common/Page'
import PlaceBar from '../components/common/PlaceBar'
import { Nothing, Problem, Waiting } from '../components/common/Notice'
import WorkPicker from '../components/form/WorkPicker'
import WorkSearch from '../components/form/WorkSearch'
import JobCard from '../components/job/JobCard'
import WorkerCard from '../components/worker/WorkerCard'
import { ExpandIcon, FilterIcon, SearchIcon, categoryIcon } from '../components/common/icons'

const KINDS = {
  jobs: {
    title: 'common.findWork',
    search: (query) => jobService.getJobs(query).then(({ data, jobs }) => ({ rows: jobs, total: data.data.pagination.total })),
    row: (job) => <JobCard key={job._id} job={job} />,
    words: 'jobs.whichWork',
    none: 'jobs.none',
    sorts: SORTS.filter((sort) => sort !== 'rating'),
  },
  workers: {
    title: 'common.findWorker',
    search: (query) => workerService.getWorkers(query).then(({ data, workers }) => ({ rows: workers, total: data.data.pagination.total })),
    row: (worker) => <WorkerCard key={worker._id} worker={worker} />,
    words: 'workers.whichWork',
    none: 'workers.none',
    sorts: SORTS,
  },
}

const SORT_WORDS = { distance: 'common.nearest', wage: 'common.mostPay', rating: 'common.bestStars', recent: 'common.newest' }
const DISTANCES = [5, 10, 25, 50, 200]
const PAGE_SIZE = 12

const Search = ({ kind }) => {
  const { t } = useTranslation()
  const { title, search, row, words, none, sorts } = KINDS[kind]
  const [params, setParams] = useSearchParams()
  const placeState = usePlace()
  const { place } = placeState
  const [picking, setPicking] = useState(false)
  const [more, setMore] = useState(false)
  const [typed, setTyped] = useState(params.get('q') || '')
  const [list, setList] = useState({ rows: [], total: 0, page: 1, elsewhere: null })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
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

  // A kind of work and free words answer the same question, so only one of them counts
  const pickWork = (value) => {
    setTyped('')
    change({ category: value, q: '' })
    setPicking(false)
  }

  useEffect(() => {
    if (!oldCity) return
    placeState.pickCity(oldCity)
    change({ location: '' })
  }, [oldCity]) // eslint-disable-line react-hooks/exhaustive-deps

  const load = useCallback(async (page, elsewhereBefore = null) => {
    const turn = (latest.current += 1)
    setLoading(true)
    setError(null)
    const query = {
      category,
      sort,
      page,
      limit: PAGE_SIZE,
      [kind === 'jobs' ? 'q' : 'skill']: kind === 'jobs' ? q : skillValue(q),
    }
    try {
      const here = !place || elsewhereBefore
        ? {}
        : place.city
          ? { city: await citySpellings(place.city) }
          : { lat: place.lat, lng: place.lng, radiusKm: radius }
      let found = await search({ ...query, ...here })
      let elsewhere = elsewhereBefore
      // Never an empty screen while there is something in another place
      if (page === 1 && found.total === 0 && place) {
        found = await search(query)
        if (found.total) elsewhere = place
      }
      if (turn !== latest.current) return
      setList((before) => ({ ...found, page, elsewhere, rows: page === 1 ? found.rows : [...before.rows, ...found.rows] }))
    } catch (problem) {
      if (turn === latest.current) setError(problem)
    } finally {
      if (turn === latest.current) setLoading(false)
    }
  }, [kind, search, category, q, sort, radius, place])

  useEffect(() => { load(1) }, [load])

  const Picture = categoryIcon(category)
  const isFiltered = Boolean(category || q)

  return (
    <Page width="6xl" title={t(title)}>
      <h1 className="mb-4 text-3xl font-black text-title">{t(title)}</h1>

      <div className="space-y-3">
        <PlaceBar kind={kind} {...placeState} />

        <section className="panel">
          <div className="mb-4">
            <WorkSearch id="words" label={t(words)} value={typed} onChange={setTyped} onPick={pickWork} onWords={(text) => change({ q: text, category: '' })} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <button type="button" aria-expanded={picking} onClick={() => setPicking(!picking)} className="choice">
              {category ? <Picture className="h-7 w-7 flex-shrink-0 text-[#c8933a]" /> : <SearchIcon className="h-6 w-6 flex-shrink-0 text-[#c8933a]" />}
              <span className="flex-1">{category ? workLabel(category) : t('jobs.allKinds')}</span>
              <ExpandIcon className={`h-4 w-4 flex-shrink-0 ${picking ? 'rotate-180' : ''}`} />
            </button>
            <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="choice">
              <FilterIcon className="h-6 w-6 flex-shrink-0 text-[#c8933a]" />
              <span className="flex-1">{t('common.moreChoices')}</span>
              <ExpandIcon className={`h-4 w-4 flex-shrink-0 ${more ? 'rotate-180' : ''}`} />
            </button>
          </div>

          {picking && (
            <div className="mt-4 space-y-3 border-t border-gray-200 pt-4 dark:border-white/10">
              <button type="button" aria-pressed={!category} onClick={() => pickWork('')} className="choice w-full">
                {t('jobs.allKinds')}
              </button>
              <WorkPicker canSearch={false} value={category} onChange={pickWork} />
            </div>
          )}

          {place?.lat !== undefined && (
            <div className="mt-4" role="group" aria-label={t('common.howFar')}>
              <p className="field-label">{t('common.howFar')}</p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {DISTANCES.map((km) => (
                  <button key={km} type="button" aria-pressed={radius === km} onClick={() => change({ radius: km })} className="choice min-h-12 justify-center px-1">
                    {t('common.km', { km })}
                  </button>
                ))}
              </div>
            </div>
          )}

          {more && (
            <div className="mt-4 space-y-4 border-t border-gray-200 pt-4 dark:border-white/10">
              <div role="group" aria-label={t('common.whichFirst')}>
                <p className="field-label">{t('common.whichFirst')}</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {sorts.map((value) => (
                    <button key={value} type="button" aria-pressed={sort === value} onClick={() => change({ sort: value, sortBy: '' })} className="choice min-h-12 justify-center text-center">
                      {t(SORT_WORDS[value])}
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
            {list.elsewhere.city
              ? t(`${kind}.elsewhereCity`, { city: cityLabel(list.elsewhere.city) })
              : t(`${kind}.elsewhere`)}
          </p>
        )}
        {error ? (
          <Problem onRetry={() => load(1)} error={error} fallback="common.listNotLoaded" />
        ) : loading && list.page === 1 && !list.rows.length ? (
          <Waiting>{t('common.looking')}</Waiting>
        ) : !list.rows.length && !loading ? (
          <div className="space-y-3">
            <Nothing Icon={SearchIcon} title={t(none)}>{t('common.lookTomorrow')}</Nothing>
            {isFiltered && (
              <button type="button" onClick={() => { setTyped(''); change({ category: '', q: '' }) }} className="btn btn-main btn-big">{t('jobs.showAllKinds')}</button>
            )}
          </div>
        ) : (
          <>
            <ul className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 ${loading ? 'opacity-60' : ''}`}>{list.rows.map(row)}</ul>
            {list.rows.length < list.total && (
              <button type="button" disabled={loading} onClick={() => load(list.page + 1, list.elsewhere)} className="btn btn-plain btn-big mt-5">
                {loading ? t('common.pleaseWait') : t('common.showMore')}
              </button>
            )}
          </>
        )}
      </div>
    </Page>
  )
}

export default Search
