// Purpose: The jobs I posted. Everything about one job happens on its own page.
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { jobService } from '../services'
import useLiveReload from '../hooks/useLiveReload'
import { dayText, jobTitle, payText } from '../utils/words'
import Page from '../components/common/Page'
import { Nothing, Problem, Waiting } from '../components/common/Notice'
import { JobStatus } from '../components/common/StatusBadge'
import { AddIcon, JobIcon, NextIcon, categoryIcon } from '../components/common/icons'

const MyJobs = () => {
  const { t } = useTranslation()
  const [jobs, setJobs] = useState(null)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    try {
      setJobs((await jobService.getMyJobs()).data)
      setError(null)
    } catch (problem) {
      setError(problem)
    }
  }, [])

  useEffect(() => { load() }, [load])
  useLiveReload(['newApplication', 'applicationWithdrawn'], load)

  return (
    <Page width="4xl" title={t('common.myJobs')}>
      <h1 className="mb-4 text-3xl font-black text-title">{t('common.myJobs')}</h1>
      {!jobs ? (error ? <Problem onRetry={load} error={error} fallback="jobs.myJobsNotLoaded" /> : <Waiting />) : !jobs.length ? (
        <Nothing Icon={JobIcon} title={t('jobs.noJobsYet')} to="/post-job" action={t('common.postJob')}>{t('jobs.noJobsYetText')}</Nothing>
      ) : (
        <>
          <Link to="/post-job" className="btn btn-main btn-big mb-5"><AddIcon className="h-5 w-5" /> {t('common.postJob')}</Link>
          <ul className="grid gap-4 sm:grid-cols-2">
            {jobs.map((job) => {
              const Picture = categoryIcon(job.category)
              return (
                <li key={job._id} className="panel flex flex-col gap-4">
                  <div className="flex items-start gap-4">
                    <Picture className="h-10 w-10 flex-shrink-0 text-[#c8933a]" />
                    <div className="min-w-0">
                      <h2 className="mb-0 text-lg font-bold leading-snug text-title [overflow-wrap:anywhere]">{jobTitle(job.title)}</h2>
                      <p className="text-base text-soft">{payText(job.wage)} · {dayText(job.startDate)}</p>
                    </div>
                  </div>
                  <div><JobStatus status={job.status} /></div>
                  {job.applicationCount > 0 && <p className="text-base font-semibold text-title">{t('jobs.askedForIt', { count: job.applicationCount })}</p>}
                  <Link to={`/jobs/${job._id}`} className="btn btn-plain mt-auto">{t('jobs.seeJob')} <NextIcon className="h-5 w-5" /></Link>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </Page>
  )
}

export default MyJobs
