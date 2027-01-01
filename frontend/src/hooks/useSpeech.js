// Purpose: Reads text aloud with the phone's own voice.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

const speech = typeof window !== 'undefined' ? window.speechSynthesis : undefined

const findVoice = (language) => {
  const voices = speech?.getVoices() || []
  const fitting = voices.filter((voice) => voice.lang.toLowerCase().split(/[-_]/)[0] === language)
  return fitting.find((voice) => /[-_]in$/i.test(voice.lang)) || fitting[0] || null
}

/** canSpeak is false when the phone has no voice for the chosen language. Show no button then. */
const useSpeech = () => {
  const { language } = useTranslation().i18n
  const [voice, setVoice] = useState(() => findVoice(language))
  const [speaking, setSpeaking] = useState(false)
  const current = useRef(null)

  // Phones load their voices a moment after the page
  useEffect(() => {
    const update = () => setVoice(findVoice(language))
    update()
    if (!speech?.addEventListener) return undefined
    speech.addEventListener('voiceschanged', update)
    return () => speech.removeEventListener('voiceschanged', update)
  }, [language])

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

  // Leaving the page, or another language, ends the reading
  useEffect(() => stop, [stop, language])

  return { canSpeak: Boolean(voice), speaking, speak, stop }
}

export default useSpeech
