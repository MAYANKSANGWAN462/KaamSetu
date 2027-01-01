// Purpose: How a job or an application stands, in plain words. The only place with these words.
import {
  CancelledIcon, DoneIcon, FinishedIcon, PeopleIcon, RefusedIcon, StartIcon, WaitingIcon,
} from './icons'

const GREEN = 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
const BLUE = 'bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300'
const AMBER = 'bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200'
const GREY = 'bg-gray-200 text-gray-700 dark:bg-white/10 dark:text-gray-200'

const JOB = {
  open: { words: 'Open', look: GREEN, Icon: DoneIcon },
  filled: { words: 'Workers found', look: BLUE, Icon: PeopleIcon },
  in_progress: { words: 'Work going on', look: BLUE, Icon: StartIcon },
  completed: { words: 'Work finished', look: AMBER, Icon: FinishedIcon },
  cancelled: { words: 'Closed', look: GREY, Icon: CancelledIcon },
}

// For the worker, then for the hirer who looks at the worker
const APPLICATION = {
  pending: { words: 'Waiting for answer', hirerWords: 'Waiting for you', look: AMBER, Icon: WaitingIcon },
  accepted: { words: 'You got the work', hirerWords: 'You took this worker', look: GREEN, Icon: DoneIcon },
  rejected: { words: 'Not chosen', hirerWords: 'You said no', look: GREY, Icon: RefusedIcon },
  withdrawn: { words: 'You took it back', hirerWords: 'Took it back', look: GREY, Icon: CancelledIcon },
  abandoned: { words: 'Left the work', hirerWords: 'Left the work', look: GREY, Icon: CancelledIcon },
}

const Badge = ({ words, look, Icon }) => (
  <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-base font-bold ${look}`}>
    <Icon className="h-4 w-4 flex-shrink-0" />
    {words}
  </span>
)

export const JobStatus = ({ status }) => <Badge {...(JOB[status] || JOB.open)} />

export const ApplicationStatus = ({ status, forHirer = false }) => {
  const { hirerWords, words, ...look } = APPLICATION[status] || APPLICATION.pending
  return <Badge {...look} words={forHirer ? hirerWords : words} />
}

/** Whether a worker is free. Busy people can still be contacted. */
export const FreeStatus = ({ isFree }) => (
  <Badge {...(isFree
    ? { words: 'Free for work', look: GREEN, Icon: DoneIcon }
    : { words: 'Busy now', look: GREY, Icon: WaitingIcon })} />
)
