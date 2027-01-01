// Purpose: Post a job, or change one, in three steps: what work, where and when, pay and
// people. What was typed for a new job is still there when the person comes back.
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import useLocalStorage from '../hooks/useLocalStorage'
import { jobService } from '../services'
import { errorText } from '../utils/errors'
import { DURATIONS } from '../utils/constants'
import { dayText, dayValue, durationText, isPlainTitle, jobDescription, jobTitle, plainTitle } from '../utils/words'
import Page from '../components/common/Page'
import { Problem, Waiting } from '../components/common/Notice'
import StepForm from '../components/form/StepForm'
import WorkPicker from '../components/form/WorkPicker'
import PlacePicker, { placeToEdit, placeToSend } from '../components/form/PlacePicker'
import PayPicker from '../components/form/PayPicker'
import CountStepper from '../components/form/CountStepper'

const ANY_DAY = 'any'
const EMPTY = {
  category: '', title: '', description: '', place: placeToEdit(), day: '', duration: '',
  amount: '', unit: 'daily', people: 1,
}

const toForm = (job) => ({
  category: job.category,
  title: isPlainTitle(job.title) ? '' : job.title,
  description: jobDescription(job),
  place: placeToEdit(job.location),
  day: job.startDate ? job.startDate.slice(0, 10) : ANY_DAY,
  duration: job.duration || '',
  amount: job.wage?.amount ? String(job.wage.amount) : '',
  unit: job.wage?.unit || 'daily',
  people: job.workersRequired || 1,
})

const DayPicker = ({ value, onChange }) => {
  const { t } = useTranslation()
  const days = [{ value: dayValue(), label: t('common.today') }, { value: dayValue(1), label: t('common.tomorrow') }, { value: ANY_DAY, label: t('common.anyDay') }]
  const isOther = Boolean(value) && !days.some((day) => day.value === value)
  const [other, setOther] = useState(isOther)
  return (
    <div role="group" aria-label={t('jobs.whichDay')}>
      <p className="field-label">{t('jobs.whichDay')}</p>
      <div className="grid grid-cols-2 gap-2">
        {days.map((day) => (
          <button key={day.value} type="button" aria-pressed={!other && value === day.value} onClick={() => { setOther(false); onChange(day.value) }} className="choice min-h-12 justify-center">
            {day.label}
          </button>
        ))}
        <button type="button" aria-pressed={other} onClick={() => { setOther(true); if (!isOther) onChange('') }} className="choice min-h-12 justify-center">
          {t('jobs.otherDay')}
        </button>
      </div>
      {other && (
        <div className="mt-3">
          <label htmlFor="day" className="field-label">{isOther ? dayText(value) : t('jobs.chooseDay')}</label>
          <input id="day" type="date" min={dayValue()} value={isOther ? value : ''} onChange={(e) => onChange(e.target.value)} className="field" />
        </div>
      )}
    </div>
  )
}

const JobSteps = ({ id, form, change, clearDraft }) => {
  const { t } = useTranslation()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const set = (values) => change((before) => ({ ...before, ...values }))

  const steps = [
    {
      title: t('jobs.whatWork'),
      missing: form.category ? '' : t('jobs.tapKind'),
      content: <WorkPicker value={form.category} onChange={(category) => set({ category })} />,
    },
    {
      title: t('jobs.whereWhen'),
      missing: !form.place.address.trim()
        ? t('jobs.writePlace')
        : !form.day ? t('jobs.chooseDayFirst') : !form.duration ? t('jobs.chooseLong') : '',
      content: (
        <div className="space-y-6">
          <PlacePicker value={form.place} onChange={(place) => set({ place })} label={t('jobs.placeOfWork')} />
          <DayPicker value={form.day} onChange={(day) => set({ day })} />
          <div role="group" aria-label={t('jobs.howLong')}>
            <p className="field-label">{t('jobs.howLong')}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {/* A job from version 1 may hold its own words */}
              {[...new Set([...DURATIONS, form.duration])].filter(Boolean).map((duration) => (
                <button key={duration} type="button" aria-pressed={form.duration === duration} onClick={() => set({ duration })} className="choice min-h-12">
                  {durationText(duration)}
                </button>
              ))}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: t('jobs.payPeople'),
      missing: Number(form.amount) > 0 ? '' : t('payments.writeAmount'),
      content: (
        <div className="space-y-6">
          <PayPicker label={t('jobs.payOnePerson')} amount={form.amount} unit={form.unit} onAmount={(amount) => set({ amount })} onUnit={(unit) => set({ unit })} />
          <div>
            <p className="field-label">{t('jobs.howManyPeople')}</p>
            <CountStepper value={form.people} onChange={(people) => set({ people })} words={(n) => t('jobs.peopleWord', { count: n })} />
          </div>
          <div>
            <label htmlFor="title" className="field-label">{t('jobs.nameOfJob')}</label>
            <input id="title" maxLength={120} value={form.title} placeholder={form.category && jobTitle(plainTitle(form.category))} onChange={(e) => set({ title: e.target.value })} className="field" />
          </div>
          <div>
            <label htmlFor="more" className="field-label">{t('jobs.anythingElse')}</label>
            <textarea id="more" rows={3} maxLength={500} value={form.description} onChange={(e) => set({ description: e.target.value })} placeholder={t('jobs.anythingElseExample')} className="field resize-none" />
          </div>
        </div>
      ),
    },
  ]

  const save = async (leave) => {
    setSaving(true)
    setError(null)
    const title = form.title.trim() || plainTitle(form.category)
    const body = {
      category: form.category,
      title,
      description: form.description.trim() || title, // the server wants one, see jobDescription
      location: placeToSend(form.place),
      startDate: form.day === ANY_DAY ? '' : form.day,
      duration: form.duration,
      wage: { amount: Number(form.amount), unit: form.unit },
      workersRequired: form.people,
    }
    try {
      const { data } = id ? await jobService.updateJob(id, body) : await jobService.createJob(body)
      clearDraft?.()
      toast.success(id ? t('jobs.changesSaved') : t('jobs.posted'))
      leave(`/jobs/${id || data._id}`)
    } catch (problem) {
      setError(problem)
      setSaving(false)
    }
  }

  return <StepForm steps={steps} onFinish={save} finishWords={id ? t('common.save') : t('jobs.postThis')} busy={saving} error={error && errorText(error, 'jobs.notSaved')} />
}

const NewJob = () => {
  const { user } = useAuth()
  const [draft, saveDraft, clearDraft] = useLocalStorage(`kaamsetu-draft-job-${user._id}`, EMPTY)
  // "Today" from an older visit is over
  const isOver = draft.day && draft.day !== ANY_DAY && draft.day < dayValue()
  const form = { ...EMPTY, ...draft, ...(isOver ? { day: '' } : {}) }
  return <JobSteps form={form} change={(next) => saveDraft((before) => next({ ...EMPTY, ...before, ...(isOver ? { day: '' } : {}) }))} clearDraft={clearDraft} />
}

const ChangeJob = ({ id }) => {
  const [form, setForm] = useState(null)
  const [error, setError] = useState(null)
  const load = () => {
    setError(null)
    jobService.getJobById(id).then(({ data }) => setForm(toForm(data))).catch(setError)
  }
  useEffect(load, [id])
  if (error) return <Problem onRetry={load} error={error} fallback="jobs.notLoaded" />
  return form ? <JobSteps id={id} form={form} change={setForm} /> : <Waiting />
}

const PostJob = () => {
  const { t } = useTranslation()
  const { id } = useParams()
  return <Page width="2xl" title={id ? t('jobs.changeJob') : t('common.postJob')}>{id ? <ChangeJob key={id} id={id} /> : <NewJob />}</Page>
}

export default PostJob
