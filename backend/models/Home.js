/**
 * The one thing a person should see first on their home screen. Each function returns what the
 * screen needs to write its sentence, or null. The sentence itself belongs to the website and
 * the phone app, because it depends on the language.
 */
const { db } = require('../db');
const { makeConversationId } = require('../utils/conversationId');
const { toRupees } = require('../utils/money');

/** Rows name the other person "person_id" and "person_name", and the job "job_id" and "job_title". */
function attention(type, me, row) {
  if (!row) return null;
  const { person_id: personId, person_name: personName, job_id: jobId, job_title: jobTitle, category } = row;
  return {
    type,
    personId,
    personName,
    conversationId: makeConversationId(me, personId),
    ...(jobId ? { jobId, jobTitle, category } : {}),
    ...('amount_paise' in row ? { paymentId: row.payment_id, amount: toRupees(row.amount_paise) } : {}),
    ...('waiting' in row ? { waiting: row.waiting } : {})
  };
}

const JOB = ['job.id as job_id', 'job.title as job_title', 'job.category'];
const PERSON = ['person.id as person_id', 'person.name as person_name'];

/** The hirer says they paid in cash. The worker has not answered yet. */
const moneyToConfirm = async (me) =>
  attention(
    'confirmMoney',
    me,
    await db('payments')
      .join('jobs as job', 'job.id', 'payments.job_id')
      .join('users as person', 'person.id', 'payments.hirer_id')
      .where({ 'payments.worker_id': me, 'payments.status': 'logged_by_hirer' })
      .orderBy('payments.created_at')
      .first(...JOB, ...PERSON, 'payments.id as payment_id', 'payments.amount_paise')
  );

/** Accepted for work that has not started, and the worker has not written since. */
const acceptedWork = async (me) =>
  attention(
    'accepted',
    me,
    await db('applications as a')
      .join('jobs as job', 'job.id', 'a.job_id')
      .join('users as person', 'person.id', 'a.hirer_id')
      .where({ 'a.worker_id': me, 'a.status': 'accepted' })
      .whereIn('job.status', ['open', 'filled'])
      .whereNotExists(
        db('messages as m')
          .select('m.id')
          .where('m.sender_id', me)
          .whereRaw('m.receiver_id = a.hirer_id AND m.created_at > a.updated_at')
      )
      .orderBy('a.updated_at', 'desc')
      .first(...JOB, ...PERSON)
  );

const unreadMessage = async (me) =>
  attention(
    'message',
    me,
    await db('messages')
      .join('users as person', 'person.id', 'messages.sender_id')
      .where({ 'messages.receiver_id': me, 'messages.is_read': false })
      .orderBy('messages.created_at', 'desc')
      .first(...PERSON)
  );

/** Someone wants the work and waits for an answer. The longest waiting one, and how many wait for that job. */
const waitingWorker = async (me) =>
  attention(
    'newWorker',
    me,
    await db('applications as a')
      .join('jobs as job', 'job.id', 'a.job_id')
      .join('users as person', 'person.id', 'a.worker_id')
      .where({ 'a.hirer_id': me, 'a.status': 'pending', 'job.status': 'open' })
      .orderBy('a.created_at')
      .first(
        ...JOB,
        ...PERSON,
        db.raw("(SELECT count(*) FROM applications AS w WHERE w.job_id = job.id AND w.status = 'pending') AS waiting")
      )
  );

/** The work is finished, and nothing is written down about the money. */
const workerToPay = async (me) =>
  attention(
    'payWorker',
    me,
    await db('applications as a')
      .join('jobs as job', 'job.id', 'a.job_id')
      .join('users as person', 'person.id', 'a.worker_id')
      .leftJoin('payments as p', 'p.application_id', 'a.id')
      .where({ 'a.hirer_id': me, 'a.status': 'accepted', 'job.status': 'completed' })
      // An online payment that was started and never finished is not paid.
      .where((q) => q.whereNull('p.id').orWhere('p.status', 'pending_online'))
      .orderBy('job.updated_at')
      .first(...JOB, ...PERSON)
  );

/** All workers are found, and the work has not started. */
const workToStart = async (me) =>
  attention(
    'startWork',
    me,
    await db('applications as a')
      .join('jobs as job', 'job.id', 'a.job_id')
      .join('users as person', 'person.id', 'a.worker_id')
      .where({ 'a.hirer_id': me, 'a.status': 'accepted', 'job.status': 'filled' })
      .orderBy('job.updated_at')
      .first(...JOB, ...PERSON)
  );

module.exports = { moneyToConfirm, acceptedWork, unreadMessage, waitingWorker, workerToPay, workToStart };
