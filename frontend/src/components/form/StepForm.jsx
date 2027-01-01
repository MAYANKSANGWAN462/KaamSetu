// Purpose: A form with one question group on each screen. The step is part of the address
// (?step=2), so the phone's own Back button goes one step back and never loses the form.
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import BackButton from '../common/BackButton'
import { ErrorIcon, LoadingIcon, NextIcon } from '../common/icons'

/**
 * steps: [{ title, missing, content }]. `missing` says what is not filled in yet, or is empty.
 * onFinish(leave): save, then call leave('/address') to open the next page.
 */
const StepForm = ({ steps, onFinish, finishWords, busy = false, error = '' }) => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const [asked, setAsked] = useState(false) // "missing" shows only after a try to go on
  const heading = useRef(null)
  const first = useRef(true)

  // Nobody lands on step 3 while step 1 is empty
  const firstMissing = steps.findIndex((step) => step.missing)
  const furthest = firstMissing === -1 ? steps.length - 1 : firstMissing
  const index = Math.min(Math.max(0, (parseInt(params.get('step'), 10) || 1) - 1), furthest)
  const { title, missing, content } = steps[index]
  const isLast = index === steps.length - 1
  const depth = location.state?.depth || 0 // steps taken forward, each one entry in the history

  useEffect(() => {
    setAsked(false)
    if (first.current) { first.current = false; return }
    window.scrollTo({ top: 0, behavior: 'instant' })
    heading.current?.focus({ preventScroll: true })
  }, [index])

  const stepTo = (next, options) => navigate({ pathname: location.pathname, search: `?step=${next + 1}` }, options)

  const back = () => {
    if (depth > 0) navigate(-1)
    else stepTo(index - 1, { replace: true })
  }

  // Takes the steps out of the history first. Otherwise Back from the next page would open
  // the form again, empty.
  const leave = (to) => {
    const open = () => navigate(to, { replace: true })
    if (!depth) return open()
    window.addEventListener('popstate', () => setTimeout(open), { once: true })
    return navigate(-depth)
  }

  const next = (event) => {
    event.preventDefault()
    if (busy) return
    if (missing) setAsked(true)
    else if (isLast) onFinish(leave)
    else stepTo(index + 1, { state: { depth: depth + 1 } })
  }

  const problem = asked && missing ? missing : error

  return (
    <form onSubmit={next} noValidate>
      <BackButton onClick={index > 0 ? back : undefined} />
      <p className="text-base font-semibold text-soft">{t('common.step', { step: index + 1, total: steps.length })}</p>
      <div aria-hidden="true" className="mb-5 mt-2 flex gap-2">
        {steps.map((_, i) => (
          <span key={i} className={`h-2 flex-1 rounded-full ${i <= index ? 'bg-[#a8601f] dark:bg-[#e0a458]' : 'bg-gray-200 dark:bg-white/15'}`} />
        ))}
      </div>
      <h1 ref={heading} tabIndex={-1} className="mb-5 text-2xl font-black text-title outline-none">{title}</h1>

      {content}

      {problem && (
        <p role="alert" className="mt-5 flex items-center gap-3 rounded-2xl bg-red-50 dark:bg-red-500/10 px-4 py-3 text-base font-semibold text-red-800 dark:text-red-200">
          <ErrorIcon className="h-5 w-5 flex-shrink-0" />
          {problem}
        </p>
      )}
      <button type="submit" disabled={busy} className="btn btn-main btn-big mt-5">
        {busy && <LoadingIcon className="h-5 w-5 animate-spin" />}
        {busy ? t('common.saving') : isLast ? finishWords : t('common.next')}
        {!busy && !isLast && <NextIcon className="h-5 w-5" />}
      </button>
    </form>
  )
}

export default StepForm
