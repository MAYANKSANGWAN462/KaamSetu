const crypto = require('crypto');
const { db } = require('../db');
const Payment = require('../models/Payment');
const { findApplicationById, lockApplication } = require('../models/Application');
const { findJobById, lockJob } = require('../models/Job');
const { getRazorpay } = require('../config/razorpay');
const { Refusal, sendError } = require('../utils/answers');
const { describeForLog } = require('../utils/dbErrors');
const { sendLive } = require('../utils/live');
const { toPaise } = require('../utils/money');
const { readSide } = require('../utils/side');

/* ─── helpers ─────────────────────────────────────────────── */

const ALREADY_LOGGED = 'Payment already logged for this application';

/** The application, when this person may pay for it. Throws the refusal otherwise. */
async function findApplicationToPay(applicationId, user) {
  const application = await findApplicationById(applicationId);
  if (!application) throw new Refusal(404, 'Application not found');
  if (user.role !== 'admin' && application.hirerId !== user._id) throw new Refusal(403, 'Not authorized');
  return application;
}

/** Validate that the job is completed and application is accepted before any payment. */
function assertPaymentReady(application, job) {
  if (application.status !== 'accepted') {
    throw new Refusal(400, 'Payment can only be logged for accepted applications');
  }
  if (!job) throw new Refusal(400, 'Associated job not found');
  if (job.status !== 'completed') {
    throw new Refusal(400, 'Payment can only be logged after the job is marked complete');
  }
}

const readNote = (value) => String(value || '').trim().slice(0, 300);

/** What both people receive live about a payment. */
const liveDetails = (payment) => ({
  paymentId: payment._id,
  applicationId: payment.applicationId,
  jobId: payment.jobId,
  amount: payment.amount,
  method: payment.method
});

/* ─── POST /api/payments ──────────────────────────────────── */
// Hirer logs a CASH payment after job is completed

const logPayment = async (req, res) => {
  try {
    const { applicationId, amount, note } = req.body;

    if (!applicationId || amount == null) {
      return res.status(400).json({ success: false, message: 'applicationId and amount are required' });
    }

    const amountNum = Number(amount);
    if (!Number.isFinite(amountNum) || amountNum < 0) {
      return res.status(400).json({ success: false, message: 'amount must be a non-negative number' });
    }
    if (amountNum === 0) {
      return res.status(400).json({ success: false, message: 'amount must be a positive number' });
    }

    const { _id, jobId } = await findApplicationToPay(applicationId, req.user);

    const payment = await db.transaction(async (tx) => {
      const job = jobId && (await lockJob(jobId, tx, 'share'));
      const application = await lockApplication(_id, tx);
      if (!application) throw new Refusal(404, 'Application not found');
      assertPaymentReady(application, job);

      const existing = await Payment.findPaymentOfApplication(_id, tx);
      if (existing) throw new Refusal(409, ALREADY_LOGGED, { data: existing });

      return Payment.createPayment(
        application,
        { amount: amountNum, method: 'cash', status: 'logged_by_hirer', note: readNote(note) },
        tx
      );
    });

    sendLive(payment.workerId, 'paymentLogged', liveDetails(payment));

    return res.status(201).json({ success: true, message: 'Cash payment logged successfully', data: payment });
  } catch (error) {
    return sendError(res, 'logPayment', error);
  }
};

/* ─── POST /api/payments/create-order ─────────────────────── */
// Hirer initiates an ONLINE payment — creates a Razorpay order

const orderDetails = (payment) => ({
  orderId: payment.razorpayOrderId,
  amount: toPaise(payment.amount), // Razorpay counts in paise
  currency: 'INR',
  key: process.env.RAZORPAY_KEY_ID,
  paymentId: payment._id
});

/** An order that was started and not paid is used again. Any other payment ends the request. */
function reuseOrder(res, existing) {
  if (existing.status !== 'pending_online' || !existing.razorpayOrderId) {
    throw new Refusal(409, ALREADY_LOGGED, { data: existing });
  }
  return res.json({ success: true, message: 'Existing pending order returned', data: orderDetails(existing) });
}

const createOrder = async (req, res) => {
  try {
    const { applicationId, amount, note } = req.body;

    if (!applicationId || amount == null) {
      return res.status(400).json({ success: false, message: 'applicationId and amount are required' });
    }

    const amountNum = Number(amount);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      return res.status(400).json({ success: false, message: 'amount must be a positive number' });
    }
    const amountPaise = toPaise(amountNum);

    const application = await findApplicationToPay(applicationId, req.user);
    assertPaymentReady(application, application.jobId && (await findJobById(application.jobId)));

    const existing = await Payment.findPaymentOfApplication(application._id);
    if (existing) return reuseOrder(res, existing);

    // No transaction is open here: Razorpay can take seconds to answer.
    const order = await getRazorpay().orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: `app_${application._id.slice(-8)}_${Date.now()}`,
      notes: {
        applicationId: application._id,
        jobId: application.jobId,
        hirerId: application.hirerId,
        workerId: application.workerId
      }
    });

    // Save a pending payment record so we can verify later
    let payment;
    try {
      payment = await Payment.createPayment(application, {
        amount: amountNum,
        method: 'online',
        status: 'pending_online',
        note: readNote(note),
        razorpayOrderId: order.id
      });
    } catch (error) {
      // A second tap was faster. Its order is the one that counts.
      const faster = error.code === '23505' && (await Payment.findPaymentOfApplication(application._id));
      if (faster) return reuseOrder(res, faster);
      throw error;
    }

    return res.status(201).json({
      success: true,
      message: 'Razorpay order created',
      data: orderDetails(payment)
    });
  } catch (error) {
    return sendError(res, 'createOrder', error);
  }
};

/* ─── POST /api/payments/verify ──────────────────────────── */
// Frontend calls this after Razorpay checkout completes —
// verifies HMAC signature and marks payment as paid.

const verifyPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, applicationId } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !applicationId) {
      return res.status(400).json({ success: false, message: 'razorpay_order_id, razorpay_payment_id, razorpay_signature, and applicationId are required' });
    }

    // Verify HMAC-SHA256 signature
    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (expectedSignature !== razorpay_signature) {
      return res.status(400).json({ success: false, message: 'Payment verification failed — invalid signature' });
    }

    const found = await Payment.findPaymentOfOrder(applicationId, razorpay_order_id);
    if (!found) {
      return res.status(404).json({ success: false, message: 'Payment record not found' });
    }
    if (found.hirerId !== req.user._id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const alreadyVerified = (payment) =>
      res.json({ success: true, message: 'Payment already verified', data: payment });
    if (found.status === 'paid_online') return alreadyVerified(found);

    // Optionally fetch detailed payment info from Razorpay to get onlineMethod
    let onlineMethod = null;
    try {
      const rpPayment = await getRazorpay().payments.fetch(razorpay_payment_id);
      onlineMethod = rpPayment.method || null; // 'upi', 'card', 'netbanking', 'wallet'
    } catch {
      // Non-fatal — method enrichment is optional
    }

    const payment = await Payment.markPaidOnline(found._id, {
      razorpayPaymentId: String(razorpay_payment_id),
      razorpaySignature: razorpay_signature,
      onlineMethod
    });
    // Razorpay's own report (the webhook) can arrive first.
    if (!payment) return alreadyVerified(await Payment.findPaymentById(found._id));

    sendLive(payment.workerId, 'paymentLogged', { ...liveDetails(payment), status: 'paid_online' });
    sendLive(payment.hirerId, 'paymentConfirmed', liveDetails(payment));

    return res.json({ success: true, message: 'Payment verified and confirmed', data: payment });
  } catch (error) {
    return sendError(res, 'verifyPayment', error);
  }
};

/* ─── POST /api/payments/webhook ─────────────────────────── */
// Razorpay webhook — handles async payment events as a fallback

const handleWebhook = (req, res) => {
  try {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const signature = req.headers['x-razorpay-signature'];

    if (!secret || !signature) {
      return res.status(400).json({ success: false, message: 'Webhook secret or signature missing' });
    }

    // Must verify against the raw request bytes, not re-serialized JSON
    const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body));
    const expectedSig = crypto
      .createHmac('sha256', secret)
      .update(rawBody)
      .digest('hex');

    if (expectedSig !== signature) {
      return res.status(400).json({ success: false, message: 'Invalid webhook signature' });
    }

    const payload = req.body.payload?.payment?.entity;

    if (req.body.event === 'payment.captured' && payload) {
      // Saved after the answer: Razorpay only wants to know that the report arrived.
      Payment.markOrderPaid(payload.order_id, { razorpayPaymentId: payload.id, onlineMethod: payload.method })
        .then((payment) => {
          if (payment) sendLive(payment.workerId, 'paymentLogged', { ...liveDetails(payment), status: 'paid_online' });
        })
        .catch((error) => console.error('[webhook] DB update failed:', describeForLog(error)));
    }

    return res.json({ success: true });
  } catch (error) {
    return sendError(res, 'handleWebhook', error);
  }
};

/* ─── PUT /api/payments/:id/confirm ──────────────────────── */
// Worker confirms they received a CASH payment

const confirmPayment = async (req, res) => {
  try {
    const found = await Payment.findPaymentById(req.params.id);
    if (!found) return res.status(404).json({ success: false, message: 'Payment not found' });

    if (req.user.role !== 'admin' && found.workerId !== req.user._id) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    if (found.method !== 'cash') {
      return res.status(400).json({ success: false, message: 'Only cash payments need manual worker confirmation' });
    }

    const payment = await Payment.confirmCash(found._id);
    if (!payment) {
      return res.status(400).json({ success: false, message: 'Payment is already confirmed or disputed' });
    }

    sendLive(payment.hirerId, 'paymentConfirmed', liveDetails(payment));

    return res.json({ success: true, message: 'Payment confirmed. Thank you!', data: payment });
  } catch (error) {
    return sendError(res, 'confirmPayment', error);
  }
};

/* ─── GET /api/payments/mine?as=worker|hirer ──────────────── */
// confirmedTotal: what really changed hands, in rupees. Cash counts after the worker said yes.

const getMyPayments = async (req, res) => {
  try {
    const side = readSide(req.query.as);
    const [data, confirmedTotal] = await Promise.all([
      Payment.listPaymentsOf(req.user._id, side),
      Payment.sumConfirmed(req.user._id, side)
    ]);
    return res.json({ success: true, data, confirmedTotal });
  } catch (error) {
    return sendError(res, 'getMyPayments', error);
  }
};

/* ─── GET /api/payments/job/:jobId ───────────────────────── */

const getJobPayments = async (req, res) => {
  try {
    const job = await findJobById(req.params.jobId);
    if (!job) return res.status(404).json({ success: false, message: 'Job not found' });
    if (job.hirerId !== req.user._id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }
    return res.json({ success: true, data: await Payment.listPaymentsOfJob(job._id) });
  } catch (error) {
    return sendError(res, 'getJobPayments', error);
  }
};

/* ─── GET /api/payments/application/:applicationId ───────── */

const getApplicationPayment = async (req, res) => {
  try {
    const application = await findApplicationById(req.params.applicationId);
    if (!application) return res.status(404).json({ success: false, message: 'Application not found' });

    if (![application.hirerId, application.workerId].includes(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    return res.json({ success: true, data: await Payment.findPaymentWithPeople(application._id) });
  } catch (error) {
    return sendError(res, 'getApplicationPayment', error);
  }
};

module.exports = {
  logPayment,
  createOrder,
  verifyPayment,
  handleWebhook,
  confirmPayment,
  getMyPayments,
  getJobPayments,
  getApplicationPayment
};
