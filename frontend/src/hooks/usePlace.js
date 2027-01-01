// Purpose: Where the person looks for work or workers: the place of their phone, a city they
// picked, or nothing yet. The phone is asked only after the person taps "Use my place".
import { useCallback, useEffect, useState } from 'react'

const KEY = 'kaamsetu-place'

const read = () => {
  try {
    localStorage.removeItem('geoLocation') // what version 1 kept
    const place = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (typeof place?.city === 'string') return { city: place.city }
    if (Number.isFinite(place?.lat) && Number.isFinite(place?.lng)) return { lat: place.lat, lng: place.lng }
  } catch {
    // Unreadable is the same as nothing yet
  }
  return null
}

const askThePhone = () =>
  new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null)
    return navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
      () => resolve(null),
      { timeout: 10000, maximumAge: 5 * 60 * 1000 }
    )
  })

/** place: { lat, lng }, { city } or null. problem: true after the phone gave no place. */
const usePlace = () => {
  const [place, setPlace] = useState(read)
  const [asking, setAsking] = useState(false)
  const [problem, setProblem] = useState(false)

  const change = useCallback((next) => {
    setPlace(next)
    setProblem(false)
    try {
      if (next) localStorage.setItem(KEY, JSON.stringify(next))
      else localStorage.removeItem(KEY)
    } catch {
      // Not kept after closing the website
    }
  }, [])

  const findMyPlace = useCallback(async () => {
    setAsking(true)
    const found = await askThePhone()
    setAsking(false)
    if (found) change(found)
    else setProblem(true)
    return found
  }, [change])

  // People move. A place from the phone is looked up again on the next visit. Nothing is
  // asked then, because the person allowed it before.
  useEffect(() => {
    if (place?.lat === undefined) return undefined
    let gone = false
    askThePhone().then((found) => {
      if (gone || !found) return
      const moved = Math.abs(found.lat - place.lat) + Math.abs(found.lng - place.lng) > 0.005
      if (moved) change(found)
    })
    return () => { gone = true }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return { place, asking, problem, findMyPlace, pickCity: (city) => change({ city }), forget: () => change(null) }
}

export default usePlace
