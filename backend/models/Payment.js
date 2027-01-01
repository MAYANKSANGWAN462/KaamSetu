/** What a hirer paid a worker for one application. At most one payment for each. */
const { db } = require('../db');
const { rename, joined, part } = require('../db/rows');
const { isId } = require('../utils/ids');
const { toPaise, toRupees } = require('../utils/money');
const { toUser } = require('./User');
const { toJob } = require('./Job');

const ALL = [
  'id', 'job_id', 'application_id', 'hirer_id', 'worker_id', 'amount_paise', 'method', 'online_method', 'status', 'note',
  'worker_confirmed_at', 'razorpay_order_id', 'razorpay_payment_id', 'razorpay_signature', 'paid_at', 'created_at', 'updated_at'
];

const NAMES = {
  id: '_id',
  job_id: 'jobId',
  application_id: 'applicationId',
  hirer_id: 'hirerId',
  worker_id: 'workerId',
  method: 'method',
  online_method: 'onlineMethod',
  status: 'status',
  note: 'note',
  worker_confirmed_at: 'workerConfirmedAt',
  razorpay_order_id: 'razorpayOrderId',
  razorpay_payment_id: 'razorpayPaymentId',
  razorpay_signature: 'razorpaySignature',
  paid_at: 'paidAt',
  created_at: 'createdAt',
  updated_at: 'updatedAt'
};

/** Table row to API answer. Joined job, hirer and worker take the place of their IDs. */
function toPayment(row) {
  if (!row) return null;
  const payment = rename(row, NAMES);
  if ('amount_paise' in row) payment.amount = toRupees(row.amount_paise);
  const [job, hirer, worker] = [part(row, 'job'), part(row, 'hirer'), part(row, 'worker')];
  if (job) payment.jobId = toJob(job);
  if (hirer) payment.hirerId = toUser(hirer);
  if (worker) payment.workerId = toUser(worker);
  return payment;
}

const own = ALL.map((c) => `payments.${c}`);

/** `application` gives the job and both people, so they always belong together. */
async function createPayment(application, { amount, method, status, note, razorpayOrderId = null }, conn = db) {
  const [row] = await conn('payments')
    .insert({
      job_id: application.jobId,
      application_id: application._id,
      hirer_id: application.hirerId,
      worker_id: application.workerId,
      amount_paise: toPaise(amount),
      method,
      status,
      note,
      razorpay_order_id: razorpayOrderId
    })
    .returning(ALL);
  return toPayment(row);
}

const findOne = async (where, conn = db) => toPayment(await conn('payments').where(where).first(ALL));
const findPaymentById = async (id) => (isId(id) ? findOne({ id }) : null);
const findPaymentOfApplication = (applicationId, conn) => findOne({ application_id: applicationId }, conn);
const findPaymentOfOrder = async (applicationId, orderId) =>
  isId(applicationId) ? findOne({ application_id: applicationId, razorpay_order_id: String(orderId) }) : null;

const jobHasPayment = async (jobId, tx) => Boolean(await tx('payments').where({ job_id: jobId }).first('id'));

/** Null when the payment is no longer waiting for the worker, for example after a second tap. */
async function confirmCash(id, tx) {
  const [row] = await tx('payments')
    .where({ id, status: 'logged_by_hirer' })
    .update({ status: 'confirmed_by_worker', worker_confirmed_at: db.fn.now() })
    .returning(ALL);
  return toPayment(row);
}

/** Null when it was marked as paid already. */
async function markPaidOnline(id, { razorpayPaymentId, razorpaySignature, onlineMethod }, tx) {
  const [row] = await tx('payments')
    .where({ id })
    .whereNot({ status: 'paid_online' })
    .update({
      status: 'paid_online',
      razorpay_payment_id: razorpayPaymentId,
      razorpay_signature: razorpaySignature,
      online_method: onlineMethod,
      paid_at: db.fn.now()
    })
    .returning(ALL);
  return toPayment(row);
}

/** The same, reported by Razorpay itself. Null when no order is waiting for it. */
async function markOrderPaid(orderId, { razorpayPaymentId, onlineMethod }, tx) {
  const [row] = await tx('payments')
    .where({ razorpay_order_id: String(orderId), status: 'pending_online' })
    .update({ status: 'paid_online', razorpay_payment_id: razorpayPaymentId, online_method: onlineMethod, paid_at: db.fn.now() })
    .returning(ALL);
  return toPayment(row);
}

/* ─── Reading ─── */

/** All payments of a person, as the hirer or as the worker. */
async function listPaymentsOf(userId, side) {
  const rows = await db('payments')
    .join('jobs as job', 'job.id', 'payments.job_id')
    .join('users as hirer', 'hirer.id', 'payments.hirer_id')
    .join('users as worker', 'worker.id', 'payments.worker_id')
    .where(side === 'hirer' ? { 'payments.hirer_id': userId } : { 'payments.worker_id': userId })
    .select(
      ...own,
      ...joined('job', ['id', 'title', 'wage_paise', 'wage_unit', 'lat', 'lng', 'address']),
      ...joined('hirer', ['id', 'name', 'profile_photo']),
      ...joined('worker', ['id', 'name', 'profile_photo'])
    )
    .orderBy([{ column: 'payments.created_at', order: 'desc' }, { column: 'payments.id', order: 'desc' }]);
  return rows.map(toPayment);
}

/** Rupees that really changed hands: cash the worker confirmed, and paid online. */
async function sumConfirmed(userId, side) {
  const [{ total }] = await db('payments')
    .where(side === 'hirer' ? { hirer_id: userId } : { worker_id: userId })
    .whereIn('status', ['confirmed_by_worker', 'paid_online'])
    .select(db.raw('coalesce(sum(amount_paise), 0) AS total'));
  return toRupees(total);
}

async function listPaymentsOfJob(jobId) {
  const rows = await db('payments')
    .join('users as worker', 'worker.id', 'payments.worker_id')
    .where('payments.job_id', jobId)
    .select(...own, ...joined('worker', ['id', 'name', 'profile_photo']))
    .orderBy(['payments.created_at', 'payments.id']);
  return rows.map(toPayment);
}

const findPaymentWithPeople = async (applicationId) =>
  toPayment(
    await db('payments')
      .join('users as hirer', 'hirer.id', 'payments.hirer_id')
      .join('users as worker', 'worker.id', 'payments.worker_id')
      .where('payments.application_id', applicationId)
      .select(...own, ...joined('hirer', ['id', 'name']), ...joined('worker', ['id', 'name']))
      .first()
  );

module.exports = {
  createPayment,
  findPaymentById,
  findPaymentOfApplication,
  findPaymentOfOrder,
  jobHasPayment,
  confirmCash,
  markPaidOnline,
  markOrderPaid,
  listPaymentsOf,
  sumConfirmed,
  listPaymentsOfJob,
  findPaymentWithPeople
};
