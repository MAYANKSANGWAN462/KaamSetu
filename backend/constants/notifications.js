/**
 * Every kind of news. The website writes the sentence for each one, in the reader's language:
 * frontend/src/locales/<language>/news.json and components/common/news.js.
 */
const NEWS_TYPES = [
  // For the person who gives the work
  'newApplication', 'workerTookBack', 'workerLeft', 'moneyConfirmed',
  // For the person who wants the work
  'hirerContact', 'applicationAccepted', 'applicationRejected', 'markedAsLeft',
  'jobChanged', 'jobStarted', 'jobFinished', 'jobClosed', 'jobOpenedAgain', 'jobDeleted',
  'cashGiven', 'paidOnline',
  // For both
  'newMessage'
];

/** Everything that open screens are told about. `payment.disputed` waits for session 7. */
const CHANGES = [
  'application.new', 'application.accepted', 'application.rejected', 'application.withdrawn',
  'application.left', 'application.abandoned', 'application.reset', 'contact.new',
  'job.new', 'job.edited', 'job.filled', 'job.started', 'job.completed', 'job.closed', 'job.reopened', 'job.deleted',
  'payment.recorded', 'payment.started', 'payment.paid', 'payment.confirmed', 'payment.disputed',
  'message.new', 'message.read', 'message.deleted',
  'profile.changed', 'review.changed',
  'news.new', 'news.read'
];

module.exports = { NEWS_TYPES, CHANGES };
