// Purpose: The optional part of the work details: years, days, skills and a few words.
import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { workerService } from '../services'
import { DAYS } from '../utils/constants'
import { errorText } from '../utils/errors'
import { findSkills, skillLabel, skillValue } from '../utils/skills'
import { weekdayText } from '../utils/words'
import { keepDetails } from '../utils/workDetails'
import Page from '../components/common/Page'
import BackButton from '../components/common/BackButton'
import { Problem, Waiting } from '../components/common/Notice'
import CountStepper from '../components/form/CountStepper'
import { AddIcon, CloseIcon, LoadingIcon } from '../components/common/icons'

const More = ({ profile }) => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [years, setYears] = useState(profile.yearsOfExperience || 0)
  const [days, setDays] = useState(profile.availability?.days || [])
  const [skills, setSkills] = useState(profile.skills || [])
  const [typed, setTyped] = useState('')
  const [bio, setBio] = useState(profile.bio || '')
  const [saving, setSaving] = useState(false)

  const words = typed.trim()
  const has = (skill) => skills.some((s) => s.toLowerCase() === skill.toLowerCase())
  const found = findSkills(words).filter((skill) => !has(skill)).slice(0, 5)
  const add = (text) => {
    const skill = skillValue(text)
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
        skills: words && !has(skillValue(words)) ? [...skills, skillValue(words)] : skills,
        bio,
      })
      toast.success(t('profile.saved'))
      navigate('/profile', { replace: true })
    } catch (problem) {
      toast.error(errorText(problem))
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} className="space-y-8">
      <div>
        <p className="field-label">{t('profile.howManyYears')}</p>
        <CountStepper value={years} onChange={setYears} min={0} max={50} words={(n) => t('profile.yearsWord', { count: n })} />
      </div>

      <div role="group" aria-label={t('profile.whichDays')}>
        <p className="field-label">{t('profile.whichDays')}</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {DAYS.map((day) => (
            <button key={day} type="button" aria-pressed={days.includes(day)} onClick={() => setDays(days.includes(day) ? days.filter((d) => d !== day) : [...days, day])} className="choice min-h-12 justify-center">
              {weekdayText(day)}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor="skill" className="field-label">{t('profile.whatCanYouDo')}</label>
        <div className="flex gap-2">
          <input
            id="skill"
            value={typed}
            maxLength={40}
            autoComplete="off"
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(words) } }}
            placeholder={t('profile.skillExample')}
            className="field min-w-0 flex-1"
          />
          <button type="button" onClick={() => add(words)} className="btn btn-plain"><AddIcon className="h-4 w-4" /> {t('common.add')}</button>
        </div>
        {found.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {found.map((skill) => <button key={skill} type="button" onClick={() => add(skill)} className="btn btn-plain px-4"><AddIcon className="h-4 w-4" /> {skillLabel(skill)}</button>)}
          </div>
        )}
        {skills.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {skills.map((skill) => (
              <li key={skill} className="flex min-h-12 items-center rounded-2xl bg-[#a8601f]/10 pl-4 text-base font-semibold text-title dark:bg-[#e0a458]/15">
                {skillLabel(skill)}
                <button type="button" onClick={() => setSkills(skills.filter((s) => s !== skill))} aria-label={t('profile.removeSkill', { skill: skillLabel(skill) })} className="ml-1 flex h-12 w-12 items-center justify-center rounded-2xl">
                  <CloseIcon className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <label htmlFor="bio" className="field-label">{t('profile.aboutYou')}</label>
        <textarea id="bio" rows={4} maxLength={500} value={bio} onChange={(e) => setBio(e.target.value)} placeholder={t('profile.aboutYouExample')} className="field resize-none" />
      </div>

      <button type="submit" disabled={saving} className="btn btn-main btn-big">
        {saving && <LoadingIcon className="h-5 w-5 animate-spin" />}
        {saving ? t('common.saving') : t('common.save')}
      </button>
    </form>
  )
}

const WorkerMore = () => {
  const { t } = useTranslation()
  const [profile, setProfile] = useState(undefined)
  const [error, setError] = useState(null)
  const load = () => {
    setError(null)
    workerService.getMyProfile().then(setProfile).catch(setError)
  }
  useEffect(load, [])
  // The three short steps come first
  if (profile === null) return <Navigate to="/worker/setup" replace />
  return (
    <Page width="2xl" title={t('profile.moreTitle')}>
      <BackButton />
      <h1 className="text-2xl font-black text-title">{t('profile.moreTitle')}</h1>
      <p className="mb-6 mt-1 text-base text-soft">{t('profile.moreNote')}</p>
      {error ? <Problem onRetry={load} error={error} fallback="profile.notLoaded" /> : profile ? <More profile={profile} /> : <Waiting />}
    </Page>
  )
}

export default WorkerMore
