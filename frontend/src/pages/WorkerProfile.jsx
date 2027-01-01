// Purpose: One worker: what they do, for how much, what others say, and one button to talk.
import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import { applicationService, workerService } from '../services'
import { loginPath } from '../utils/afterLogin'
import { makeConversationId } from '../utils/conversationId'
import { errorText } from '../utils/errors'
import { payText, placeText, workLabel } from '../utils/words'
import Page from '../components/common/Page'
import Avatar from '../components/common/Avatar'
import BackButton from '../components/common/BackButton'
import { Nothing, Problem, Waiting } from '../components/common/Notice'
import { FreeStatus } from '../components/common/StatusBadge'
import RatingStars from '../components/reviews/RatingStars'
import {
  CalendarIcon, EditIcon, LoadingIcon, LocationIcon, MessageIcon, MoneyIcon, PhoneIcon,
  ProfileIcon, SkillsIcon, TimeIcon, categoryIcon,
} from '../components/common/icons'

const Fact = ({ Icon, children }) => (
  <li className="flex items-start gap-3 text-base text-title">
    <Icon className="mt-0.5 h-5 w-5 flex-shrink-0 text-[#c8933a]" />
    <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
  </li>
)

const WorkerProfile = () => {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [worker, setWorker] = useState(undefined) // null: this person has no work details
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setError('')
    try {
      setWorker((await workerService.getWorkerById(id)).data)
    } catch (problem) {
      if (problem === 'Worker not found') setWorker(null)
      else setError(errorText(problem, 'This page did not load.'))
    }
  }, [id])

  useEffect(() => { load() }, [load])

  // The first contact opens the chat. After that the same button only opens it.
  const talk = async () => {
    if (!user) return navigate(loginPath(pathname))
    setBusy(true)
    try {
      await applicationService.contactWorker({ workerId: id })
      return navigate(`/messages/${makeConversationId(user._id, id)}`)
    } catch (problem) {
      toast.error(errorText(problem))
      return setBusy(false)
    }
  }

  if (!worker) {
    return (
      <Page width="3xl">
        <BackButton />
        {error ? <Problem onRetry={load}>{error}</Problem> : worker === undefined ? <Waiting /> : (
          <Nothing Icon={ProfileIcon} title="No work details">This person has not said what work they do.</Nothing>
        )}
      </Page>
    )
  }

  const person = worker.userId
  const days = worker.availability?.days || []
  const place = worker.location?.address || person.location?.city

  return (
    <Page width="3xl">
      <BackButton />
      <article className="panel space-y-5">
        <div className="flex items-start gap-4">
          <Avatar person={person} className="h-20 w-20 text-3xl" />
          <div className="min-w-0">
            <h1 className="text-2xl font-black leading-tight text-title [overflow-wrap:anywhere]">{person.name}</h1>
            <div className="mt-2"><FreeStatus isFree={worker.isAvailable} /></div>
          </div>
        </div>
        <ul className="space-y-3">
          <Fact Icon={categoryIcon(worker.category)}>{workLabel(worker.category)}</Fact>
          <Fact Icon={MoneyIcon}>{payText(worker.wage)}</Fact>
          {place && <Fact Icon={LocationIcon}>{placeText({ address: place })}</Fact>}
          {worker.yearsOfExperience > 0 && (
            <Fact Icon={TimeIcon}>{worker.yearsOfExperience === 1 ? 'One year of this work' : `${worker.yearsOfExperience} years of this work`}</Fact>
          )}
          {days.length > 0 && <Fact Icon={CalendarIcon}>{days.length === 7 ? 'Every day' : days.join(', ')}</Fact>}
          {worker.skills?.length > 0 && <Fact Icon={SkillsIcon}>{worker.skills.join(', ')}</Fact>}
        </ul>
        {worker.bio && <p className="whitespace-pre-line text-base text-title [overflow-wrap:anywhere]">{worker.bio}</p>}

        {worker.isOwn ? (
          <Link to="/worker/setup" className="btn btn-main btn-big"><EditIcon className="h-5 w-5" /> Change my work details</Link>
        ) : (
          <div className="space-y-3">
            {!worker.isAvailable && <p className="text-base text-soft">{person.name} is busy now. You can still ask for another day.</p>}
            <button type="button" onClick={talk} disabled={busy} className="btn btn-main btn-big">
              {busy ? <LoadingIcon className="h-5 w-5 animate-spin" /> : <MessageIcon className="h-5 w-5" />}
              Talk to {person.name.split(' ')[0]}
            </button>
            {person.phone && <a href={`tel:${person.phone}`} className="btn btn-plain btn-big"><PhoneIcon className="h-5 w-5 text-brand" /> Call</a>}
          </div>
        )}
      </article>

      {worker.portfolio?.length > 0 && (
        <section className="mt-6">
          <h2>Photos of the work</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {worker.portfolio.map((url, i) => <img key={url} src={url} alt={`Work ${i + 1}`} loading="lazy" className="aspect-square w-full rounded-2xl object-cover" />)}
          </div>
        </section>
      )}

      {worker.reviews?.length > 0 && (
        <section className="mt-6">
          <h2>What people say</h2>
          <ul className="space-y-3">
            {worker.reviews.map((review) => (
              <li key={review._id} className="panel">
                <p className="text-base font-bold text-title">{review.reviewerId?.name || 'A hirer'}</p>
                <RatingStars rating={review.rating} />
                {review.comment && <p className="mt-1 text-base text-title [overflow-wrap:anywhere]">{review.comment}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  )
}

export default WorkerProfile
