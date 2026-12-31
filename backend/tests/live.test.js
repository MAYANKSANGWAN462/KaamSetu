/** The live connection: who may connect, and every event with its content. */
const path = require('path');
const { createRequire } = require('module');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { useServer } = require('./helpers');

// The website already has this package, so the backend does not need its own copy.
const website = createRequire(path.join(__dirname, '../../frontend/package.json'));
const { io } = website('socket.io-client');

const t = useServer('live');
const open = [];
let hirer;
let worker;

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

async function wait(person, name, matches = () => true) {
  const giveUp = Date.now() + 5000;
  for (;;) {
    const at = person.live.events.findIndex((e) => e.name === name && matches(e.data));
    if (at !== -1) return person.live.events.splice(at, 1)[0].data;
    if (Date.now() > giveUp) throw new Error(`No "${name}" arrived. Got: ${person.live.events.map((e) => e.name)}`);
    await new Promise((r) => setTimeout(r, 20));
  }
}

before(async () => {
  hirer = await t.person('hirer', { name: 'Hirer' });
  worker = await t.person('worker', { name: 'Worker' });
  hirer.live = await connect({ auth: { token: hirer.token } });
  worker.live = await connect({ extraHeaders: { cookie: `kaamsetu_token=${worker.token}` } });
});

after(() => open.forEach((s) => s.close()));

test('nobody connects without a good login', async () => {
  await assert.rejects(connect({}), /Not authorized, no token/);
  await assert.rejects(connect({ auth: { token: 'nonsense' } }), /Not authorized/);
  const admin = await t.admin();
  const person = await t.person('worker');
  await t.call('PATCH', `/api/admin/users/${person.id}/status`, { as: admin, body: { isActive: false } });
  await assert.rejects(connect({ auth: { token: person.token } }), /Not authorized/);
});

test('applying, accepting, leaving and deleting', async () => {
  const job = await t.job(hirer, { title: 'Live wall' });
  const application = await t.apply(worker, job);
  assert.deepEqual(await wait(hirer, 'newApplication'), {
    jobId: job._id, jobTitle: 'Live wall', workerId: worker.id, workerName: 'Worker',
    applicationId: application._id, message: 'A worker has applied for your job'
  });
  await t.answer(hirer, application, 'accepted');
  assert.deepEqual(await wait(worker, 'applicationStatusUpdate'), {
    applicationId: application._id, status: 'accepted', jobId: job._id
  });
  await t.call('PATCH', `/api/applications/${application._id}/withdraw`, { as: worker });
  assert.deepEqual(await wait(hirer, 'applicationWithdrawn'), {
    applicationId: application._id, workerId: worker.id, jobId: job._id, wasAccepted: true
  });

  const second = await t.job(hirer, { title: 'Second wall' });
  await t.apply(worker, second);
  await t.call('DELETE', `/api/jobs/${second._id}`, { as: hirer });
  assert.deepEqual(await wait(worker, 'jobCancelled'), { jobId: second._id, title: 'Second wall' });
});

test('contact and messages', async () => {
  const { application, conversationId } = await t.contact(hirer, worker);
  assert.deepEqual(await wait(worker, 'hirerContact'), {
    hirerId: hirer.id, applicationId: application._id, message: 'A hirer wants to connect with you'
  });

  worker.live.socket.emit('joinConversation', conversationId);
  await new Promise((r) => setTimeout(r, 200));
  const sent = (await t.call('POST', '/api/messages', { as: hirer, body: { receiverId: worker.id, content: 'Hello' } })).body.data;
  assert.deepEqual(await wait(worker, 'receiveMessage'), {
    conversationId, messageId: sent._id, senderId: hirer.id, receiverId: worker.id,
    content: 'Hello', createdAt: sent.createdAt, isRead: false
  });
  assert.deepEqual(await wait(worker, 'newMessage'), {
    conversationId, senderId: hirer.id, senderName: 'Hirer', preview: 'Hello', createdAt: sent.createdAt
  });

  worker.live.socket.emit('typing', { receiverId: hirer.id, isTyping: true });
  assert.deepEqual(await wait(hirer, 'userTyping'), { userId: worker.id, isTyping: true });
});

test('payments', async () => {
  const { job, application } = await t.takenJob(hirer, worker, 'completed');
  const payment = (await t.call('POST', '/api/payments', { as: hirer, body: { applicationId: application._id, amount: 650.5 } })).body.data;
  const same = { paymentId: payment._id, applicationId: application._id, jobId: job._id, amount: 650.5, method: 'cash' };
  assert.deepEqual(await wait(worker, 'paymentLogged'), same);
  await t.call('PUT', `/api/payments/${payment._id}/confirm`, { as: worker });
  assert.deepEqual(await wait(hirer, 'paymentConfirmed'), same);
});
