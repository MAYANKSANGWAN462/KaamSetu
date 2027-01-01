// Purpose: One person who wants the work, for the hirer: who they are, and the next step.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { applicationService } from '../../services'
import { makeConversationId } from '../../utils/conversationId'
import { errorText } from '../../utils/errors'
import { payText, workLabel } from '../../utils/words'
import AskBox from '../common/AskBox'
import Avatar from '../common/Avatar'
import { ApplicationStatus } from '../common/StatusBadge'
import { DoneIcon, LoadingIcon, MessageIcon, PhoneIcon, StarIcon } from '../common/icons'
import ReviewForm from '../reviews/ReviewForm'
import PayWorker from './PayWorker'

const Applicant = ({ application, job, payment, canAccept, reload }) => {
  const { t } = useTranslation()
  const { _id, status, workerId: worker, workerProfile: profile, hirerId, isRated } = application
  const [busy, setBusy] = useState('')
  const [asking, setAsking] = useState(false)
  const took = status === 'accepted'
  const finished = job.status === 'completed'
  const isPaid = payment && payment.status !== 'pending_online'

  const answer = async (next, done) => {
    setBusy(next)
    try {
      await applicationService.updateApplication(_id, next)
      toast.success(done)
      setAsking(false)
    } catch (error) {
      toast.error(errorText(error))
    }
    await reload()
    setBusy('')
  }

  return (
    <li className="panel space-y-4">
      <div className="flex items-start gap-4">
        <Avatar person={worker} />
        <div className="min-w-0 flex-1">
          <p className="text-lg font-bold text-title [overflow-wrap:anywhere]">{worker.name}</p>
          {profile && (
            <p className="text-base text-soft">
              {[profile.category && workLabel(profile.category), profile.wage?.amount > 0 && payText(profile.wage)].filter(Boolean).join(', ')}
            </p>
          )}
          {profile?.rating?.count > 0 && (
            <p className="flex items-center gap-2 text-base text-soft">
              <StarIcon className="h-4 w-4 text-[#c8933a]" /> {t('workers.ofFiveStars', { stars: profile.rating.avg })}
            </p>
          )}
          <div className="mt-2"><ApplicationStatus status={status} forHirer /></div>
        </div>
      </div>

      {status === 'pending' && canAccept && (
        <div className="grid grid-cols-2 gap-3">
          <button type="button" disabled={Boolean(busy)} onClick={() => answer('rejected', t('common.saved'))} className="btn btn-plain">
            {busy === 'rejected' && <LoadingIcon className="h-5 w-5 animate-spin" />}
            {t('jobs.no')}
          </button>
          <button type="button" disabled={Boolean(busy)} onClick={() => answer('accepted', t('jobs.hasTheWork', { name: worker.name }))} className="btn btn-main">
            {busy === 'accepted' ? <LoadingIcon className="h-5 w-5 animate-spin" /> : <DoneIcon className="h-5 w-5" />}
            {t('jobs.yesTake')}
          </button>
        </div>
      )}

      {finished && took && <PayWorker application={application} payment={payment} wage={job.wage} onPaid={reload} />}
      {finished && took && isPaid && !isRated && <ReviewForm workerId={worker._id} workerName={worker.name} jobId={job._id} onDone={reload} />}

      <div className="flex flex-wrap gap-3">
        <Link to={`/messages/${makeConversationId(hirerId, worker._id)}`} className="btn btn-plain flex-1">
          <MessageIcon className="h-5 w-5 text-brand" /> {t('common.talk')}
        </Link>
        {worker.phone && (
          <a href={`tel:${worker.phone}`} className="btn btn-plain flex-1"><PhoneIcon className="h-5 w-5 text-brand" /> {t('common.call')}</a>
        )}
        {profile && <Link to={`/worker/${worker._id}`} className="btn btn-plain flex-1">{t('common.seeDetails')}</Link>}
      </div>

      {took && job.status === 'in_progress' && (
        asking ? (
          <AskBox
            question={t('jobs.didTheyLeave', { name: worker.name })}
            note={t('jobs.didTheyLeaveNote')}
            yes={t('jobs.yesTheyLeft')}
            busy={busy === 'abandoned'}
            onNo={() => setAsking(false)}
            onYes={() => answer('abandoned', t('common.saved'))}
          />
        ) : (
          <button type="button" onClick={() => setAsking(true)} className="btn btn-plain w-full">{t('jobs.theyLeft')}</button>
        )
      )}
    </li>
  )
}

export default Applicant
