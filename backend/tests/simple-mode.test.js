/** The rules of session 3: one person is worker and hirer at once, and what the home screen shows. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { useServer } = require('./helpers');

const t = useServer('simple-mode');

const leave = (as, application) => t.call('PATCH', `/api/applications/${application._id}/withdraw`, { as });
const answer = (as, application, status) => t.call('PUT', `/api/applications/${application._id}`, { as, body: { status } });
const move = (as, job, status) => t.call('PATCH', `/api/jobs/${job._id}/status`, { as, body: { status } });
const rate = (as, body) => t.call('POST', '/api/reviews', { as, body });
const pay = (as, application, amount = 500) => t.call('POST', '/api/payments', { as, body: { applicationId: application._id, amount } });
const confirm = (as, payment) => t.call('PUT', `/api/payments/${payment._id}/confirm`, { as });
const apply = (as, job) => t.call('POST', '/api/applications', { as, body: { jobId: job._id } });
const write = (from, to) => t.call('POST', '/api/messages', { as: from, body: { receiverId: to.id, content: 'Namaste' } });

test('one person works and hires, whatever they chose', async () => {
  const anita = await t.person('hirer');
  const ramesh = await t.person('worker');
  // Each does what the other side usually does.
  const job = await t.job(ramesh);
  t.expect(await apply(anita, job), 201);
  t.expect(await apply(ramesh, job), 400, 'You cannot apply to your own job posting');
  await t.profile(anita);
  await t.contact(ramesh, anita);
  t.expect(await t.call('POST', '/api/applications/contact', { as: ramesh, body: { workerId: ramesh.id } }), 400, 'You cannot contact yourself');
});

test('nobody reaches the work, people or money of others', async () => {
  const [hirer, worker, stranger] = [await t.person('hirer'), await t.person('worker'), await t.person('hirer')];
  const { job, application } = await t.takenJob(hirer, worker, 'completed');
  const payment = (await pay(hirer, application)).body.data;
  const id = { job: job._id, application: application._id };
  // The worker of the job is a stranger to what only the hirer may do.
  for (const as of [stranger, worker]) {
    t.expect(await t.call('PUT', `/api/jobs/${id.job}`, { as, body: { title: 'Mine' } }), 403);
    t.expect(await t.call('DELETE', `/api/jobs/${id.job}`, { as }), 403);
    t.expect(await move(as, job, 'cancelled'), 403);
    t.expect(await t.call('GET', `/api/applications/job/${id.job}`, { as }), 403);
    t.expect(await answer(as, application, 'rejected'), 403);
    t.expect(await t.call('PUT', `/api/applications/${id.application}/status`, { as, body: { status: 'rejected' } }), 403);
    t.expect(await t.call('GET', `/api/payments/job/${id.job}`, { as }), 403);
    t.expect(await pay(as, application), 403);
    t.expect(await t.call('POST', '/api/payments/create-order', { as, body: { applicationId: id.application, amount: 5 } }), 403);
    t.expect(await rate(as, { workerId: worker.id, jobId: id.job, rating: 1 }), 403);
  }
  // And the hirer to what only the worker may do.
  for (const as of [stranger, hirer]) {
    t.expect(await leave(as, application), 403);
    t.expect(await confirm(as, payment), 403);
  }
  // Without a job, only the one who hired may rate.
  await t.contact(hirer, worker);
  t.expect(await rate(worker, { workerId: hirer.id, rating: 1 }), 403, 'You can only review workers you have interacted with');
  // Own lists hold nothing of others.
  for (const path of ['/jobs/mine', '/jobs/my-jobs', '/jobs/applications/my', '/applications/mine', '/payments/mine?as=worker', '/payments/mine?as=hirer']) {
    assert.deepEqual((await t.call('GET', `/api${path}`, { as: stranger })).body.data, [], path);
  }
});

test('reviews: after the work is finished, and for each worker', async () => {
  const hirer = await t.person('hirer');
  const workers = [await t.person('worker'), await t.person('worker')];
  const job = await t.job(hirer, { workersRequired: 2 });
  for (const worker of workers) {
    await t.profile(worker);
    await t.answer(hirer, await t.apply(worker, job), 'accepted');
  }
  const rated = async () => (await t.call('GET', `/api/applications/job/${job._id}`, { as: hirer })).body.data
    .map((a) => [a.workerId._id, a.isRated]).sort();
  await t.setJob(hirer, job, 'in_progress');
  t.expect(await rate(hirer, { workerId: workers[0].id, jobId: job._id, rating: 5 }), 201);
  await t.setJob(hirer, job, 'completed');
  assert.deepEqual(await rated(), [[workers[0].id, true], [workers[1].id, false]].sort());
  t.expect(await rate(hirer, { workerId: workers[1].id, jobId: job._id, rating: 3 }), 201);
  t.expect(await rate(hirer, { workerId: workers[1].id, jobId: job._id, rating: 3 }), 409, 'You have already rated this worker for this job');
  assert.deepEqual(await rated(), workers.map((w) => [w.id, true]).sort());

  const closed = await t.takenJob(hirer, workers[0]);
  await t.setJob(hirer, closed.job, 'cancelled');
  t.expect(await rate(hirer, { workerId: workers[0].id, jobId: closed.job._id, rating: 3 }), 400);
});

test('finished work cannot be left', async () => {
  const [hirer, worker] = [await t.person('hirer'), await t.person('worker')];
  const { application } = await t.takenJob(hirer, worker, 'completed');
  t.expect(await leave(worker, application), 400, 'This work is finished, so you cannot leave it any more');
  t.expect(await pay(hirer, application), 201);
  const running = await t.takenJob(hirer, worker, 'in_progress');
  t.expect(await leave(worker, running.application), 200);
});

test('work can start with fewer workers than asked for', async () => {
  const [hirer, first, late, gone] = [await t.person('hirer'), await t.person('worker'), await t.person('worker'), await t.person('worker')];
  const job = await t.job(hirer, { workersRequired: 2 });
  const applications = [];
  for (const worker of [first, late, gone]) applications.push(await t.apply(worker, job));
  const status = async () => (await t.call('GET', `/api/jobs/${job._id}`)).body.data.status;

  t.expect(await move(hirer, job, 'in_progress'), 400, 'Accept at least one worker before the work starts');
  await t.answer(hirer, applications[0], 'accepted');
  t.expect(await move(hirer, job, 'in_progress'), 200);
  // Someone who joins later does not move the job back.
  t.expect(await answer(hirer, applications[1], 'accepted'), 200);
  assert.equal(await status(), 'in_progress');

  t.expect(await leave(gone, applications[2]), 200);
  t.expect(await answer(hirer, applications[2], 'accepted'), 400, 'This worker took the application back');
  await t.setJob(hirer, job, 'completed');
  t.expect(await answer(hirer, applications[1], 'accepted'), 400, 'This job is over, so nobody can be accepted any more');
  t.expect(await pay(hirer, applications[0]), 201);
});

test('work details: what is not sent stays, what is emptied is empty', async () => {
  const worker = await t.person('worker');
  const save = async (body) => (await t.call('POST', '/api/workers/profile', { as: worker, body })).body.data;
  await save({ category: 'Mason', skills: ['bricks'], bio: 'Ten years' });
  const kept = await save({ wage: { amount: 500 } });
  assert.deepEqual([kept.category, kept.skills, kept.bio], ['Mason', ['bricks'], 'Ten years']);
  const emptied = await save({ category: '', skills: [], bio: '' });
  assert.deepEqual([emptied.category, emptied.skills, emptied.bio], ['Mason', [], '']);
});

test('search: a city, and people who are free first', async () => {
  const city = `City${t.tag}`;
  const hirer = await t.person('hirer');
  await t.job(hirer, { title: 'Here', description: city, location: { address: `Main road, ${city}` } });
  await t.job(hirer, { title: 'Elsewhere', description: city });
  const find = async (path, query) => (await t.call('GET', `/api/${path}?${new URLSearchParams(query)}`)).body.data;
  assert.deepEqual((await find('jobs', { city: city.toLowerCase() })).jobs.map((j) => j.title), ['Here']);
  assert.equal((await find('jobs', { city: '%' })).jobs.length, 0);
  assert.equal((await find('jobs', { q: city, city: ' ' })).jobs.length, 2, 'an empty city is no filter');

  for (const [name, wage, isAvailable] of [['busy', 900, false], ['free', 500, true], ['free too', 700, true]]) {
    const worker = await t.person('worker', { name });
    await t.profile(worker, { wage: { amount: wage }, location: { address: city } });
    await t.call('PATCH', '/api/workers/availability', { as: worker, body: { isAvailable } });
  }
  const names = async (query) => (await find('workers', { city, ...query })).workers.map((w) => w.userId.name);
  assert.deepEqual(await names({ sort: 'wage' }), ['free too', 'free', 'busy']);
  assert.deepEqual(await names({ sort: 'wage', limit: 1, page: 3 }), ['busy']);
  assert.deepEqual(await names({ isAvailable: true, sort: 'wage' }), ['free too', 'free']);
});

test('home: the one thing that comes first', async () => {
  const hirer = await t.person(null, { name: 'Anita' });
  const worker = await t.person(null, { name: 'Ramesh' });
  const home = async (as, side) => {
    const res = await t.call('GET', `/api/home?as=${side}`, { as });
    t.expect(res, 200);
    return res.body.data;
  };
  const shown = async (as, side) => (await home(as, side)).attention?.type ?? null;

  t.expect(await t.call('GET', '/api/home', { as: worker }), 400, 'Add ?as=worker or ?as=hirer');
  assert.deepEqual(await home(worker, 'worker'), { attention: { type: 'noDetails' }, unreadCount: 0, isFree: null });
  assert.deepEqual(await home(hirer, 'hirer'), { attention: null, unreadCount: 0 });
  await t.profile(worker);
  assert.deepEqual(await home(worker, 'worker'), { attention: null, unreadCount: 0, isFree: true });
  await t.call('PATCH', '/api/workers/availability', { as: worker, body: { isAvailable: false } });
  assert.equal((await home(worker, 'worker')).isFree, false);

  const job = await t.job(hirer);
  const application = await t.apply(worker, job);
  const waiting = (await home(hirer, 'hirer')).attention;
  assert.deepEqual(waiting, {
    type: 'newWorker', personId: worker.id, personName: 'Ramesh', conversationId: [hirer.id, worker.id].sort().join('_'),
    jobId: job._id, jobTitle: job.title, category: 'Mason', waiting: 1
  });
  // The same person sees nothing of this on the other side.
  assert.equal(await shown(hirer, 'worker'), 'noDetails');

  await t.answer(hirer, application, 'accepted');
  assert.equal(await shown(hirer, 'hirer'), 'startWork');
  assert.equal((await home(worker, 'worker')).attention.type, 'accepted');
  await write(hirer, worker);
  assert.equal(await shown(worker, 'worker'), 'accepted');
  assert.equal((await home(worker, 'worker')).unreadCount, 1);
  await write(worker, hirer);
  assert.equal(await shown(worker, 'worker'), 'message', 'after answering, the next thing is shown');
  assert.equal(await shown(hirer, 'hirer'), 'message', 'a message comes before starting');

  await t.setJob(hirer, job, 'in_progress');
  await t.setJob(hirer, job, 'completed');
  assert.equal(await shown(hirer, 'hirer'), 'payWorker');
  const payment = (await pay(hirer, application, 750.5)).body.data;
  assert.equal(await shown(hirer, 'hirer'), 'message');
  const money = (await home(worker, 'worker')).attention;
  assert.deepEqual([money.type, money.amount, money.paymentId, money.personName], ['confirmMoney', 750.5, payment._id, 'Anita']);

  const total = async (as, side) => (await t.call('GET', `/api/payments/mine?as=${side}`, { as })).body.confirmedTotal;
  assert.equal(await total(worker, 'worker'), 0, 'not before the worker said yes');
  t.expect(await confirm(worker, payment), 200);
  assert.deepEqual([await total(worker, 'worker'), await total(hirer, 'hirer'), await total(hirer, 'worker')], [750.5, 750.5, 0]);
  assert.equal(await shown(worker, 'worker'), 'message');

  const next = await t.takenJob(hirer, worker, 'completed');
  t.expect(await t.call('POST', '/api/payments/create-order', { as: hirer, body: { applicationId: next.application._id, amount: 300 } }), 201);
  assert.equal(await shown(hirer, 'hirer'), 'payWorker', 'an online payment that was started is not paid yet');
});
