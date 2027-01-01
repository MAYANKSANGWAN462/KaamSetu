// Purpose: All ways to write the cities. Downloaded when `wanted` becomes true. Until then,
// and without internet, the names in the chosen language are searched.
import { useEffect, useState } from 'react'
import { loadSpellings } from '../utils/cities'

const NONE = {}

const useSpellings = (wanted) => {
  const [spellings, setSpellings] = useState(NONE)
  useEffect(() => {
    if (!wanted || spellings !== NONE) return undefined
    let gone = false
    loadSpellings().then((found) => { if (!gone) setSpellings(found) }).catch(() => {})
    return () => { gone = true }
  }, [wanted, spellings])
  return spellings
}

export default useSpellings
