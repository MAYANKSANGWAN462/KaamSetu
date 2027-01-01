// Purpose: The job page for the person who posted it: the next step, who wants the work, and
// changing or closing the job.
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { jobService } from '../../services'
import { errorText } from '../../utils/errors'
import AskBox from '../common/AskBox'
import { Nothing } from '../common/Notice'
import { DoneIcon, EditIcon, LoadingIcon, PeopleIcon, ReopenIcon, StartIcon } from '../common/icons'
import Applicant from './Applicant'

const ORDER = ['accepted', 'pending', 'abandoned', 'rejected', 'withdrawn']

const HirerPart = ({ job, applications, payments, reload }) => {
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
      toast.success('The job is deleted')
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
            {taken >= job.workersRequired ? 'You have your workers.' : `You have ${taken} of ${job.workersRequired} people.`}
          </p>
          {taken < job.workersRequired && <p className="text-base text-soft">You can start now, or wait for more.</p>}
          <button type="button" disabled={Boolean(busy)} onClick={() => move('in_progress', 'The work has started')} className="btn btn-main btn-big">
            {spinner('in_progress', StartIcon)} The work starts
          </button>
        </section>
      )}
      {job.status === 'filled' && taken === 0 && (
        <section className="panel space-y-2">
          <p className="text-lg font-bold text-title">Your worker left.</p>
          <p className="text-base text-soft">Take another person below. Or close this job and open it again, then new people can see it.</p>
        </section>
      )}
      {job.status === 'in_progress' && (
        <section className="panel space-y-3">
          <p className="text-lg font-bold text-title">The work is going on.</p>
          {asking === 'completed' ? (
            <AskBox calm question="Is all the work finished?" note="You pay the workers next." yes="Yes, finished" busy={busy === 'completed'} onNo={() => setAsking('')} onYes={() => move('completed', 'The work is finished. Please pay now.')} />
          ) : (
            <button type="button" onClick={() => setAsking('completed')} className="btn btn-main btn-big"><DoneIcon className="h-5 w-5" /> The work is finished</button>
          )}
        </section>
      )}
      {job.status === 'cancelled' && (
        <button type="button" disabled={Boolean(busy)} onClick={() => move('open', 'The job is open again')} className="btn btn-main btn-big">
          {spinner('open', ReopenIcon)} Open this job again
        </button>
      )}

      <section>
        <h2>Who wants this work</h2>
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
          <Nothing Icon={PeopleIcon} title="Nobody yet" {...(job.status === 'open' ? { to: '/workers', action: 'Find a worker yourself' } : {})}>
            {job.status === 'open' ? 'People near you can see this job. We show them here when they want it.' : ''}
          </Nothing>
        )}
      </section>

      {job.status !== 'completed' && (
        <section className="space-y-3">
          {job.status === 'open' && (
            <Link to={`/jobs/${job._id}/edit`} className="btn btn-plain w-full"><EditIcon className="h-5 w-5 text-brand" /> Change this job</Link>
          )}
          {job.status !== 'cancelled' && (
            asking === 'cancelled' ? (
              <AskBox question="Close this job?" note="People who want it are told. You can open it again later." yes="Yes, close it" busy={busy === 'cancelled'} onNo={() => setAsking('')} onYes={() => move('cancelled', 'The job is closed')} />
            ) : (
              <button type="button" onClick={() => setAsking('cancelled')} className="btn btn-plain w-full">Close this job</button>
            )
          )}
          {taken === 0 && (
            asking === 'delete' ? (
              <AskBox question="Delete this job for ever?" note="It cannot come back." yes="Yes, delete it" busy={busy === 'delete'} onNo={() => setAsking('')} onYes={remove} />
            ) : (
              <button type="button" onClick={() => setAsking('delete')} className="btn btn-plain w-full text-red-700 dark:text-red-300">Delete this job</button>
            )
          )}
        </section>
      )}
    </div>
  )
}

export default HirerPart
