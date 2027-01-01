// Purpose: Post a job, or change one, in three steps: what work, where and when, pay and
// people. What was typed for a new job is still there when the person comes back.
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import useLocalStorage from '../hooks/useLocalStorage'
import { jobService } from '../services'
import { errorText } from '../utils/errors'
import { DURATIONS, dayText, dayValue, durationText, payText, workLabel } from '../utils/words'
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

const needed = (category) => `${workLabel(category)} needed`

/** The server wants a description. When the person writes none, this is it. */
const describe = (form) =>
  [
    `${form.people > 1 ? `${form.people} people` : 'One person'} needed for ${workLabel(form.category).toLowerCase()} in ${form.place.address.trim()}`,
    form.day === ANY_DAY ? 'The day is open' : `Start: ${new Date(`${form.day}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`,
    durationText(form.duration),
    `Pay: ${payText({ amount: Number(form.amount), unit: form.unit })}`,
  ].filter(Boolean).join('. ') + '.'

function toForm(job) {
  const form = {
    category: job.category,
    title: job.title === needed(job.category) ? '' : job.title,
    description: '',
    place: placeToEdit(job.location),
    day: job.startDate ? job.startDate.slice(0, 10) : ANY_DAY,
    duration: job.duration || '',
    amount: job.wage?.amount ? String(job.wage.amount) : '',
    unit: job.wage?.unit || 'daily',
    people: job.workersRequired || 1,
  }
  // A description this form wrote is written again from the new answers
  return { ...form, description: job.description === describe(form) ? '' : job.description }
}

const DayPicker = ({ value, onChange }) => {
  const days = [{ value: dayValue(), label: 'Today' }, { value: dayValue(1), label: 'Tomorrow' }, { value: ANY_DAY, label: 'Any day' }]
  const isOther = Boolean(value) && !days.some((day) => day.value === value)
  const [other, setOther] = useState(isOther)
  return (
    <div role="group" aria-label="Which day">
      <p className="field-label">Which day?</p>
      <div className="grid grid-cols-2 gap-2">
        {days.map((day) => (
          <button key={day.value} type="button" aria-pressed={!other && value === day.value} onClick={() => { setOther(false); onChange(day.value) }} className="choice min-h-12 justify-center">
            {day.label}
          </button>
        ))}
        <button type="button" aria-pressed={other} onClick={() => { setOther(true); if (!isOther) onChange('') }} className="choice min-h-12 justify-center">
          Other day
        </button>
      </div>
      {other && (
        <div className="mt-3">
          <label htmlFor="day" className="field-label">{isOther ? dayText(value) : 'Choose the day'}</label>
          <input id="day" type="date" min={dayValue()} value={isOther ? value : ''} onChange={(e) => onChange(e.target.value)} className="field" />
        </div>
      )}
    </div>
  )
}

const JobSteps = ({ id, form, change, clearDraft }) => {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const set = (values) => change((before) => ({ ...before, ...values }))

  const steps = [
    {
      title: 'What work is it?',
      missing: form.category ? '' : 'Tap the kind of work first.',
      content: <WorkPicker value={form.category} onChange={(category) => set({ category })} />,
    },
    {
      title: 'Where and when?',
      missing: !form.place.address.trim()
        ? 'Write the place of the work.'
        : !form.day ? 'Choose the day.' : !form.duration ? 'Choose how long the work is.' : '',
      content: (
        <div className="space-y-6">
          <PlacePicker value={form.place} onChange={(place) => set({ place })} label="Place of the work" />
          <DayPicker value={form.day} onChange={(day) => set({ day })} />
          <div role="group" aria-label="How long">
            <p className="field-label">How long is the work?</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {/* A job from version 1 may hold its own words */}
              {[...DURATIONS, ...(form.duration && durationText(form.duration) === form.duration ? [{ value: form.duration, label: form.duration }] : [])].map((choice) => (
                <button key={choice.value} type="button" aria-pressed={form.duration === choice.value} onClick={() => set({ duration: choice.value })} className="choice min-h-12">
                  {choice.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: 'Pay and people',
      missing: Number(form.amount) > 0 ? '' : 'Write how much money you pay.',
      content: (
        <div className="space-y-6">
          <PayPicker label="How much do you pay one person?" amount={form.amount} unit={form.unit} onAmount={(amount) => set({ amount })} onUnit={(unit) => set({ unit })} />
          <div>
            <p className="field-label">How many people do you need?</p>
            <CountStepper value={form.people} onChange={(people) => set({ people })} words={(n) => (n === 1 ? 'person' : 'people')} />
          </div>
          <div>
            <label htmlFor="title" className="field-label">Name of the job</label>
            <input id="title" maxLength={120} value={form.title} placeholder={needed(form.category)} onChange={(e) => set({ title: e.target.value })} className="field" />
          </div>
          <div>
            <label htmlFor="more" className="field-label">Anything else? You can leave this empty.</label>
            <textarea id="more" rows={3} maxLength={2000} value={form.description} onChange={(e) => set({ description: e.target.value })} placeholder="Such as: bring your own tools" className="field resize-none" />
          </div>
        </div>
      ),
    },
  ]

  const save = async (leave) => {
    setSaving(true)
    setError('')
    const body = {
      category: form.category,
      title: form.title.trim() || needed(form.category),
      description: form.description.trim() || describe(form),
      location: placeToSend(form.place),
      startDate: form.day === ANY_DAY ? '' : form.day,
      duration: form.duration,
      wage: { amount: Number(form.amount), unit: form.unit },
      workersRequired: form.people,
    }
    try {
      const { data } = id ? await jobService.updateJob(id, body) : await jobService.createJob(body)
      clearDraft?.()
      toast.success(id ? 'Your changes are saved' : 'Your job is posted. People can see it now.')
      leave(`/jobs/${id || data._id}`)
    } catch (problem) {
      setError(errorText(problem, 'The job was not saved. Please try again.'))
      setSaving(false)
    }
  }

  return <StepForm steps={steps} onFinish={save} finishWords={id ? 'Save' : 'Post this job'} busy={saving} error={error} />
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
  const [error, setError] = useState('')
  const load = () => {
    setError('')
    jobService.getJobById(id).then(({ data }) => setForm(toForm(data))).catch((problem) => setError(errorText(problem)))
  }
  useEffect(load, [id])
  if (error) return <Problem onRetry={load}>{error}</Problem>
  return form ? <JobSteps id={id} form={form} change={setForm} /> : <Waiting />
}

const PostJob = () => {
  const { id } = useParams()
  return <Page width="2xl">{id ? <ChangeJob key={id} id={id} /> : <NewJob />}</Page>
}

export default PostJob
