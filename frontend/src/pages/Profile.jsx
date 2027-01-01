// Purpose: My details: name, phone, city and photo, my work details, and signing out.
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import { cityLabel, cityValue } from '../utils/cities'
import { plainDigits } from '../utils/format'
import { smallPhoto } from '../utils/smallPhoto'
import Page from '../components/common/Page'
import Avatar from '../components/common/Avatar'
import LanguageChoices from '../components/common/LanguageChoices'
import LocationAutocomplete from '../components/common/LocationAutocomplete'
import SwitchLine from '../components/common/SwitchLine'
import {
  CameraIcon, EditIcon, EmailIcon, LanguageIcon, LoadingIcon, LocationIcon, OpenIcon, PhoneIcon, SignOutIcon,
  WorkerIcon,
} from '../components/common/icons'

// Logins saved by older versions may hold the city as plain text
const cityOf = (location) => (typeof location === 'string' ? location : location?.city || '')

const Change = ({ user, onDone }) => {
  const { t } = useTranslation()
  const { updateProfile } = useAuth()
  const [name, setName] = useState(user.name || '')
  const [phone, setPhone] = useState(user.phone || '')
  const oldCity = cityLabel(cityOf(user.location))
  const [city, setCity] = useState(oldCity)
  const [photo, setPhoto] = useState('')
  const [saving, setSaving] = useState(false)

  const pickPhoto = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      setPhoto(await smallPhoto(file))
    } catch {
      toast.error(t('profile.photoBroken'))
    }
  }

  const save = async (event) => {
    event.preventDefault()
    if (name.trim().length < 2) {
      toast.error(t('auth.writeName'))
      return
    }
    setSaving(true)
    const { success } = await updateProfile({
      name: name.trim(),
      phone: phone.trim(),
      // An unchanged city keeps its place on the map. A new one is sent as plain text.
      location: city.trim() === oldCity ? user.location : cityValue(city),
      ...(photo ? { profilePhoto: photo } : {}),
    })
    setSaving(false)
    if (success) onDone()
  }

  return (
    <form onSubmit={save} className="panel space-y-5">
      <div className="flex items-center gap-4">
        <Avatar person={{ name, profilePhoto: photo || user.profilePhoto }} className="h-20 w-20 text-3xl" />
        <label className="btn btn-plain cursor-pointer focus-within:border-[#a8601f]">
          <CameraIcon className="h-5 w-5 text-brand" />
          {photo || user.profilePhoto ? t('profile.changePhoto') : t('profile.addPhoto')}
          <input type="file" accept="image/*" onChange={pickPhoto} className="sr-only" />
        </label>
      </div>
      <div>
        <label htmlFor="name" className="field-label">{t('common.yourName')}</label>
        <input id="name" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className="field" />
      </div>
      <div>
        <label htmlFor="phone" className="field-label">{t('profile.phone')}</label>
        <input id="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={16} value={phone} onChange={(e) => setPhone(plainDigits(e.target.value))} className="field" />
        <p className="mt-2 text-base text-soft">{t('profile.phoneNote')}</p>
      </div>
      <div>
        <label htmlFor="my-city" className="field-label">{t('profile.city')}</label>
        <LocationAutocomplete id="my-city" value={city} onChange={setCity} placeholder={t('profile.cityExample')} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={onDone} disabled={saving} className="btn btn-plain">{t('common.goBack')}</button>
        <button type="submit" disabled={saving} className="btn btn-main">
          {saving && <LoadingIcon className="h-5 w-5 animate-spin" />}
          {saving ? t('common.saving') : t('common.save')}
        </button>
      </div>
    </form>
  )
}

const Line = ({ Icon, children }) => (
  <p className="flex items-center gap-3 text-base text-title">
    <Icon className="h-5 w-5 flex-shrink-0 text-[#c8933a]" />
    <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
  </p>
)

const Profile = () => {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [changing, setChanging] = useState(false)
  if (!user) return null

  // Home first: this page needs a signed-in person and would ask for the password again
  const signOut = () => {
    navigate('/', { replace: true })
    logout()
  }

  return (
    <Page width="2xl" title={t('common.myDetails')}>
      <h1 className="mb-4 text-3xl font-black text-title">{t('common.myDetails')}</h1>
      {changing ? <Change user={user} onDone={() => setChanging(false)} /> : (
        <div className="space-y-4">
          <section className="panel space-y-4">
            <div className="flex items-center gap-4">
              <Avatar person={user} className="h-20 w-20 text-3xl" />
              <p className="min-w-0 text-xl font-black text-title [overflow-wrap:anywhere]">{user.name}</p>
            </div>
            <Line Icon={PhoneIcon}>{user.phone || t('profile.noPhone')}</Line>
            <Line Icon={LocationIcon}>{cityLabel(cityOf(user.location)) || t('profile.noCity')}</Line>
            {user.email && <Line Icon={EmailIcon}>{user.email}</Line>}
            <button type="button" onClick={() => setChanging(true)} className="btn btn-main btn-big"><EditIcon className="h-5 w-5" /> {t('common.change')}</button>
          </section>

          <Link to="/worker/setup" className="panel flex min-h-16 items-center gap-4 text-base font-bold text-title">
            <WorkerIcon className="h-7 w-7 flex-shrink-0 text-[#c8933a]" />
            <span className="flex-1">{t('profile.workAndPay')}</span>
            <OpenIcon className="h-4 w-4 flex-shrink-0" />
          </Link>
          <Link to="/worker/more" className="panel flex min-h-16 items-center gap-4 text-base font-bold text-title">
            <EditIcon className="h-7 w-7 flex-shrink-0 text-[#c8933a]" />
            <span className="flex-1">{t('profile.more')}</span>
            <OpenIcon className="h-4 w-4 flex-shrink-0" />
          </Link>
          <section className="panel">
            <h2 className="flex items-center gap-3"><LanguageIcon className="h-6 w-6 flex-shrink-0 text-[#c8933a]" /> {t('common.language')}</h2>
            <LanguageChoices />
          </section>
          <SwitchLine />
          <button type="button" onClick={signOut} className="btn btn-plain btn-big">
            <SignOutIcon className="h-5 w-5 text-brand" />
            {t('profile.signOut')}
          </button>
        </div>
      )}
    </Page>
  )
}

export default Profile
