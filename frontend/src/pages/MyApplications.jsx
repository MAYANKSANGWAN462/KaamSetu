// Purpose: My work: what I asked for, what I got, and the money. Also people who want to
// talk to me without a job.
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { applicationService, paymentService } from '../services'
import useLiveReload from '../hooks/useLiveReload'
import { makeConversationId } from '../utils/conversationId'
import { dayText, jobTitle, payText, placeText, rupees } from '../utils/words'
import Page from '../components/common/Page'
import Avatar from '../components/common/Avatar'
import { Nothing, Problem, Waiting } from '../components/common/Notice'
import { ApplicationStatus, JobStatus } from '../components/common/StatusBadge'
import GotMoney from '../components/job/GotMoney'
import { LocationIcon, MessageIcon, MoneyIcon, NextIcon, SearchIcon, categoryIcon } from '../components/common/icons'

/** Someone found me in the list of workers. There is no job, only a person. */
const Contact = ({ application }) => {
  const { t } = useTranslation()
  return (
    <li className="panel flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <Avatar person={application.hirerId} />
        <p className="min-w-0 text-lg font-bold text-title [overflow-wrap:anywhere]">{t('jobs.wantsToTalk', { name: application.hirerId.name })}</p>
      </div>
      <Link to={`/messages/${makeConversationId(application.workerId, application.hirerId._id)}`} className="btn btn-plain mt-auto">
        <MessageIcon className="h-5 w-5 text-brand" /> {t('common.talk')}
      </Link>
    </li>
  )
}

const Work = ({ application, payment, reload }) => {
  const { t } = useTranslation()
  const { jobId: job, hirerId: hirer, status } = application
  const Picture = categoryIcon(job.category)
  const got = status === 'accepted'
  return (
    <li className="panel flex flex-col gap-4">
      <div className="flex items-start gap-4">
        <Picture className="h-10 w-10 flex-shrink-0 text-[#c8933a]" />
        <div className="min-w-0">
          <h2 className="mb-0 text-lg font-bold leading-snug text-title [overflow-wrap:anywhere]">{jobTitle(job.title)}</h2>
          <p className="text-base text-soft">{payText(job.wage)} · {dayText(job.startDate)}</p>
          <p className="mt-1 flex items-start gap-2 text-base text-soft">
            <LocationIcon className="mt-1 h-4 w-4 flex-shrink-0 text-[#c8933a]" />
            <span className="min-w-0 [overflow-wrap:anywhere]">{placeText(job.location)}</span>
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {/* After "You got the work", the job says what happens now */}
        {got && ['in_progress', 'completed', 'cancelled'].includes(job.status)
          ? <JobStatus status={job.status} />
          : <ApplicationStatus status={status} />}
        {status === 'pending' && job.status !== 'open' && <JobStatus status={job.status} />}
      </div>
      {got && job.status === 'completed' && <GotMoney payment={payment} hirerName={hirer.name} onConfirmed={reload} />}
      <Link to={`/jobs/${job._id}`} className="btn btn-plain mt-auto">{t('jobs.seeWork')} <NextIcon className="h-5 w-5" /></Link>
    </li>
  )
}

const MyApplications = () => {
  const { t } = useTranslation()
  const [mine, setMine] = useState(null)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    try {
      const [applications, money] = await Promise.all([
        applicationService.getMyApplications(),
        paymentService.getMyPayments('worker'),
      ])
      setMine({
        applications: applications.data,
        payments: Object.fromEntries(money.data.map((payment) => [payment.applicationId, payment])),
        total: money.confirmedTotal,
      })
      setError(null)
    } catch (problem) {
      setError(problem)
    }
  }, [])

  useEffect(() => { load() }, [load])
  useLiveReload(['applicationStatusUpdate', 'hirerContact', 'paymentLogged', 'jobCancelled'], load)

  return (
    <Page width="4xl" title={t('common.myWork')}>
      <h1 className="mb-4 text-3xl font-black text-title">{t('common.myWork')}</h1>
      {!mine ? (error ? <Problem onRetry={load} error={error} fallback="jobs.myWorkNotLoaded" /> : <Waiting />) : (
        <>
          {mine.total > 0 && (
            <p className="panel mb-5 flex items-center gap-4">
              <MoneyIcon className="h-9 w-9 flex-shrink-0 text-[#c8933a]" />
              <span>
                <span className="block text-base text-soft">{t('payments.received')}</span>
                <span className="block text-2xl font-black text-title">{rupees(mine.total)}</span>
              </span>
            </p>
          )}
          {mine.applications.length ? (
            <ul className="grid gap-4 sm:grid-cols-2">
              {mine.applications.map((application) => (application.jobId
                ? <Work key={application._id} application={application} payment={mine.payments[application._id]} reload={load} />
                : <Contact key={application._id} application={application} />))}
            </ul>
          ) : (
            <Nothing Icon={SearchIcon} title={t('jobs.noWorkYet')} to="/jobs" action={t('common.findWork')}>{t('jobs.noWorkYetText')}</Nothing>
          )}
        </>
      )}
    </Page>
  )
}

export default MyApplications
