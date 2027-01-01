// Purpose: Reads text aloud with the phone's own voice.
import { useCallback, useEffect, useRef, useState } from 'react'

const LANGUAGE = 'en' // session 4 takes this from the chosen language
const speech = typeof window !== 'undefined' ? window.speechSynthesis : undefined

const findVoice = () => {
  const voices = speech?.getVoices() || []
  const fitting = voices.filter((voice) => voice.lang.toLowerCase().startsWith(LANGUAGE))
  return fitting.find((voice) => /[-_]in$/i.test(voice.lang)) || fitting[0] || null
}

/** canSpeak is false when the phone has no voice for the language. Show no button then. */
const useSpeech = () => {
  const [voice, setVoice] = useState(findVoice)
  const [speaking, setSpeaking] = useState(false)
  const current = useRef(null)

  // Phones load their voices a moment after the page
  useEffect(() => {
    if (!speech?.addEventListener) return undefined
    const update = () => setVoice(findVoice())
    update()
    speech.addEventListener('voiceschanged', update)
    return () => speech.removeEventListener('voiceschanged', update)
  }, [])

  const stop = useCallback(() => {
    if (!current.current) return
    current.current = null
    speech.cancel()
    setSpeaking(false)
  }, [])

  const speak = useCallback((text) => {
    speech.cancel() // another card may still be reading
    const words = new SpeechSynthesisUtterance(text)
    words.voice = voice
    words.lang = voice.lang
    words.rate = 0.9
    const end = () => {
      if (current.current !== words) return
      current.current = null
      setSpeaking(false)
    }
    words.onend = end
    words.onerror = end
    current.current = words
    setSpeaking(true)
    speech.speak(words)
  }, [voice])

  useEffect(() => stop, [stop])

  return { canSpeak: Boolean(voice), speaking, speak, stop }
}

export default useSpeech
