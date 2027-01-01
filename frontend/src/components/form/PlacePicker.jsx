// Purpose: The place of a job or a worker: words people can read, and the position of the
// phone as well if the person wants. value is { address, lat, lng, foundFor }.
//
// A position belongs to the words it was saved with. When the words change, it is dropped,
// so a job never shows one city and is found in another.
import { useState } from 'react'
import usePlace from '../../hooks/usePlace'
import LocationAutocomplete from '../common/LocationAutocomplete'
import { DoneIcon, FindMeIcon, LoadingIcon } from '../common/icons'

/** For the server: the address, and the position only while it still belongs to it. */
export const placeToSend = (place) => {
  const address = place.address.trim()
  const fits = place.lat != null && (place.foundFor == null || place.foundFor === address)
  return { address, ...(fits ? { lat: place.lat, lng: place.lng } : {}) }
}

/** From the server, or empty. */
export const placeToEdit = (location) => ({
  address: location?.address || '',
  lat: location?.lat ?? null,
  lng: location?.lng ?? null,
  foundFor: location?.lat == null ? null : location.address || '',
})

const PlacePicker = ({ value, onChange, label = 'Village, area or city' }) => {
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
        <label htmlFor="place" className="field-label">{label}</label>
        <LocationAutocomplete
          id="place"
          value={value.address}
          onChange={(address) => onChange({ ...value, address })}
          placeholder="Such as: Rohini, Delhi"
        />
      </div>
      {hasPosition ? (
        <p className="flex items-center gap-2 text-base font-semibold text-emerald-800 dark:text-emerald-300">
          <DoneIcon className="h-5 w-5 flex-shrink-0" />
          People near this place will see it first
        </p>
      ) : (
        <button type="button" onClick={findMe} disabled={asking} className="btn btn-plain w-full">
          {asking ? <LoadingIcon className="h-5 w-5 animate-spin" /> : <FindMeIcon className="h-5 w-5 text-brand" />}
          {asking ? 'Finding your place…' : 'I am at this place now'}
        </button>
      )}
      {refused && (
        <p role="alert" className="text-base text-soft">Your phone did not give your place. That is fine, the words above are enough.</p>
      )}
    </div>
  )
}

export default PlacePicker
