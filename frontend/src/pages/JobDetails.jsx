// Purpose: One job, and everything that happens around it. The person who posted it gets the
// HirerPart, everyone else the WorkerPart, whatever they chose at home.
import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Trans, useTranslation } from 'react-i18next'
import { SAFE_VALUES } from '../i18n'
import { useAuth } from '../context/AuthContext'
import { applicationService, jobService, paymentService } from '../services'
import useLiveReload from '../hooks/useLiveReload'
import {
  dayText, durationText, isPlainTitle, jobAloud, jobDescription, jobTitle, payText, placeText, workLabel,
} from '../utils/words'
import Page from '../components/common/Page'
import Avatar from '../components/common/Avatar'
import BackButton from '../components/common/BackButton'
import ListenButton from '../components/common/ListenButton'
import { Problem, Waiting } from '../components/common/Notice'
import { JobStatus } from '../components/common/StatusBadge'
import HirerPart from '../components/job/HirerPart'
import WorkerPart from '../components/job/WorkerPart'
import { CalendarIcon, LocationIcon, PeopleIcon, TimeIcon, categoryIcon } from '../components/common/icons'

const Fact = ({ Icon, children }) => (
  <li className="flex items-start gap-3 text-base text-title">
    <Icon className="mt-0.5 h-5 w-5 flex-shrink-0 text-[#c8933a]" />
    <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
  </li>
)

/** Everything one person may know about the job, in as few requests as possible. */
async function loadAll(id, userId) {
  const { data: job } = await jobService.getJobById(id)
  if (!userId) return { job }
  if (job.hirerId._id === userId) {
    const [{ data: applications }, payments] = await Promise.all([
      applicationService.getJobApplications(id),
      job.status === 'completed' ? paymentService.getJobPayments(id) : { data: [] },
    ])
    return { job, isMine: true, applications, payments: Object.fromEntries(payments.data.map((p) => [p.applicationId, p])) }
  }
  const { data } = await applicationService.checkInteraction({ jobId: id })
  const application = data?.application || null
  const needsPayment = application?.status === 'accepted' && job.status === 'completed'
  const payment = needsPayment ? (await paymentService.getApplicationPayment(application._id)).data : null
  return { job, application, payment }
}

const JobDetails = () => {
  const { t } = useTranslation()
  const { id } = useParams()
  const { user } = useAuth()
  const userId = user?._id
  const [all, setAll] = useState(null)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    try {
      const next = await loadAll(id, userId)
      setAll(next)
      setError(null)
    } catch (problem) {
      setError(problem)
    }
  }, [id, userId])

  useEffect(() => { load() }, [load])
  useLiveReload(['newApplication', 'applicationWithdrawn', 'applicationStatusUpdate', 'jobCancelled', 'paymentLogged', 'paymentConfirmed'], load)

  // A failed refresh leaves what is already on the screen
  if (!all) {
    return (
      <Page width="3xl" title={t('jobs.work')}>
        <BackButton />
        {error ? <Problem onRetry={load} error={error} fallback="jobs.notLoaded" /> : <Waiting />}
      </Page>
    )
  }

  const { job, isMine, applications, payments, application, payment } = all
  const Picture = categoryIcon(job.category)
  const duration = durationText(job.duration)
  const title = jobTitle(job.title)
  const description = jobDescription(job)

  return (
    <Page width="3xl" title={title}>
      <BackButton />
      <article className="panel space-y-5">
        <div className="flex items-start gap-4">
          <span className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-2xl bg-[#c8933a]/15">
            <Picture className="h-9 w-9 text-brand" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-black leading-tight text-title [overflow-wrap:anywhere]">{title}</h1>
            {!isPlainTitle(job.title) && <p className="text-base text-soft">{workLabel(job.category)}</p>}
          </div>
        </div>
        <p className="text-2xl font-black text-brand">{payText(job.wage)}</p>
        <ul className="space-y-3">
          <Fact Icon={LocationIcon}>{placeText(job.location)}</Fact>
          <Fact Icon={CalendarIcon}>{dayText(job.startDate)}</Fact>
          {duration && <Fact Icon={TimeIcon}>{duration}</Fact>}
          <Fact Icon={PeopleIcon}>{t('jobs.people', { count: job.workersRequired })}</Fact>
        </ul>
        {description && <p className="whitespace-pre-line text-base text-title [overflow-wrap:anywhere]">{description}</p>}
        {!isMine && (
          <p className="flex items-center gap-3 text-base text-title">
            <Avatar person={job.hirerId} className="h-12 w-12 text-lg" />
            <span className="min-w-0 [overflow-wrap:anywhere]">
              <Trans i18nKey="jobs.from" values={{ name: job.hirerId.name }} components={{ b: <strong /> }} {...SAFE_VALUES} />
            </span>
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <JobStatus status={job.status} />
          <ListenButton text={[jobAloud(job), description].filter(Boolean).join('. ')} className="ml-auto" />
        </div>
      </article>

      {isMine
        ? <HirerPart job={job} applications={applications} payments={payments} reload={load} />
        : <WorkerPart job={job} application={application} payment={payment} reload={load} />}
    </Page>
  )
}

export default JobDetails
