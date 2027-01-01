// Purpose: The optional part of the work details: years, days, skills and a few words.
import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { workerService } from '../services'
import { SKILL_LIST } from '../utils/constants'
import { errorText } from '../utils/errors'
import { keepDetails } from '../utils/workDetails'
import Page from '../components/common/Page'
import BackButton from '../components/common/BackButton'
import { Problem, Waiting } from '../components/common/Notice'
import CountStepper from '../components/form/CountStepper'
import { AddIcon, CloseIcon, LoadingIcon } from '../components/common/icons'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

const More = ({ profile }) => {
  const navigate = useNavigate()
  const [years, setYears] = useState(profile.yearsOfExperience || 0)
  const [days, setDays] = useState(profile.availability?.days || [])
  const [skills, setSkills] = useState(profile.skills || [])
  const [typed, setTyped] = useState('')
  const [bio, setBio] = useState(profile.bio || '')
  const [saving, setSaving] = useState(false)

  const words = typed.trim().toLowerCase()
  const has = (skill) => skills.some((s) => s.toLowerCase() === skill.toLowerCase())
  const found = words ? SKILL_LIST.filter((skill) => skill.toLowerCase().includes(words) && !has(skill)).slice(0, 5) : []
  const add = (skill) => {
    if (skill && !has(skill)) setSkills([...skills, skill])
    setTyped('')
  }

  const save = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      await workerService.createWorkerProfile({
        ...keepDetails(profile),
        yearsOfExperience: years,
        // In the order of the week, however they were tapped
        availabilityDays: DAYS.filter((day) => days.includes(day)),
        skills: words ? [...skills, typed.trim()] : skills,
        bio,
      })
      toast.success('Your details are saved')
      navigate('/profile', { replace: true })
    } catch (problem) {
      toast.error(errorText(problem))
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} className="space-y-8">
      <div>
        <p className="field-label">How many years have you done this work?</p>
        <CountStepper value={years} onChange={setYears} min={0} max={50} words={(n) => (n === 1 ? 'year' : 'years')} />
      </div>

      <div role="group" aria-label="Days">
        <p className="field-label">Which days can you work?</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {DAYS.map((day) => (
            <button key={day} type="button" aria-pressed={days.includes(day)} onClick={() => setDays(days.includes(day) ? days.filter((d) => d !== day) : [...days, day])} className="choice min-h-12 justify-center">
              {day}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor="skill" className="field-label">What can you do?</label>
        <div className="flex gap-2">
          <input
            id="skill"
            value={typed}
            maxLength={40}
            autoComplete="off"
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(typed.trim()) } }}
            placeholder="Such as: Tiling"
            className="field min-w-0 flex-1"
          />
          <button type="button" onClick={() => add(typed.trim())} className="btn btn-plain"><AddIcon className="h-4 w-4" /> Add</button>
        </div>
        {found.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {found.map((skill) => <button key={skill} type="button" onClick={() => add(skill)} className="btn btn-plain px-4"><AddIcon className="h-4 w-4" /> {skill}</button>)}
          </div>
        )}
        {skills.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {skills.map((skill) => (
              <li key={skill} className="flex min-h-12 items-center rounded-2xl bg-[#a8601f]/10 pl-4 text-base font-semibold text-title dark:bg-[#e0a458]/15">
                {skill}
                <button type="button" onClick={() => setSkills(skills.filter((s) => s !== skill))} aria-label={`Remove ${skill}`} className="ml-1 flex h-12 w-12 items-center justify-center rounded-2xl">
                  <CloseIcon className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <label htmlFor="bio" className="field-label">A few words about you</label>
        <textarea id="bio" rows={4} maxLength={500} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Such as: I have my own tools" className="field resize-none" />
      </div>

      <button type="submit" disabled={saving} className="btn btn-main btn-big">
        {saving && <LoadingIcon className="h-5 w-5 animate-spin" />}
        {saving ? 'Saving…' : 'Save'}
      </button>
    </form>
  )
}

const WorkerMore = () => {
  const [profile, setProfile] = useState(undefined)
  const [error, setError] = useState('')
  const load = () => {
    setError('')
    workerService.getMyProfile().then(setProfile).catch((problem) => setError(errorText(problem)))
  }
  useEffect(load, [])
  // The three short steps come first
  if (profile === null) return <Navigate to="/worker/setup" replace />
  return (
    <Page width="2xl">
      <BackButton />
      <h1 className="text-2xl font-black text-title">More about me</h1>
      <p className="mb-6 mt-1 text-base text-soft">You can leave anything empty.</p>
      {error ? <Problem onRetry={load}>{error}</Problem> : profile ? <More profile={profile} /> : <Waiting />}
    </Page>
  )
}

export default WorkerMore
