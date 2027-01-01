// Purpose: A value that is still there after the person leaves and comes back.
// clear() forgets the saved copy, for example after a form was sent.
import { useCallback, useState } from 'react'

const read = (key, initialValue) => {
  try {
    const saved = window.localStorage.getItem(key)
    return saved ? JSON.parse(saved) : initialValue
  } catch {
    return initialValue
  }
}

const useLocalStorage = (key, initialValue) => {
  const [value, setValue] = useState(() => read(key, initialValue))

  // Saved only when something changes, so opening a form and leaving it stores nothing.
  const save = useCallback((next) => {
    setValue((before) => {
      const after = typeof next === 'function' ? next(before) : next
      try {
        window.localStorage.setItem(key, JSON.stringify(after))
      } catch {
        // No room or not allowed on this phone. The form itself still works.
      }
      return after
    })
  }, [key])

  const clear = useCallback(() => {
    try {
      window.localStorage.removeItem(key)
    } catch {
      // Nothing was saved then.
    }
  }, [key])

  return [value, save, clear]
}

export default useLocalStorage
