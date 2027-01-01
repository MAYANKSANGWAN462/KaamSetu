// Purpose: Says which place a list is about and lets the person change it: the place of the
// phone, or a city from a simple list. Nobody has to answer before seeing the list.
import { useState } from 'react'
import { BIG_CITIES, INDIAN_CITIES } from '../../utils/constants'
import { FindMeIcon, LoadingIcon, LocationIcon } from './icons'

const PlaceBar = ({ what, place, asking, problem, findMyPlace, pickCity, forget }) => {
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const words = typed.trim().toLowerCase()
  const cities = words ? INDIAN_CITIES.filter((city) => city.toLowerCase().includes(words)).slice(0, 10) : BIG_CITIES

  const close = () => { setOpen(false); setTyped('') }
  const near = async () => { if (await findMyPlace()) close() }

  return (
    <section className="panel" aria-label="Place">
      <div className="flex flex-wrap items-center gap-3">
        <p className="flex min-w-0 flex-1 basis-48 items-center gap-3 text-base font-bold text-title">
          <LocationIcon className="h-6 w-6 flex-shrink-0 text-[#c8933a]" />
          {place?.city ? `${what} in ${place.city}` : place ? `${what} near you` : `${what} in all places`}
        </p>
        {!place && !open && (
          <button type="button" onClick={near} disabled={asking} className="btn btn-plain flex-1 whitespace-nowrap sm:flex-none">
            {asking ? <LoadingIcon className="h-5 w-5 animate-spin" /> : <FindMeIcon className="h-5 w-5 text-brand" />}
            {asking ? 'Finding…' : 'Near me'}
          </button>
        )}
        <button type="button" aria-expanded={open} onClick={() => (open ? close() : setOpen(true))} className="btn btn-plain flex-1 whitespace-nowrap sm:flex-none">
          {open ? 'Close' : place ? 'Change place' : 'Choose a city'}
        </button>
      </div>

      {(open || problem) && (
        <div className="mt-4 space-y-4 border-t border-gray-200 pt-4 dark:border-white/10">
          {problem && (
            <p role="status" className="text-base font-semibold text-title">Your phone did not give your place. Choose your city here.</p>
          )}
          {open && (
            <button type="button" onClick={near} disabled={asking} className="btn btn-plain w-full">
              {asking ? <LoadingIcon className="h-5 w-5 animate-spin" /> : <FindMeIcon className="h-5 w-5 text-brand" />}
              {asking ? 'Finding your place…' : 'Use my place'}
            </button>
          )}
          <div>
            <label htmlFor="city" className="field-label">Your city</label>
            <input id="city" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Type the first letters" autoComplete="off" className="field" />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {cities.map((city) => (
              <button key={city} type="button" aria-pressed={place?.city === city} onClick={() => { pickCity(city); close() }} className="choice min-h-12 justify-center text-center">
                {city}
              </button>
            ))}
          </div>
          {words && !cities.length && (
            <button type="button" onClick={() => { pickCity(typed.trim()); close() }} className="btn btn-plain w-full">Look in “{typed.trim()}”</button>
          )}
          {place && (
            <button type="button" onClick={() => { forget(); close() }} className="btn btn-plain w-full">Show all places</button>
          )}
        </div>
      )}
    </section>
  )
}

export default PlaceBar
