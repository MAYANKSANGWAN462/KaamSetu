// Purpose: The place of a job or a worker: words people can read, and the position of the
// phone as well if the person wants. value is { address, lat, lng, foundFor }.
//
// A position belongs to the words it was saved with. When the words change, it is dropped,
// so a job never shows one city and is found in another.
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import usePlace from '../../hooks/usePlace'
import { addressLabel, addressValue } from '../../utils/cities'
import LocationAutocomplete from '../common/LocationAutocomplete'
import { DoneIcon, FindMeIcon, LoadingIcon } from '../common/icons'

/** For the server: the address, and the position only while it still belongs to it. */
export const placeToSend = (place) => {
  const address = place.address.trim()
  const fits = place.lat != null && (place.foundFor == null || place.foundFor === address)
  return { address: addressValue(address), ...(fits ? { lat: place.lat, lng: place.lng } : {}) }
}

/** From the server, or empty. */
export const placeToEdit = (location) => ({
  address: addressLabel(location?.address),
  lat: location?.lat ?? null,
  lng: location?.lng ?? null,
  foundFor: location?.lat == null ? null : addressLabel(location.address),
})

const PlacePicker = ({ value, onChange, label }) => {
  const { t } = useTranslation()
  const { asking, findMyPlace } = usePlace()
  const [refused, setRefused] = useState(false)
  const hasPosition = value.lat != null && (value.foundFor == null || value.foundFor === value.address.trim())

  const findMe = async () => {
    setRefused(false)
    const found = await findMyPlace()
    if (found) onChange({ ...value, ...found, foundFor: null })
    else setRefused(true)
  }

  return (
    <div className="space-y-3">
      <div>
        <label htmlFor="place" className="field-label">{label || t('common.villageAreaCity')}</label>
        <LocationAutocomplete
          id="place"
          value={value.address}
          onChange={(address) => onChange({ ...value, address })}
          placeholder={t('common.placeExample')}
        />
      </div>
      {hasPosition ? (
        <p className="flex items-center gap-2 text-base font-semibold text-emerald-800 dark:text-emerald-300">
          <DoneIcon className="h-5 w-5 flex-shrink-0" />
          {t('common.peopleNearFirst')}
        </p>
      ) : (
        <button type="button" onClick={findMe} disabled={asking} className="btn btn-plain w-full">
          {asking ? <LoadingIcon className="h-5 w-5 animate-spin" /> : <FindMeIcon className="h-5 w-5 text-brand" />}
          {asking ? t('common.findingPlace') : t('common.iAmHere')}
        </button>
      )}
      {refused && (
        <p role="alert" className="text-base text-soft">{t('common.noPlaceIsFine')}</p>
      )}
    </div>
  )
}

export default PlacePicker
