// Purpose: The first screen. Before a choice: two large picture cards. After it: the one
// thing that needs attention and four large buttons.
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import { useChoice } from '../context/ChoiceContext'
import { homeService, workerService } from '../services'
import useLiveReload from '../hooks/useLiveReload'
import { errorText } from '../utils/errors'
import { jobTitle, rupees } from '../utils/words'
import Page, { PageWidth } from '../components/common/Page'
import SceneBackground from '../components/common/SceneBackground'
import SwitchLine from '../components/common/SwitchLine'
import {
  AddIcon, AgreementIcon, HirerIcon, JobIcon, MessageIcon, MoneyIcon, NotificationIcon,
  OpenIcon, PhoneIcon, ProfileIcon, SearchIcon, StartIcon, WorkerIcon,
} from '../components/common/icons'

/* ── before the choice ─────────────────────────────────── */

const CARDS = [
  { value: 'worker', title: 'home.wantWork', text: 'home.wantWorkText', Icon: WorkerIcon },
  { value: 'hirer', title: 'home.wantWorker', text: 'home.wantWorkerText', Icon: HirerIcon },
]

const STEPS = [
  { title: 'home.step1', text: 'home.step1Text', Icon: SearchIcon },
  { title: 'home.step2', text: 'home.step2Text', Icon: PhoneIcon },
  { title: 'home.step3', text: 'home.step3Text', Icon: AgreementIcon },
]

const Choose = () => {
  const { t } = useTranslation()
  const { choose } = useChoice()
  const pick = (value) => {
    choose(value)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  return (
    <Page flush title={t('home.pageTitle')}>
      <section className="relative min-h-[calc(var(--app-height)-var(--header-h)-var(--tabbar-space))] overflow-hidden">
        <SceneBackground place="hero" />
        <PageWidth width="3xl" className="relative pb-60 pt-8 md:pb-24 md:pt-16">
          <h1 className="scene-title text-center text-3xl font-black md:text-5xl">{t('home.whatDoYouWant')}</h1>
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
                  <span className="block text-2xl font-black text-title">{t(title)}</span>
                  <span className="mt-1 block text-base text-soft">{t(text)}</span>
                </span>
              </button>
            ))}
          </div>
        </PageWidth>
      </section>

      <PageWidth width="4xl" className="py-10">
        <h2 className="text-center">{t('home.howItWorks')}</h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-3">
          {STEPS.map(({ title, text, Icon }, i) => (
            <li key={title} className="panel flex items-center gap-4 md:flex-col md:text-center">
              <Icon className="h-9 w-9 flex-shrink-0 text-[#c8933a]" />
              <div>
                <p className="text-lg font-bold text-title">{i + 1}. {t(title)}</p>
                <p className="text-base text-soft">{t(text)}</p>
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

// The server sends the type and the names. The sentences are in locales/, under home.
const ATTENTION = {
  confirmMoney: (a) => ({ Icon: MoneyIcon, to: '/my-applications', words: ['home.confirmMoney', { name: a.personName, money: rupees(a.amount) }], action: 'home.tapToAnswer' }),
  accepted: (a) => ({ Icon: AgreementIcon, to: chat(a), words: ['home.accepted', { name: a.personName, job: jobTitle(a.jobTitle) }], action: 'home.tapToTalk' }),
  message: (a) => ({ Icon: MessageIcon, to: chat(a), words: ['home.message', { name: a.personName }], action: 'home.tapToRead' }),
  noDetails: () => ({ Icon: WorkerIcon, to: '/worker/setup', words: ['home.noDetails'], action: 'home.tapToStart' }),
  newWorker: (a) => ({
    Icon: WorkerIcon,
    to: job(a),
    words: a.waiting > 1
      ? ['home.newWorkers', { number: a.waiting, job: jobTitle(a.jobTitle) }]
      : ['home.newWorker', { name: a.personName, job: jobTitle(a.jobTitle) }],
    action: 'home.tapToAnswer',
  }),
  payWorker: (a) => ({ Icon: MoneyIcon, to: job(a), words: ['home.payWorker', { name: a.personName }], action: 'home.tapToPay' }),
  startWork: (a) => ({ Icon: StartIcon, to: job(a), words: ['home.startWork', { job: jobTitle(a.jobTitle) }], action: 'home.tapWhenStarts' }),
}

const Attention = ({ found }) => {
  const { t } = useTranslation()
  const show = ATTENTION[found?.type]
  if (!show) return null
  const { Icon, to, words, action } = show(found)
  return (
    <Link to={to} className="flex min-h-20 items-center gap-4 rounded-3xl border-2 border-[#a8601f] bg-[#fff6e8] p-4 dark:border-[#e0a458] dark:bg-[#e0a458]/10">
      <Icon className="h-9 w-9 flex-shrink-0 text-brand" />
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-bold leading-snug text-title [overflow-wrap:anywhere]">{t(...words)}</span>
        <span className="text-base font-semibold text-brand">{t(action)}</span>
      </span>
      <OpenIcon className="h-5 w-5 flex-shrink-0 text-brand" />
    </Link>
  )
}

/* ── "I am free for work" ──────────────────────────────── */

const FreeSwitch = ({ isFree, onChange }) => {
  const { t } = useTranslation()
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
        <span className="block text-lg font-bold text-title">{t('home.iAmFree')}</span>
        <span className="block text-base text-soft">
          {!hasDetails
            ? t('home.turnOn')
            : isFree
              ? t('home.isOn')
              : t('home.isOff')}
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
    { to: '/jobs', label: 'common.findWork', Icon: SearchIcon, isMain: true },
    { to: '/my-applications', label: 'common.myWork', Icon: JobIcon },
    { to: '/messages', label: 'common.messages', Icon: MessageIcon },
    { to: '/profile', label: 'common.myDetails', Icon: ProfileIcon },
  ],
  hirer: [
    { to: '/post-job', label: 'common.postJob', Icon: AddIcon, isMain: true },
    { to: '/workers', label: 'common.findWorker', Icon: SearchIcon },
    { to: '/my-jobs', label: 'common.myJobs', Icon: JobIcon },
    { to: '/messages', label: 'common.messages', Icon: MessageIcon },
  ],
}

const Start = ({ choice }) => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const [home, setHome] = useState(null)
  const userId = user?._id

  // The four buttons work without this answer, so nobody waits for it.
  const load = useCallback(async () => {
    if (!userId) return setHome(null)
    try {
      setHome(await homeService.getHome(choice))
    } catch (error) {
      console.error('[Home] not loaded:', error)
    }
    return undefined
  }, [userId, choice])

  useEffect(() => { load() }, [load])
  useLiveReload(['newApplication', 'applicationStatusUpdate', 'applicationWithdrawn', 'newMessage', 'paymentLogged', 'jobCancelled'], load)

  return (
    <Page width="2xl" title={t('common.home')}>
      <div className="relative mb-4 overflow-hidden rounded-3xl">
        <SceneBackground place="banner" />
        <h1 className="scene-title relative max-w-[65%] px-5 py-7 text-2xl font-black leading-tight [overflow-wrap:anywhere] md:max-w-[50%] md:py-9">
          {user?.name ? t('home.helloName', { name: user.name.split(' ')[0] }) : t('home.hello')}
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
              {t(label)}
              {to === '/messages' && home?.unreadCount > 0 && (
                <span className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-red-700 px-2.5 py-1 text-xs font-bold text-white">
                  <NotificationIcon className="h-3.5 w-3.5" /> {t('common.new')}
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
