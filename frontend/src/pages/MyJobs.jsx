// Purpose: The jobs I posted. Everything about one job happens on its own page.
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { jobService } from '../services'
import useLiveReload from '../hooks/useLiveReload'
import { errorText } from '../utils/errors'
import { dayText, payText } from '../utils/words'
import Page from '../components/common/Page'
import { Nothing, Problem, Waiting } from '../components/common/Notice'
import { JobStatus } from '../components/common/StatusBadge'
import { AddIcon, JobIcon, NextIcon, categoryIcon } from '../components/common/icons'

const asking = (count) => (count === 1 ? 'One person asked for this work' : `${count} people asked for this work`)

const MyJobs = () => {
  const [jobs, setJobs] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      setJobs((await jobService.getMyJobs()).data)
      setError('')
    } catch (problem) {
      setError(errorText(problem, 'Your jobs did not load.'))
    }
  }, [])

  useEffect(() => { load() }, [load])
  useLiveReload(['newApplication', 'applicationWithdrawn'], load)

  return (
    <Page width="4xl">
      <h1 className="mb-4 text-3xl font-black text-title">My jobs</h1>
      {!jobs ? (error ? <Problem onRetry={load}>{error}</Problem> : <Waiting />) : !jobs.length ? (
        <Nothing Icon={JobIcon} title="You have no jobs yet" to="/post-job" action="Post a job">Say what work you have. People near you will see it.</Nothing>
      ) : (
        <>
          <Link to="/post-job" className="btn btn-main btn-big mb-5"><AddIcon className="h-5 w-5" /> Post a job</Link>
          <ul className="grid gap-4 sm:grid-cols-2">
            {jobs.map((job) => {
              const Picture = categoryIcon(job.category)
              return (
                <li key={job._id} className="panel flex flex-col gap-4">
                  <div className="flex items-start gap-4">
                    <Picture className="h-10 w-10 flex-shrink-0 text-[#c8933a]" />
                    <div className="min-w-0">
                      <h2 className="mb-0 text-lg font-bold leading-snug text-title [overflow-wrap:anywhere]">{job.title}</h2>
                      <p className="text-base text-soft">{payText(job.wage)}, {dayText(job.startDate).toLowerCase()}</p>
                    </div>
                  </div>
                  <div><JobStatus status={job.status} /></div>
                  {job.applicationCount > 0 && <p className="text-base font-semibold text-title">{asking(job.applicationCount)}</p>}
                  <Link to={`/jobs/${job._id}`} className="btn btn-plain mt-auto">See this job <NextIcon className="h-5 w-5" /></Link>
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
