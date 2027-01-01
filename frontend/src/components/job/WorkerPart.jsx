// Purpose: The job page for everyone else: ask for the work, talk to the hirer, answer about
// the money, or leave.
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../../context/AuthContext'
import { applicationService } from '../../services'
import { loginPath } from '../../utils/afterLogin'
import { makeConversationId } from '../../utils/conversationId'
import { errorText } from '../../utils/errors'
import AskBox from '../common/AskBox'
import { ApplicationStatus } from '../common/StatusBadge'
import { AgreementIcon, LoadingIcon, MessageIcon, PhoneIcon } from '../common/icons'
import GotMoney from './GotMoney'

const NEXT = {
  pending: (name) => `${name} will see that you want this work. You can already talk.`,
  accepted: (name) => `Talk to ${name} about the day and the place.`,
  rejected: () => 'This time another person got it. Look for other work.',
  withdrawn: () => 'You said that you do not want this work.',
  abandoned: () => 'You are not part of this work any more.',
}

const WorkerPart = ({ job, application, payment, reload }) => {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const hirer = job.hirerId
  const name = hirer.name
  const status = application?.status

  const apply = async () => {
    if (!user) return navigate(loginPath(pathname))
    setBusy(true)
    try {
      await applicationService.applyForJob(job._id)
      toast.success(`${name} knows that you want this work`)
    } catch (error) {
      toast.error(errorText(error))
    }
    await reload()
    return setBusy(false)
  }

  const leave = async () => {
    setBusy(true)
    try {
      await applicationService.withdrawApplication(application._id)
      toast.success(`${name} is told`)
      setAsking(false)
    } catch (error) {
      toast.error(errorText(error))
    }
    await reload()
    setBusy(false)
  }

  if (!status) {
    return job.status === 'open' ? (
      // Stays above the tab bar while the person reads
      <button type="button" onClick={apply} disabled={busy} className="btn btn-main btn-big sticky bottom-[calc(var(--tabbar-space)+1.75rem)] z-10 mt-5 md:bottom-4">
        {busy ? <LoadingIcon className="h-5 w-5 animate-spin" /> : <AgreementIcon className="h-6 w-6" />}
        I want this work
      </button>
    ) : (
      <div className="panel mt-5 space-y-3 text-center">
        <p className="text-lg font-bold text-title">This work is not free any more.</p>
        <Link to="/jobs" className="btn btn-main btn-big">Find other work</Link>
      </div>
    )
  }

  const isOver = ['completed', 'cancelled'].includes(job.status)
  const canLeave = (status === 'pending' || status === 'accepted') && !isOver

  return (
    <section className="panel mt-5 space-y-4">
      <ApplicationStatus status={status} />
      {status === 'accepted' && job.status === 'completed'
        ? <GotMoney payment={payment} hirerName={name} onConfirmed={reload} />
        : <p className="text-base text-title">{job.status === 'cancelled' ? `${name} closed this job.` : NEXT[status](name)}</p>}
      <div className="flex flex-wrap gap-3">
        <Link to={`/messages/${makeConversationId(user._id, hirer._id)}`} className="btn btn-main flex-1 whitespace-nowrap">
          <MessageIcon className="h-5 w-5" /> Talk to {name.split(' ')[0]}
        </Link>
        {hirer.phone && <a href={`tel:${hirer.phone}`} className="btn btn-plain flex-1"><PhoneIcon className="h-5 w-5 text-brand" /> Call</a>}
      </div>
      {canLeave && (
        asking ? (
          <AskBox question="You do not want this work?" note={`${name} is told. You cannot ask for this work again.`} yes="Yes, I do not want it" busy={busy} onNo={() => setAsking(false)} onYes={leave} />
        ) : (
          <button type="button" onClick={() => setAsking(true)} className="btn btn-plain w-full">I do not want this work</button>
        )
      )}
    </section>
  )
}

export default WorkerPart
