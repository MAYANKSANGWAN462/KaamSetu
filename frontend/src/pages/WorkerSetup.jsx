// Purpose: What work I do, where, and for how much, in three steps. Everything else is
// optional and has its own page (WorkerMore).
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import useLocalStorage from '../hooks/useLocalStorage'
import { workerService } from '../services'
import { cityLabel } from '../utils/cities'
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

const Saved = () => {
  const { t } = useTranslation()
  return (
    <div className="panel flex flex-col items-center gap-4 py-10 text-center">
      <DoneIcon className="h-14 w-14 text-emerald-700 dark:text-emerald-400" />
      <h1 className="text-2xl font-black text-title">{t('profile.savedFindable')}</h1>
      <Link to="/jobs" className="btn btn-main btn-big mt-2 max-w-sm"><SearchIcon className="h-5 w-5" /> {t('common.findWork')}</Link>
      <Link to="/worker/more" className="btn btn-plain btn-big max-w-sm"><EditIcon className="h-5 w-5" /> {t('profile.sayMore')}</Link>
    </div>
  )
}

const Steps = ({ profile }) => {
  const { t } = useTranslation()
  const { user } = useAuth()
  // Someone who changes their details starts from the saved ones, not from an old draft
  const [draft, saveDraft, clearDraft] = useLocalStorage(
    `kaamsetu-draft-worker-${user._id}`,
    { ...EMPTY, place: { ...EMPTY.place, address: cityLabel(user.location?.city) } }
  )
  const [changed, setChanged] = useState(() => (profile ? toForm(profile) : null))
  const form = profile ? changed : { ...EMPTY, ...draft }
  const set = (values) => (profile ? setChanged : saveDraft)((before) => ({ ...EMPTY, ...before, ...values }))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  const save = async (leave) => {
    setSaving(true)
    setError(null)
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
      setError(problem)
      setSaving(false)
    }
  }

  const steps = [
    {
      title: t('profile.whatWork'),
      missing: form.category ? '' : t('profile.tapKind'),
      content: <WorkPicker value={form.category} onChange={(category) => set({ category })} />,
    },
    {
      title: t('profile.where'),
      missing: form.place.address.trim() ? '' : t('profile.writePlace'),
      content: <PlacePicker value={form.place} onChange={(place) => set({ place })} />,
    },
    {
      title: t('profile.howMuch'),
      missing: Number(form.amount) > 0 ? '' : t('profile.writePay'),
      content: <PayPicker label={t('profile.yourPay')} amount={form.amount} unit={form.unit} onAmount={(amount) => set({ amount })} onUnit={(unit) => set({ unit })} />,
    },
  ]

  return <StepForm steps={steps} onFinish={save} finishWords={t('common.save')} busy={saving} error={error && errorText(error, 'profile.notSaved')} />
}

const WorkerSetup = () => {
  const { t } = useTranslation()
  const { search } = useLocation()
  const [profile, setProfile] = useState(undefined) // null: there are no details yet
  const [error, setError] = useState(null)
  const load = () => {
    setError(null)
    workerService.getMyProfile().then(setProfile).catch(setError)
  }
  useEffect(load, [])
  return (
    <Page width="2xl" title={t('profile.workAndPay')}>
      {search === '?saved' ? <Saved /> : error ? <Problem onRetry={load} error={error} fallback="profile.notLoaded" /> : profile === undefined ? <Waiting /> : <Steps profile={profile} />}
    </Page>
  )
}

export default WorkerSetup
