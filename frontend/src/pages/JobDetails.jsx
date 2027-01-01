// Purpose: One job, and everything that happens around it. The person who posted it gets the
// HirerPart, everyone else the WorkerPart, whatever they chose at home.
import { useParams } from 'react-router-dom'
import { Trans, useTranslation } from 'react-i18next'
import { SAFE_VALUES } from '../i18n'
import { useJob } from '../hooks/queries'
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

const JobDetails = () => {
  const { t } = useTranslation()
  const { id } = useParams()
  const { data: all, error, isFetching, refetch } = useJob(id)

  const isGone = error?.response?.status === 404 // deleted while it was open
  // Any other failed refresh leaves what is already on the screen
  if (!all || isGone) {
    return (
      <Page width="3xl" title={t('jobs.work')}>
        <BackButton />
        {error && !isFetching ? <Problem onRetry={refetch} error={error} fallback="jobs.notLoaded" /> : <Waiting />}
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
        ? <HirerPart job={job} applications={applications} payments={payments} reload={refetch} />
        : <WorkerPart job={job} application={application} payment={payment} reload={refetch} />}
    </Page>
  )
}

export default JobDetails
