// Purpose: The job page for the person who posted it: the next step, who wants the work, and
// changing or closing the job.
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { jobService } from '../../services'
import { errorText } from '../../utils/errors'
import AskBox from '../common/AskBox'
import { Nothing } from '../common/Notice'
import { DoneIcon, EditIcon, LoadingIcon, PeopleIcon, ReopenIcon, StartIcon } from '../common/icons'
import Applicant from './Applicant'

const ORDER = ['accepted', 'pending', 'abandoned', 'rejected', 'withdrawn']

const HirerPart = ({ job, applications, payments, reload }) => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [busy, setBusy] = useState('')
  const [asking, setAsking] = useState('')
  const taken = applications.filter((a) => a.status === 'accepted').length
  const isOver = job.status === 'completed' || job.status === 'cancelled'

  const move = async (status, done) => {
    setBusy(status)
    try {
      await jobService.setStatus(job._id, status)
      toast.success(done)
      setAsking('')
    } catch (error) {
      toast.error(errorText(error))
    }
    await reload()
    setBusy('')
  }

  const remove = async () => {
    setBusy('delete')
    try {
      await jobService.deleteJob(job._id)
      toast.success(t('jobs.deleted'))
      navigate('/my-jobs', { replace: true })
    } catch (error) {
      toast.error(errorText(error))
      setBusy('')
      setAsking('')
    }
  }

  const spinner = (name, Icon) => (busy === name ? <LoadingIcon className="h-5 w-5 animate-spin" /> : <Icon className="h-5 w-5" />)
  const rows = [...applications].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status))

  return (
    <div className="mt-5 space-y-6">
      {['open', 'filled'].includes(job.status) && taken > 0 && (
        <section className="panel space-y-3">
          <p className="text-lg font-bold text-title">
            {taken >= job.workersRequired ? t('jobs.haveAll') : t('jobs.haveSome', { taken, needed: job.workersRequired })}
          </p>
          {taken < job.workersRequired && <p className="text-base text-soft">{t('jobs.startOrWait')}</p>}
          <button type="button" disabled={Boolean(busy)} onClick={() => move('in_progress', t('jobs.started'))} className="btn btn-main btn-big">
            {spinner('in_progress', StartIcon)} {t('jobs.start')}
          </button>
        </section>
      )}
      {job.status === 'filled' && taken === 0 && (
        <section className="panel space-y-2">
          <p className="text-lg font-bold text-title">{t('jobs.workerLeft')}</p>
          <p className="text-base text-soft">{t('jobs.workerLeftNote')}</p>
        </section>
      )}
      {job.status === 'in_progress' && (
        <section className="panel space-y-3">
          <p className="text-lg font-bold text-title">{t('jobs.goingOn')}</p>
          {asking === 'completed' ? (
            <AskBox calm question={t('jobs.finishAsk')} note={t('jobs.finishNote')} yes={t('jobs.finishYes')} busy={busy === 'completed'} onNo={() => setAsking('')} onYes={() => move('completed', t('jobs.finishedPayNow'))} />
          ) : (
            <button type="button" onClick={() => setAsking('completed')} className="btn btn-main btn-big"><DoneIcon className="h-5 w-5" /> {t('jobs.finish')}</button>
          )}
        </section>
      )}
      {job.status === 'cancelled' && (
        <button type="button" disabled={Boolean(busy)} onClick={() => move('open', t('jobs.openAgain'))} className="btn btn-main btn-big">
          {spinner('open', ReopenIcon)} {t('jobs.reopen')}
        </button>
      )}

      <section>
        <h2>{t('jobs.whoWants')}</h2>
        {rows.length ? (
          <ul className="space-y-4">
            {rows.map((application) => (
              <Applicant
                key={application._id}
                application={application}
                job={job}
                payment={payments[application._id]}
                canAccept={!isOver && taken < job.workersRequired}
                reload={reload}
              />
            ))}
          </ul>
        ) : (
          <Nothing Icon={PeopleIcon} title={t('jobs.nobodyYet')} {...(job.status === 'open' ? { to: '/workers', action: t('jobs.findYourself') } : {})}>
            {job.status === 'open' ? t('jobs.nobodyYetNote') : ''}
          </Nothing>
        )}
      </section>

      {job.status !== 'completed' && (
        <section className="space-y-3">
          {job.status === 'open' && (
            <Link to={`/jobs/${job._id}/edit`} className="btn btn-plain w-full"><EditIcon className="h-5 w-5 text-brand" /> {t('jobs.changeJob')}</Link>
          )}
          {job.status !== 'cancelled' && (
            asking === 'cancelled' ? (
              <AskBox question={t('jobs.closeAsk')} note={t('jobs.closeNote')} yes={t('jobs.closeYes')} busy={busy === 'cancelled'} onNo={() => setAsking('')} onYes={() => move('cancelled', t('jobs.closed'))} />
            ) : (
              <button type="button" onClick={() => setAsking('cancelled')} className="btn btn-plain w-full">{t('jobs.closeJob')}</button>
            )
          )}
          {taken === 0 && (
            asking === 'delete' ? (
              <AskBox question={t('jobs.deleteAsk')} note={t('jobs.deleteNote')} yes={t('jobs.deleteYes')} busy={busy === 'delete'} onNo={() => setAsking('')} onYes={remove} />
            ) : (
              <button type="button" onClick={() => setAsking('delete')} className="btn btn-plain w-full text-red-700 dark:text-red-300">{t('jobs.deleteJob')}</button>
            )
          )}
        </section>
      )}
    </div>
  )
}

export default HirerPart
