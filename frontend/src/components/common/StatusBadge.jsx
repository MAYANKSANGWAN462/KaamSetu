// Purpose: How a job or an application stands, in plain words. `words` is a key in locales/.
import { useTranslation } from 'react-i18next'
import {
  CancelledIcon, DoneIcon, FinishedIcon, PeopleIcon, RefusedIcon, StartIcon, WaitingIcon,
} from './icons'

const GREEN = 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
const BLUE = 'bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300'
const AMBER = 'bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200'
const GREY = 'bg-gray-200 text-gray-700 dark:bg-white/10 dark:text-gray-200'

const JOB = {
  open: { words: 'jobs.status.open', look: GREEN, Icon: DoneIcon },
  filled: { words: 'jobs.status.filled', look: BLUE, Icon: PeopleIcon },
  in_progress: { words: 'jobs.status.in_progress', look: BLUE, Icon: StartIcon },
  completed: { words: 'jobs.status.completed', look: AMBER, Icon: FinishedIcon },
  cancelled: { words: 'jobs.status.cancelled', look: GREY, Icon: CancelledIcon },
}

// For the worker, then for the hirer who looks at the worker
const APPLICATION = {
  pending: { words: 'jobs.asked.pending', hirerWords: 'jobs.askedHirer.pending', look: AMBER, Icon: WaitingIcon },
  accepted: { words: 'jobs.asked.accepted', hirerWords: 'jobs.askedHirer.accepted', look: GREEN, Icon: DoneIcon },
  rejected: { words: 'jobs.asked.rejected', hirerWords: 'jobs.askedHirer.rejected', look: GREY, Icon: RefusedIcon },
  withdrawn: { words: 'jobs.asked.withdrawn', hirerWords: 'jobs.askedHirer.withdrawn', look: GREY, Icon: CancelledIcon },
  abandoned: { words: 'jobs.asked.abandoned', hirerWords: 'jobs.askedHirer.abandoned', look: GREY, Icon: CancelledIcon },
}

const Badge = ({ words, look, Icon }) => {
  const { t } = useTranslation()
  return (
    <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-base font-bold ${look}`}>
      <Icon className="h-4 w-4 flex-shrink-0" />
      {t(words)}
    </span>
  )
}

export const JobStatus = ({ status }) => <Badge {...(JOB[status] || JOB.open)} />

export const ApplicationStatus = ({ status, forHirer = false }) => {
  const { hirerWords, words, ...look } = APPLICATION[status] || APPLICATION.pending
  return <Badge {...look} words={forHirer ? hirerWords : words} />
}

/** Whether a worker is free. Busy people can still be contacted. */
export const FreeStatus = ({ isFree }) => (
  <Badge {...(isFree
    ? { words: 'workers.free', look: GREEN, Icon: DoneIcon }
    : { words: 'workers.busy', look: GREY, Icon: WaitingIcon })} />
)
