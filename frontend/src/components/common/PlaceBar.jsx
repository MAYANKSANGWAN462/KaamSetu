// Purpose: Says which place a list is about and lets the person change it: the place of the
// phone, or a city from a simple list. Nobody has to answer before seeing the list.
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import useSpellings from '../../hooks/useSpellings'
import { cityLabel, findCities } from '../../utils/cities'
import { BIG_CITIES } from '../../utils/constants'
import { FindMeIcon, LoadingIcon, LocationIcon } from './icons'

/** kind: 'jobs' or 'workers'. A city is its English name and is shown in the chosen language. */
const PlaceBar = ({ kind, place, asking, problem, findMyPlace, pickCity, forget }) => {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const spellings = useSpellings(open)
  const words = typed.trim()
  const cities = words ? findCities(words, spellings, 10) : BIG_CITIES

  const close = () => { setOpen(false); setTyped('') }
  const near = async () => { if (await findMyPlace()) close() }

  return (
    <section className="panel" aria-label={t('common.place')}>
      <div className="flex flex-wrap items-center gap-3">
        <p className="flex min-w-0 flex-1 basis-48 items-center gap-3 text-base font-bold text-title">
          <LocationIcon className="h-6 w-6 flex-shrink-0 text-[#c8933a]" />
          {place?.city
            ? t(`${kind}.inCity`, { city: cityLabel(place.city) })
            : place ? t(`${kind}.nearYou`) : t(`${kind}.everywhere`)}
        </p>
        {!place && !open && (
          <button type="button" onClick={near} disabled={asking} className="btn btn-plain flex-1 whitespace-nowrap sm:flex-none">
            {asking ? <LoadingIcon className="h-5 w-5 animate-spin" /> : <FindMeIcon className="h-5 w-5 text-brand" />}
            {asking ? t('common.finding') : t('common.nearMe')}
          </button>
        )}
        <button type="button" aria-expanded={open} onClick={() => (open ? close() : setOpen(true))} className="btn btn-plain flex-1 whitespace-nowrap sm:flex-none">
          {open ? t('common.close') : place ? t('common.changePlace') : t('common.chooseCity')}
        </button>
      </div>

      {(open || problem) && (
        <div className="mt-4 space-y-4 border-t border-gray-200 pt-4 dark:border-white/10">
          {problem && (
            <p role="status" className="text-base font-semibold text-title">{t('common.noPlaceChooseCity')}</p>
          )}
          {open && (
            <button type="button" onClick={near} disabled={asking} className="btn btn-plain w-full">
              {asking ? <LoadingIcon className="h-5 w-5 animate-spin" /> : <FindMeIcon className="h-5 w-5 text-brand" />}
              {asking ? t('common.findingPlace') : t('common.useMyPlace')}
            </button>
          )}
          <div>
            <label htmlFor="city" className="field-label">{t('common.yourCity')}</label>
            <input id="city" value={typed} onFocus={() => setOpen(true)} onChange={(e) => setTyped(e.target.value)} placeholder={t('common.firstLetters')} autoComplete="off" className="field" />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {cities.map((city) => (
              <button key={city} type="button" aria-pressed={place?.city === city} onClick={() => { pickCity(city); close() }} className="choice min-h-12 justify-center text-center">
                {cityLabel(city)}
              </button>
            ))}
          </div>
          {words && !cities.length && (
            <button type="button" onClick={() => { pickCity(words); close() }} className="btn btn-plain w-full">{t('common.lookIn', { place: words })}</button>
          )}
          {place && (
            <button type="button" onClick={() => { forget(); close() }} className="btn btn-plain w-full">{t('common.showAllPlaces')}</button>
          )}
        </div>
      )}
    </section>
  )
}

export default PlaceBar
