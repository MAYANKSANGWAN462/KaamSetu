/** The live connection: who may connect, and who hears about each change. */
const path = require('path');
const { createRequire } = require('module');
const { test, before, after } = require('node:test');
const { createHmac } = require('crypto');
const assert = require('node:assert/strict');
const { useServer } = require('./helpers');

// The website already has this package, so the backend does not need its own copy.
const website = createRequire(path.join(__dirname, '../../frontend/package.json'));
const { io } = website('socket.io-client');

// Two addresses, as on the live site. Both must be able to connect.
const t = useServer('live', { env: { FRONTEND_URL: 'https://one.example.com/, https://two.example.com' } });
const open = [];
let hirer;
let worker;
let waiting; // also asks for every job, and is never taken
let stranger; // has nothing to do with any of it
let admin;

function connect(options) {
  const socket = io(t.url(), { reconnection: false, forceNew: true, ...options });
  open.push(socket);
  const events = [];
  socket.onAny((name, data) => events.push({ name, data }));
  return new Promise((resolve, reject) => {
    socket.on('connect', () => resolve({ socket, events }));
    socket.on('connect_error', reject);
  });
}

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const everyone = () => ({ hirer, worker, waiting, stranger });
const newsOf = async (person) => (await t.call('GET', '/api/notifications', { as: person })).body.data.notifications;

/**
 * Does something and checks who hears about it: `refresh` are the people whose screens refresh,
 * `news` the ones who get a new line, with its type. Nobody else may hear anything about it.
 */
async function hears(kind, { refresh, news = {} }, action) {
  await pause(40); // what came before is not about this
  for (const person of Object.values(everyone())) person.live.events.length = 0;
  const result = await action();
  const about = (person) => person.live.events.filter((e) => e.name === 'changed').map((e) => e.data);
  const arrived = () =>
    refresh.every((name) => about(everyone()[name]).some((c) => c.kind === kind)) &&
    Object.keys(news).every((name) => about(everyone()[name]).some((c) => c.kind === 'news.new'));
  const giveUp = Date.now() + 3000;
  while (!arrived() && Date.now() < giveUp) await pause(10);
  await pause(60); // time for something that should not come

  for (const [name, person] of Object.entries(everyone())) {
    const kinds = about(person).map((c) => c.kind);
    assert.equal(kinds.filter((k) => k === kind).length, refresh.includes(name) ? 1 : 0, `${kind} for the ${name}: ${kinds}`);
    assert.equal(kinds.filter((k) => k === 'news.new').length, news[name] ? 1 : 0, `news about ${kind} for the ${name}: ${kinds}`);
    for (const { kind: _kind, ...ids } of about(person)) {
      for (const [key, value] of Object.entries(ids)) {
        assert.match(key, /^(job|application|payment|conversation|person)Id$/);
        assert.match(value, /^[0-9a-f_-]{36,73}$/, 'only IDs are sent');
      }
    }
    if (news[name]) assert.equal((await newsOf(person))[0].type, news[name]);
  }
  return result;
}

const patch = (path, as, body) => t.call('PATCH', path, { as, body }).then((res) => t.expect(res, 200));
const all = ['hirer', 'worker', 'waiting'];

before(async () => {
  [hirer, worker, waiting, stranger, admin] = await Promise.all([
    t.person('hirer', { name: 'Hirer' }), t.person('worker', { name: 'Worker' }),
    t.person('worker', { name: 'Waiting' }), t.person('worker', { name: 'Stranger' }), t.admin()
  ]);
  hirer.live = await connect({ auth: { token: hirer.token }, extraHeaders: { origin: 'https://one.example.com' } });
  worker.live = await connect({ extraHeaders: { cookie: `kaamsetu_token=${worker.token}`, origin: 'https://two.example.com' } });
  waiting.live = await connect({ auth: { token: waiting.token } });
  stranger.live = await connect({ auth: { token: stranger.token } });
});

after(() => open.forEach((s) => s.close()));

test('nobody connects without a good login', async () => {
  await assert.rejects(connect({}), /Not authorized, no token/);
  await assert.rejects(connect({ auth: { token: 'nonsense' } }), /Not authorized/);
  const person = await t.person('worker');
  await t.call('PATCH', `/api/admin/users/${person.id}/status`, { as: admin, body: { isActive: false } });
  await assert.rejects(connect({ auth: { token: person.token } }), /Not authorized/);
});

test('every address of the website may connect, others may not', async () => {
  const allowed = async (origin) => {
    const res = await fetch(`${t.url()}/socket.io/?EIO=4&transport=polling`, { headers: { origin } });
    return res.headers.get('access-control-allow-origin');
  };
  assert.equal(await allowed('https://one.example.com'), 'https://one.example.com');
  assert.equal(await allowed('https://two.example.com'), 'https://two.example.com');
  assert.equal(await allowed('https://three.example.com'), null);
});

test('a job from the first request to the money', async () => {
  const job = await hears('job.new', { refresh: ['hirer'] }, () => t.job(hirer, { title: 'Live wall', workersRequired: 2 }));
  const application = await hears('application.new', { refresh: ['hirer', 'worker'], news: { hirer: 'newApplication' } }, () => t.apply(worker, job));
  const second = await t.apply(waiting, job);
  await hears('application.accepted', { refresh: all, news: { worker: 'applicationAccepted' } }, () => t.answer(hirer, application, 'accepted'));
  await hears('application.accepted', { refresh: [] }, () => t.answer(hirer, application, 'accepted')); // a second tap

  const edit = (body) => () => t.call('PUT', `/api/jobs/${job._id}`, { as: hirer, body }).then((res) => t.expect(res, 200));
  await hears('job.edited', { refresh: all }, edit({ description: 'Other words' }));
  await hears('job.edited', { refresh: all }, edit({ wage: { amount: 800, unit: 'daily' } })); // the same pay
  await hears('job.edited', { refresh: all, news: { worker: 'jobChanged', waiting: 'jobChanged' } }, edit({ wage: { amount: 900, unit: 'daily' } }));
  await hears('job.edited', { refresh: all, news: { worker: 'jobChanged', waiting: 'jobChanged' } }, edit({ location: { address: 'Karol Bagh, Delhi' } }));
  assert.equal((await newsOf(worker)).filter((n) => n.type === 'jobChanged').length, 1, 'one line for each job');

  await hears('job.started', { refresh: all, news: { worker: 'jobStarted' } }, () => t.setJob(hirer, job, 'in_progress'));
  await hears('job.completed', { refresh: all, news: { worker: 'jobFinished' } }, () => t.setJob(hirer, job, 'completed'));
  const pay = () => t.call('POST', '/api/payments', { as: hirer, body: { applicationId: application._id, amount: 650.5 } });
  const payment = (await hears('payment.recorded', { refresh: ['hirer', 'worker'], news: { worker: 'cashGiven' } }, pay)).body.data;
  const [line] = await newsOf(worker);
  assert.deepEqual(line.values, { job: 'Live wall', amount: 650.5, name: 'Hirer' });
  assert.equal(line.link, `/jobs/${job._id}`);
  await hears('payment.recorded', { refresh: [] }, pay); // refused, so nobody hears anything
  const confirm = () => t.call('PUT', `/api/payments/${payment._id}/confirm`, { as: worker });
  await hears('payment.confirmed', { refresh: ['hirer', 'worker'], news: { hirer: 'moneyConfirmed' } }, confirm);
  await hears('payment.confirmed', { refresh: [] }, confirm);

  const review = await hears('review.changed', { refresh: ['hirer', 'worker'] }, () =>
    t.call('POST', '/api/reviews', { as: hirer, body: { workerId: worker.id, jobId: job._id, rating: 5 } }));
  await hears('review.changed', { refresh: ['hirer', 'worker'] }, () =>
    t.call('PUT', `/api/reviews/${review.body.data._id}`, { as: hirer, body: { rating: 4 } }));
  await hears('review.changed', { refresh: ['hirer', 'worker'] }, () => t.call('DELETE', `/api/reviews/${review.body.data._id}`, { as: hirer }));
  assert.equal(second.status, 'pending');
});

test('no, taking back, leaving, closing, opening and deleting', async () => {
  const withdraw = (application, as) => () => patch(`/api/applications/${application._id}/withdraw`, as);
  const first = await t.job(hirer, { title: 'First' });
  const asked = await t.apply(waiting, first);
  await hears('application.rejected', { refresh: ['hirer', 'waiting'], news: { waiting: 'applicationRejected' } }, () => t.answer(hirer, asked, 'rejected'));
  const request = await t.apply(worker, first);
  await hears('application.withdrawn', { refresh: ['hirer', 'worker'], news: { hirer: 'workerTookBack' } }, withdraw(request, worker));

  const { application } = await t.takenJob(hirer, worker);
  await hears('application.left', { refresh: ['hirer', 'worker'], news: { hirer: 'workerLeft' } }, withdraw(application, worker));
  const going = await t.takenJob(hirer, worker, 'in_progress');
  await hears('application.abandoned', { refresh: ['hirer', 'worker'], news: { worker: 'markedAsLeft' } }, () =>
    t.answer(hirer, going.application, 'abandoned'));

  const closing = await t.job(hirer, { title: 'Closing', workersRequired: 2 });
  await t.answer(hirer, await t.apply(worker, closing), 'accepted');
  await t.apply(waiting, closing);
  await hears('job.closed', { refresh: all, news: { worker: 'jobClosed', waiting: 'jobClosed' } }, () => t.setJob(hirer, closing, 'cancelled'));
  await hears('job.reopened', { refresh: all, news: { worker: 'jobOpenedAgain', waiting: 'jobOpenedAgain' } }, () => t.setJob(hirer, closing, 'open'));

  const going2 = await t.job(hirer, { title: 'Going away' });
  await t.apply(waiting, going2);
  await hears('job.deleted', { refresh: ['hirer', 'waiting'], news: { waiting: 'jobDeleted' } }, () => t.call('DELETE', `/api/jobs/${going2._id}`, { as: hirer }));
  const links = [...(await newsOf(hirer)), ...(await newsOf(waiting))].map((n) => n.link);
  assert.ok(!links.includes(`/jobs/${going2._id}`), 'no news leads to a job that is gone');
});

test('paying online: one piece of news, whoever reports it first', async () => {
  const sign = (secret, text) => createHmac('sha256', secret).update(text).digest('hex');
  const start = async () => {
    const { application } = await t.takenJob(hirer, worker, 'completed');
    const res = await hears('payment.started', { refresh: ['hirer'] }, () =>
      t.call('POST', '/api/payments/create-order', { as: hirer, body: { applicationId: application._id, amount: 500 } }));
    return { applicationId: application._id, orderId: res.body.data.orderId };
  };
  const verify = ({ applicationId, orderId }) => () =>
    t.call('POST', '/api/payments/verify', {
      as: hirer,
      body: {
        applicationId, razorpay_order_id: orderId, razorpay_payment_id: 'pay_1',
        razorpay_signature: sign(t.SECRETS.RAZORPAY_KEY_SECRET, `${orderId}|pay_1`)
      }
    });
  const report = ({ orderId }) => () => {
    const body = { event: 'payment.captured', payload: { payment: { entity: { id: 'pay_1', order_id: orderId, method: 'upi' } } } };
    return t.call('POST', '/api/payments/webhook', {
      body, headers: { 'X-Razorpay-Signature': sign(t.SECRETS.RAZORPAY_WEBHOOK_SECRET, JSON.stringify(body)) }
    });
  };
  const paid = { refresh: ['hirer', 'worker'], news: { worker: 'paidOnline' } };
  const one = await start();
  await hears('payment.paid', paid, verify(one));
  await hears('payment.paid', { refresh: [] }, report(one));
  const two = await start();
  await hears('payment.paid', paid, report(two));
  await hears('payment.paid', { refresh: [] }, verify(two));
});

test('contact, messages, reading and typing', async () => {
  const both = { refresh: ['hirer', 'worker'] };
  const { conversationId } = await hears('contact.new', { ...both, news: { worker: 'hirerContact' } }, () => t.contact(hirer, worker));
  const write = () => t.call('POST', '/api/messages', { as: hirer, body: { receiverId: worker.id, content: 'Hello' } });
  const sent = (await hears('message.new', { ...both, news: { worker: 'newMessage' } }, write)).body.data;
  const see = () => patch(`/api/messages/${conversationId}/read`, worker, { lastMessageId: sent._id });
  await hears('message.read', both, see);
  await hears('message.read', { refresh: [] }, see);
  const next = (await write()).body.data;
  await hears('message.deleted', both, () => t.call('DELETE', `/api/messages/${next._id}`, { as: hirer }));

  hirer.live.events.length = 0;
  worker.live.socket.emit('typing', null); // must not stop the server
  worker.live.socket.emit('typing', { receiverId: hirer.id, isTyping: true });
  const giveUp = Date.now() + 3000;
  while (!hirer.live.events.length && Date.now() < giveUp) await pause(10);
  assert.deepEqual(hirer.live.events[0], { name: 'userTyping', data: { userId: worker.id, isTyping: true } });
});

test('details and "free for work": everyone who works with this person', async () => {
  const both = { refresh: ['hirer', 'worker'] };
  await hears('profile.changed', both, () => t.profile(worker));
  await hears('profile.changed', both, () => patch('/api/workers/availability', worker, { isAvailable: false }));
  await hears('profile.changed', both, () => t.call('PUT', '/api/auth/profile', { as: worker, body: { name: 'Worker Two' } }).then((res) => t.expect(res, 200)));
  await hears('profile.changed', { refresh: ['stranger'] }, () => t.profile(stranger));
});

test('the admin changes something, and closes a person', async () => {
  const { job, application } = await t.takenJob(hirer, worker, 'filled', { title: 'Admin job' });
  await hears('job.started', { refresh: ['hirer', 'worker'], news: { worker: 'jobStarted' } }, () =>
    patch(`/api/admin/jobs/${job._id}/status`, admin, { status: 'in_progress' }));
  await hears('application.rejected', { refresh: ['hirer', 'worker'], news: { worker: 'applicationRejected' } }, () =>
    patch(`/api/admin/applications/${application._id}/status`, admin, { status: 'rejected' }));
  assert.equal((await newsOf(worker))[0].values.name, 'Hirer', 'the news names the hirer, not the admin');

  const open = await t.job(hirer, { title: 'Waiting for an answer' });
  await t.apply(waiting, open);
  for (const person of Object.values(everyone())) person.live.events.length = 0;
  t.expect(await t.call('DELETE', `/api/admin/users/${waiting.id}`, { as: admin }), 200);
  const [line] = await newsOf(hirer);
  assert.deepEqual([line.type, line.values], ['workerTookBack', { job: 'Waiting for an answer', name: 'Closed account' }]);
  assert.ok((await newsOf(hirer)).every((n) => n.values.name !== 'Waiting'), 'the old name is gone everywhere');
});
