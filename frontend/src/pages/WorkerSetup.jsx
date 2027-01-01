// Purpose: What work I do, where, and for how much, in three steps. Everything else is
// optional and has its own page (WorkerMore).
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import useLocalStorage from '../hooks/useLocalStorage'
import { workerService } from '../services'
import { errorText } from '../utils/errors'
import { keepDetails } from '../utils/workDetails'
import Page from '../components/common/Page'
import { Problem, Waiting } from '../components/common/Notice'
import StepForm from '../components/form/StepForm'
import WorkPicker from '../components/form/WorkPicker'
import PlacePicker, { placeToEdit, placeToSend } from '../components/form/PlacePicker'
import PayPicker from '../components/form/PayPicker'
import { DoneIcon, EditIcon, SearchIcon } from '../components/common/icons'

const SAVED = '/worker/setup?saved'
const EMPTY = { category: '', place: placeToEdit(), amount: '', unit: 'daily' }

const toForm = (profile) => ({
  category: profile.category || '',
  place: placeToEdit(profile.location),
  amount: profile.wage?.amount ? String(profile.wage.amount) : '',
  unit: profile.wage?.unit || 'daily',
})

const Saved = () => (
  <div className="panel flex flex-col items-center gap-4 py-10 text-center">
    <DoneIcon className="h-14 w-14 text-emerald-700 dark:text-emerald-400" />
    <h1 className="text-2xl font-black text-title">Saved. People can find you now.</h1>
    <Link to="/jobs" className="btn btn-main btn-big mt-2 max-w-sm"><SearchIcon className="h-5 w-5" /> Find work</Link>
    <Link to="/worker/more" className="btn btn-plain btn-big max-w-sm"><EditIcon className="h-5 w-5" /> Say more about me</Link>
  </div>
)

const Steps = ({ profile }) => {
  const { user } = useAuth()
  // Someone who changes their details starts from the saved ones, not from an old draft
  const [draft, saveDraft, clearDraft] = useLocalStorage(
    `kaamsetu-draft-worker-${user._id}`,
    { ...EMPTY, place: { ...EMPTY.place, address: user.location?.city || '' } }
  )
  const [changed, setChanged] = useState(() => (profile ? toForm(profile) : null))
  const form = profile ? changed : { ...EMPTY, ...draft }
  const set = (values) => (profile ? setChanged : saveDraft)((before) => ({ ...EMPTY, ...before, ...values }))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const save = async (leave) => {
    setSaving(true)
    setError('')
    try {
      await workerService.createWorkerProfile({
        ...keepDetails(profile),
        category: form.category,
        location: placeToSend(form.place),
        wage: { amount: Number(form.amount), unit: form.unit },
      })
      clearDraft()
      leave(SAVED)
    } catch (problem) {
      setError(errorText(problem, 'Your details were not saved. Please try again.'))
      setSaving(false)
    }
  }

  const steps = [
    {
      title: 'What work do you do?',
      missing: form.category ? '' : 'Tap your kind of work first.',
      content: <WorkPicker value={form.category} onChange={(category) => set({ category })} />,
    },
    {
      title: 'Where do you work?',
      missing: form.place.address.trim() ? '' : 'Write your area or city.',
      content: <PlacePicker value={form.place} onChange={(place) => set({ place })} />,
    },
    {
      title: 'How much do you want?',
      missing: Number(form.amount) > 0 ? '' : 'Write how much money you want.',
      content: <PayPicker label="Your pay" amount={form.amount} unit={form.unit} onAmount={(amount) => set({ amount })} onUnit={(unit) => set({ unit })} />,
    },
  ]

  return <StepForm steps={steps} onFinish={save} finishWords="Save" busy={saving} error={error} />
}

const WorkerSetup = () => {
  const { search } = useLocation()
  const [profile, setProfile] = useState(undefined) // null: there are no details yet
  const [error, setError] = useState('')
  const load = () => {
    setError('')
    workerService.getMyProfile().then(setProfile).catch((problem) => setError(errorText(problem)))
  }
  useEffect(load, [])
  return (
    <Page width="2xl">
      {search === '?saved' ? <Saved /> : error ? <Problem onRetry={load}>{error}</Problem> : profile === undefined ? <Waiting /> : <Steps profile={profile} />}
    </Page>
  )
}

export default WorkerSetup
