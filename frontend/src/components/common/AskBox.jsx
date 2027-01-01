// Purpose: Asks "are you sure" inside the page, with two clear buttons. Replaces
// window.confirm everywhere. Put it where the button that opened it was. Red is for things that
// take something away. `calm` is for a good step, such as finishing the work.
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { LoadingIcon } from './icons'

const AskBox = ({ question, note, yes, no, onYes, onNo, busy = false, calm = false }) => {
  const { t } = useTranslation()
  const box = useRef(null)
  useEffect(() => {
    box.current?.focus({ preventScroll: true })
    box.current?.scrollIntoView({ block: 'nearest' })
  }, [])

  return (
    <div
      ref={box}
      tabIndex={-1}
      role="group"
      aria-label={question}
      className={`w-full rounded-2xl border-2 p-4 outline-none ${
        calm
          ? 'border-[#a8601f] bg-[#fff6e8] dark:border-[#e0a458] dark:bg-[#e0a458]/10'
          : 'border-red-700/40 bg-red-50 dark:border-red-400/50 dark:bg-red-500/10'
      }`}
    >
      <p className="text-base font-bold text-title">{question}</p>
      {note && <p className="mt-1 text-base text-soft">{note}</p>}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <button type="button" onClick={onNo} disabled={busy} className="btn btn-plain">{no || t('common.noGoBack')}</button>
        <button type="button" onClick={onYes} disabled={busy} className={`btn ${calm ? 'btn-main' : 'btn-danger'}`}>
          {busy && <LoadingIcon className="h-5 w-5 animate-spin" />}
          {yes}
        </button>
      </div>
    </div>
  )
}

export default AskBox
