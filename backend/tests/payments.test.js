/** /api/payments: cash, and online payment with a fake Razorpay. */
const crypto = require('crypto');
const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { useServer } = require('./helpers');

const t = useServer('payments');
let hirer;
let worker;

before(async () => {
  hirer = await t.person('hirer', { name: 'Hirer' });
  worker = await t.person('worker', { name: 'Worker' });
});

const cash = (body, as = hirer) => t.call('POST', '/api/payments', { as, body });
const order = (body, as = hirer) => t.call('POST', '/api/payments/create-order', { as, body });
const confirm = (id, as = worker) => t.call('PUT', `/api/payments/${id}/confirm`, { as });
const sign = (secret, text) => crypto.createHmac('sha256', secret).update(text).digest('hex');
const finished = async (fields) => (await t.takenJob(hirer, worker, 'completed', fields)).application._id;

test('cash: recorded by the hirer, confirmed by the worker', async () => {
  const applicationId = await finished();
  const res = await cash({ applicationId, amount: 800.5, note: ' Thank you ' });
  t.expect(res, 201, 'Cash payment logged successfully');
  t.recorded('cash', res);
  const again = await cash({ applicationId, amount: 800 });
  t.expect(again, 409, 'Payment already logged for this application');
  t.recorded('cash twice', again);

  const id = res.body.data._id;
  t.expect(await confirm(id, await t.person('worker')), 403, 'Not authorized');
  t.expect(await confirm(t.missingId()), 404, 'Payment not found');
  const yes = await confirm(id);
  t.expect(yes, 200, 'Payment confirmed. Thank you!');
  t.recorded('confirmed', yes);
  t.expect(await confirm(id), 400, 'Payment is already confirmed or disputed');
});

test('cash: refusals', async () => {
  const applicationId = await finished();
  t.expect(await cash({ amount: 5 }), 400, 'applicationId and amount are required');
  t.expect(await cash({ applicationId }), 400, 'applicationId and amount are required');
  t.expect((await cash({ applicationId, amount: -1 })), 400);
  t.expect((await cash({ applicationId, amount: 'lots' })), 400);
  t.expect(await cash({ applicationId: t.missingId(), amount: 5 }), 404, 'Application not found');
  t.expect(await cash({ applicationId, amount: 5 }, await t.person('hirer')), 403, 'Not authorized');
  const waiting = await t.apply(worker, await t.job(hirer));
  t.expect(await cash({ applicationId: waiting._id, amount: 5 }), 400, 'Payment can only be logged for accepted applications');
  const { application } = await t.takenJob(hirer, worker, 'in_progress');
  t.expect(await cash({ applicationId: application._id, amount: 5 }), 400, 'Payment can only be logged after the job is marked complete');
});

test('online: order, check, and the same check twice', async () => {
  const applicationId = await finished();
  const made = await order({ applicationId, amount: 750.25, note: 'UPI' });
  t.expect(made, 201, 'Razorpay order created');
  t.recorded('order', made);
  assert.equal(made.body.data.amount, 75025);
  const sent = await t.sent('razorpayOrder');
  assert.equal(sent.amount, 75025);
  assert.equal(sent.notes.applicationId, applicationId);

  // An unfinished order is given again, not made again.
  const same = await order({ applicationId, amount: 1 });
  t.expect(same, 200, 'Existing pending order returned');
  assert.equal(same.body.data.orderId, made.body.data.orderId);
  t.recorded('order again', same);

  const { orderId, paymentId } = made.body.data;
  const verify = (change = {}) => t.call('POST', '/api/payments/verify', {
    as: hirer,
    body: {
      razorpay_order_id: orderId,
      razorpay_payment_id: 'pay_1',
      razorpay_signature: sign(t.SECRETS.RAZORPAY_KEY_SECRET, `${orderId}|pay_1`),
      applicationId,
      ...change
    }
  });
  t.expect(await verify({ applicationId: undefined }), 400, 'razorpay_order_id, razorpay_payment_id, razorpay_signature, and applicationId are required');
  t.expect(await verify({ razorpay_signature: 'wrong' }), 400, 'Payment verification failed — invalid signature');
  t.expect(await verify({ applicationId: t.missingId() }), 404, 'Payment record not found');
  const stranger = await t.person('hirer');
  const byStranger = await t.call('POST', '/api/payments/verify', {
    as: stranger,
    body: {
      razorpay_order_id: orderId,
      razorpay_payment_id: 'pay_1',
      razorpay_signature: sign(t.SECRETS.RAZORPAY_KEY_SECRET, `${orderId}|pay_1`),
      applicationId
    }
  });
  t.expect(byStranger, 403, 'Not authorized');
  const paid = await verify();
  t.expect(paid, 200, 'Payment verified and confirmed');
  assert.equal(paid.body.data.razorpaySignature.length, 64);
  paid.body.data.razorpaySignature = 'signature';
  t.recorded('paid online', paid);
  t.expect(await verify(), 200, 'Payment already verified');
  t.expect(await confirm(paymentId), 400, 'Only cash payments need manual worker confirmation');
  t.expect(await order({ applicationId, amount: 5 }), 409, 'Payment already logged for this application');
});

test('online: refusals', async () => {
  const applicationId = await finished();
  t.expect(await order({ applicationId }), 400, 'applicationId and amount are required');
  t.expect(await order({ applicationId, amount: 0 }), 400, 'amount must be a positive number');
  t.expect(await order({ applicationId: t.missingId(), amount: 5 }), 404, 'Application not found');
  t.expect(await order({ applicationId, amount: 5 }, await t.person('hirer')), 403, 'Not authorized');
  const waiting = await t.apply(worker, await t.job(hirer));
  t.expect(await order({ applicationId: waiting._id, amount: 5 }), 400, 'Payment can only be logged for accepted applications');
});

test('online: Razorpay reports the payment itself', async () => {
  const applicationId = await finished();
  const { orderId } = (await order({ applicationId, amount: 600 })).body.data;
  const event = { event: 'payment.captured', payload: { payment: { entity: { id: 'pay_2', order_id: orderId, method: 'card' } } } };
  const report = (signature) => t.call('POST', '/api/payments/webhook', {
    body: event,
    headers: signature ? { 'x-razorpay-signature': signature } : {}
  });
  t.expect(await report(), 400, 'Webhook secret or signature missing');
  t.expect(await report('wrong'), 400, 'Invalid webhook signature');
  const good = sign(t.SECRETS.RAZORPAY_WEBHOOK_SECRET, JSON.stringify(event));
  t.expect(await report(good), 200);

  const look = () => t.call('GET', `/api/payments/application/${applicationId}`, { as: worker });
  let res = await look();
  for (let i = 0; i < 50 && res.body.data.status === 'pending_online'; i += 1) {
    await new Promise((r) => setTimeout(r, 100));
    res = await look();
  }
  assert.equal(res.body.data.status, 'paid_online');
  t.recorded('paid, told by Razorpay', res);
  t.expect(await report(good), 200);
});

test('reading payments', async () => {
  const boss = await t.person('hirer', { name: 'Boss' });
  const helper = await t.person('worker', { name: 'Helper' });
  const { job, application } = await t.takenJob(boss, helper, 'completed', { location: { address: 'Rohini', lat: 28.7, lng: 77.1 } });
  const one = (as, id = application._id) => t.call('GET', `/api/payments/application/${id}`, { as });
  t.recorded('no payment yet', await one(boss));
  t.expect(await cash({ applicationId: application._id, amount: 500 }, boss), 201);

  t.recorded('one payment', await one(helper));
  t.expect(await one(await t.person('worker')), 403, 'Not authorized');
  t.expect(await one(boss, t.missingId()), 404, 'Application not found');

  const mine = (as, side) => t.call('GET', `/api/payments/mine${side ? `?as=${side}` : ''}`, { as });
  t.recorded('mine as a hirer', await mine(boss, 'hirer'));
  assert.equal((await mine(helper, 'worker')).body.data.length, 1);
  assert.deepEqual((await mine(await t.person('worker'), 'worker')).body.data, []);
  // The address decides, not what the person chose at home.
  assert.deepEqual((await mine(boss, 'worker')).body.data, []);
  for (const wrong of [undefined, 'boss']) t.expect(await mine(boss, wrong), 400, 'Add ?as=worker or ?as=hirer');

  const ofJob = (as, id = job._id) => t.call('GET', `/api/payments/job/${id}`, { as });
  t.recorded('payments of a job', await ofJob(boss));
  t.expect(await ofJob(await t.person('hirer')), 403, 'Not authorized');
  t.expect(await ofJob(boss, t.missingId()), 404, 'Job not found');
});
