// Purpose: What each kind of news says, and its picture. The server sends only the type, names
// and values (backend/constants/notifications.js), so the words follow the reader's language.
import { jobTitle, rupees } from '../../utils/words'
import {
  AgreementIcon, ApplicationIcon, CancelledIcon, ContactIcon, DoneIcon, EditIcon, FinishedIcon, MessageIcon,
  MoneyIcon, NotificationIcon, OnlinePaymentIcon, RefusedIcon, ReopenIcon, StartIcon,
} from './icons'

const GOOD = 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-400'
const BAD = 'bg-red-100 dark:bg-red-500/15 text-red-700 dark:text-red-400'
const ASKS = 'bg-amber-100 dark:bg-amber-500/15 text-[#95541a] dark:text-amber-400'
const INFO = 'bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-400'

const KINDS = {
  newApplication: { Icon: ApplicationIcon, color: INFO, title: 'news.wantsWork', body: 'news.wantsWorkBody' },
  workerTookBack: { Icon: CancelledIcon, color: BAD, title: 'news.tookBack', body: 'news.tookBackBody' },
  workerLeft: { Icon: CancelledIcon, color: BAD, title: 'news.leftWork', body: 'news.leftWorkBody' },
  moneyConfirmed: { Icon: MoneyIcon, color: GOOD, title: 'news.theyGotMoney', body: 'news.theyGotMoneyBody' },
  hirerContact: { Icon: ContactIcon, color: ASKS, title: 'news.needsWorker', body: 'news.needsWorkerBody' },
  applicationAccepted: { Icon: AgreementIcon, color: GOOD, title: 'news.gotWork', body: 'news.gotWorkBody' },
  applicationRejected: { Icon: RefusedIcon, color: BAD, title: 'news.notChosen', body: 'news.notChosenBody' },
  markedAsLeft: { Icon: CancelledIcon, color: BAD, title: 'news.markedLeft', body: 'news.markedLeftBody' },
  jobChanged: { Icon: EditIcon, color: ASKS, title: 'news.jobChanged', body: 'news.jobChangedBody' },
  jobStarted: { Icon: StartIcon, color: GOOD, title: 'news.jobStarted', body: 'news.jobStartedBody' },
  jobFinished: { Icon: FinishedIcon, color: GOOD, title: 'news.jobFinished', body: 'news.jobFinishedBody' },
  jobClosed: { Icon: CancelledIcon, color: BAD, title: 'news.jobClosed', body: 'news.jobClosedBody' },
  jobDeleted: { Icon: CancelledIcon, color: BAD, title: 'news.jobClosed', body: 'news.jobClosedBody' },
  jobOpenedAgain: { Icon: ReopenIcon, color: INFO, title: 'news.openAgain', body: 'news.openAgainBody' },
  cashGiven: { Icon: MoneyIcon, color: ASKS, title: 'news.gotCash', body: 'news.gotCashBody' },
  paidOnline: { Icon: OnlinePaymentIcon, color: GOOD, title: 'news.gotOnline', body: 'news.gotOnlineBody' },
  newMessage: { Icon: MessageIcon, color: 'bg-purple-100 dark:bg-purple-500/15 text-purple-700 dark:text-purple-300' },
}

/** { Icon, color, title, body } for one piece of news, in words. */
export const newsInWords = ({ type, values }, t) => {
  // A message says who wrote, and what
  if (type === 'newMessage') return { ...KINDS.newMessage, title: values.name, body: values.text }
  // A kind this page does not know yet, because it was open while the website got a new version
  const { Icon, color, title, body } = KINDS[type] || { Icon: NotificationIcon, color: INFO, title: 'news.news' }
  const words = { name: values.name, job: jobTitle(values.job || ''), money: rupees(values.amount || 0) }
  return { Icon, color, title: t(title), body: body ? t(body, words) : values.name }
}
