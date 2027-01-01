// Purpose: The first screen. Before a choice: two large picture cards. After it: the one
// thing that needs attention and four large buttons.
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import { useChoice } from '../context/ChoiceContext'
import { homeService, workerService } from '../services'
import useLiveReload from '../hooks/useLiveReload'
import { errorText } from '../utils/errors'
import { rupees } from '../utils/words'
import Page, { PageWidth } from '../components/common/Page'
import SceneBackground from '../components/common/SceneBackground'
import SwitchLine from '../components/common/SwitchLine'
import {
  AddIcon, AgreementIcon, HirerIcon, JobIcon, MessageIcon, MoneyIcon, NotificationIcon,
  OpenIcon, PhoneIcon, ProfileIcon, SearchIcon, StartIcon, WorkerIcon,
} from '../components/common/icons'

/* ── before the choice ─────────────────────────────────── */

const CARDS = [
  { value: 'worker', title: 'I want work', text: 'See work near you and ask for it', Icon: WorkerIcon },
  { value: 'hirer', title: 'I want a worker', text: 'Find people for your work', Icon: HirerIcon },
]

const STEPS = [
  { title: 'Say what you need', text: 'The kind of work and the place.', Icon: SearchIcon },
  { title: 'Talk to each other', text: 'Agree on the day and the pay.', Icon: PhoneIcon },
  { title: 'Work and get paid', text: 'KaamSetu is free for everyone.', Icon: AgreementIcon },
]

const Choose = () => {
  const { choose } = useChoice()
  const pick = (value) => {
    choose(value)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  return (
    <Page flush>
      <section className="relative min-h-[calc(var(--app-height)-var(--header-h)-var(--tabbar-space))] overflow-hidden">
        <SceneBackground place="hero" />
        <PageWidth width="3xl" className="relative pb-60 pt-8 md:pb-24 md:pt-16">
          <h1 className="scene-title text-center text-3xl font-black md:text-5xl">What do you want?</h1>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 md:mt-10">
            {CARDS.map(({ value, title, text, Icon }) => (
              <button
                key={value}
                type="button"
                onClick={() => pick(value)}
                className="flex min-h-28 items-center gap-4 rounded-3xl bg-white p-5 text-left shadow-xl shadow-black/10 dark:bg-[#141824] sm:flex-col sm:py-8 sm:text-center"
              >
                <span className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#a8601f] to-[#8a4b16] text-white sm:h-20 sm:w-20">
                  <Icon className="h-9 w-9 sm:h-11 sm:w-11" />
                </span>
                <span>
                  <span className="block text-2xl font-black text-title">{title}</span>
                  <span className="mt-1 block text-base text-soft">{text}</span>
                </span>
              </button>
            ))}
          </div>
        </PageWidth>
      </section>

      <PageWidth width="4xl" className="py-10">
        <h2 className="text-center">How it works</h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-3">
          {STEPS.map(({ title, text, Icon }, i) => (
            <li key={title} className="panel flex items-center gap-4 md:flex-col md:text-center">
              <Icon className="h-9 w-9 flex-shrink-0 text-[#c8933a]" />
              <div>
                <p className="text-lg font-bold text-title">{i + 1}. {title}</p>
                <p className="text-base text-soft">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </PageWidth>
    </Page>
  )
}

/* ── the one thing that comes first ────────────────────── */

const chat = (found) => `/messages/${found.conversationId}`
const job = (found) => `/jobs/${found.jobId}`

// The server sends the type and the names. The sentences are here.
const ATTENTION = {
  confirmMoney: (a) => ({ Icon: MoneyIcon, to: '/my-applications', words: `${a.personName} says you got ${rupees(a.amount)}.`, action: 'Tap to answer' }),
  accepted: (a) => ({ Icon: AgreementIcon, to: chat(a), words: `${a.personName} gave you the work: ${a.jobTitle}.`, action: 'Tap to talk' }),
  message: (a) => ({ Icon: MessageIcon, to: chat(a), words: `${a.personName} sent you a message.`, action: 'Tap to read' }),
  noDetails: () => ({ Icon: WorkerIcon, to: '/worker/setup', words: 'Say what work you do, so people can find you.', action: 'Tap to start' }),
  newWorker: (a) => ({
    Icon: WorkerIcon,
    to: job(a),
    words: a.waiting > 1 ? `${a.waiting} people want your work: ${a.jobTitle}.` : `${a.personName} wants your work: ${a.jobTitle}.`,
    action: 'Tap to answer',
  }),
  payWorker: (a) => ({ Icon: MoneyIcon, to: job(a), words: `The work is finished. Pay ${a.personName}.`, action: 'Tap to pay' }),
  startWork: (a) => ({ Icon: StartIcon, to: job(a), words: `You have your workers: ${a.jobTitle}.`, action: 'Tap when the work starts' }),
}

const Attention = ({ found }) => {
  const show = ATTENTION[found?.type]
  if (!show) return null
  const { Icon, to, words, action } = show(found)
  return (
    <Link to={to} className="flex min-h-20 items-center gap-4 rounded-3xl border-2 border-[#a8601f] bg-[#fff6e8] p-4 dark:border-[#e0a458] dark:bg-[#e0a458]/10">
      <Icon className="h-9 w-9 flex-shrink-0 text-brand" />
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-bold leading-snug text-title [overflow-wrap:anywhere]">{words}</span>
        <span className="text-base font-semibold text-brand">{action}</span>
      </span>
      <OpenIcon className="h-5 w-5 flex-shrink-0 text-brand" />
    </Link>
  )
}

/* ── "I am free for work" ──────────────────────────────── */

const FreeSwitch = ({ isFree, onChange }) => {
  const navigate = useNavigate()
  const [saving, setSaving] = useState(false)
  const hasDetails = isFree !== null

  const change = async () => {
    if (!hasDetails) return navigate('/worker/setup')
    setSaving(true)
    try {
      await workerService.updateAvailability(!isFree)
      onChange(!isFree)
    } catch (error) {
      toast.error(errorText(error))
    }
    return setSaving(false)
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(isFree)}
      disabled={saving}
      onClick={change}
      className="panel flex min-h-20 w-full items-center gap-4 text-left"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-bold text-title">I am free for work</span>
        <span className="block text-base text-soft">
          {!hasDetails
            ? 'Turn on, so people can find you'
            : isFree
              ? 'On. People see that you are free.'
              : 'You are shown as busy. Turn on to get more work.'}
        </span>
      </span>
      <span aria-hidden="true" className={`flex h-9 w-16 flex-shrink-0 items-center rounded-full p-1 ${isFree ? 'justify-end bg-emerald-700' : 'justify-start bg-gray-400 dark:bg-gray-600'}`}>
        <span className="h-7 w-7 rounded-full bg-white shadow" />
      </span>
    </button>
  )
}

/* ── after the choice ──────────────────────────────────── */

const BUTTONS = {
  worker: [
    { to: '/jobs', label: 'Find work', Icon: SearchIcon, isMain: true },
    { to: '/my-applications', label: 'My work', Icon: JobIcon },
    { to: '/messages', label: 'Messages', Icon: MessageIcon },
    { to: '/profile', label: 'My details', Icon: ProfileIcon },
  ],
  hirer: [
    { to: '/post-job', label: 'Post a job', Icon: AddIcon, isMain: true },
    { to: '/workers', label: 'Find a worker', Icon: SearchIcon },
    { to: '/my-jobs', label: 'My jobs', Icon: JobIcon },
    { to: '/messages', label: 'Messages', Icon: MessageIcon },
  ],
}

const Start = ({ choice }) => {
  const { user } = useAuth()
  const [home, setHome] = useState(null)
  const userId = user?._id

  // The four buttons work without this answer, so nobody waits for it.
  const load = useCallback(async () => {
    if (!userId) return setHome(null)
    try {
      setHome(await homeService.getHome(choice))
    } catch (error) {
      console.error('[Home] not loaded:', errorText(error))
    }
    return undefined
  }, [userId, choice])

  useEffect(() => { load() }, [load])
  useLiveReload(['newApplication', 'applicationStatusUpdate', 'applicationWithdrawn', 'newMessage', 'paymentLogged', 'jobCancelled'], load)

  return (
    <Page width="2xl">
      <div className="relative mb-4 overflow-hidden rounded-3xl">
        <SceneBackground place="banner" />
        <h1 className="scene-title relative max-w-[65%] px-5 py-7 text-2xl font-black leading-tight [overflow-wrap:anywhere] md:max-w-[50%] md:py-9">
          Namaste{user?.name ? `, ${user.name.split(' ')[0]}` : ''}
        </h1>
      </div>

      <div className="space-y-4">
        <Attention found={home?.attention} />
        {home && choice === 'worker' && (
          <FreeSwitch isFree={home.isFree} onChange={(isFree) => setHome((before) => ({ ...before, isFree }))} />
        )}
        <div className="grid grid-cols-2 gap-4">
          {BUTTONS[choice].map(({ to, label, Icon, isMain }) => (
            <Link
              key={to}
              to={to}
              className={`relative flex min-h-32 flex-col items-center justify-center gap-3 rounded-3xl p-4 text-center text-lg font-bold ${
                isMain
                  ? 'bg-gradient-to-br from-[#a8601f] to-[#8a4b16] text-white shadow-lg shadow-black/10'
                  : 'border border-gray-200 bg-white text-title shadow-sm dark:border-white/10 dark:bg-white/[0.04]'
              }`}
            >
              <Icon className={`h-10 w-10 ${isMain ? '' : 'text-[#c8933a]'}`} />
              {label}
              {to === '/messages' && home?.unreadCount > 0 && (
                <span className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-red-700 px-2.5 py-1 text-xs font-bold text-white">
                  <NotificationIcon className="h-3.5 w-3.5" /> New
                </span>
              )}
            </Link>
          ))}
        </div>
        <SwitchLine />
      </div>
    </Page>
  )
}

const Home = () => {
  const { choice } = useChoice()
  return choice ? <Start key={choice} choice={choice} /> : <Choose />
}

export default Home
