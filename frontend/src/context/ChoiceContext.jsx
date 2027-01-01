// Purpose: What the person came for: "worker" (I want work) or "hirer" (I want a worker).
// It only decides which home screen and tab bar they see. It never allows or forbids
// anything: everyone can do both.
//
// Each phone keeps its own choice. The account's activeMode is the starting value on a new
// phone, and is brought up to date quietly in the background.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from './AuthContext'
import { authService } from '../services'

const KEY = 'kaamsetu-choice'
const isChoice = (value) => value === 'worker' || value === 'hirer'

const ChoiceContext = createContext(null)

export const useChoice = () => useContext(ChoiceContext)

const readSaved = () => {
  try {
    const saved = localStorage.getItem(KEY)
    return isChoice(saved) ? saved : null
  } catch {
    return null
  }
}

const save = (value) => {
  try {
    if (value) localStorage.setItem(KEY, value)
    else localStorage.removeItem(KEY)
  } catch {
    // Not kept after closing the website. Everything still works.
  }
}

export const ChoiceProvider = ({ children }) => {
  const { user } = useAuth()
  const [saved, setSaved] = useState(readSaved)
  const choice = saved ?? (isChoice(user?.activeMode) ? user.activeMode : null)
  const userId = user?._id

  const choose = useCallback((next) => {
    save(next)
    setSaved(next)
    if (userId) authService.updateActiveMode(next).catch(() => {})
  }, [userId])

  // Chosen before signing up: the new account does not know it yet.
  useEffect(() => {
    if (userId && saved && !user.activeMode) authService.updateActiveMode(saved).catch(() => {})
  }, [userId]) // eslint-disable-line react-hooks/exhaustive-deps

  // After signing out, the next person on this phone chooses for themselves.
  const lastUser = useRef(userId)
  useEffect(() => {
    if (lastUser.current && !userId) {
      save(null)
      setSaved(null)
    }
    lastUser.current = userId
  }, [userId])

  const value = useMemo(
    () => ({ choice, wantsWork: choice === 'worker', wantsWorker: choice === 'hirer', choose }),
    [choice, choose]
  )
  return <ChoiceContext.Provider value={value}>{children}</ChoiceContext.Provider>
}
