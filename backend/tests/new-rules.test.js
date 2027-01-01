/**
 * What the move to PostgreSQL changed on purpose. Everything else is covered by the
 * recorded answers in the other files.
 */
const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { useServer } = require('./helpers');
const { sql } = require('./helpers/database');
const { describeForLog } = require('../utils/dbErrors');
const { smartScore, wageBoundsFromAmounts, haversineDistance } = require('../utils/helpers');

const t = useServer('new-rules');
let hirer;
let worker;
let other;
let admin;

before(async () => {
  [hirer, worker, other, admin] = await Promise.all([t.person('hirer'), t.person('worker'), t.person('worker'), t.admin()]);
});

const statuses = (answers) => answers.map((a) => a.status).sort();
const apply = (as, job) => t.call('POST', '/api/applications', { as, body: { jobId: job._id } });
const accept = (application) =>
  t.call('PUT', `/api/applications/${application._id}/status`, { as: hirer, body: { status: 'accepted' } });
const pay = (applicationId, amount) => t.call('POST', '/api/payments', { as: hirer, body: { applicationId, amount } });
const order = (applicationId, amount) =>
  t.call('POST', '/api/payments/create-order', { as: hirer, body: { applicationId, amount } });
const jobStatus = async (job) => (await t.call('GET', `/api/jobs/${job._id}`)).body.data.status;

/* ─── Two taps at the same moment ─── */

test('apply twice at once: one application', async () => {
  const job = await t.job(hirer);
  const answers = await Promise.all([1, 2, 3, 4].map(() => apply(worker, job)));
  assert.deepEqual(statuses(answers), [201, 409, 409, 409]);
  t.expect(answers.find((a) => a.status === 409), 409, 'You have already applied for this job');
});

test('two workers accepted at once for the last place: one gets it', async () => {
  for (let i = 0; i < 5; i += 1) {
    const job = await t.job(hirer);
    const applications = await Promise.all([t.apply(worker, job), t.apply(other, job)]);
    const answers = await Promise.all(applications.map(accept));
    assert.deepEqual(statuses(answers), [200, 400]);
    t.expect(answers.find((a) => a.status === 400), 400, 'This job only needs 1 worker(s) and that quota is already filled');
    assert.equal(await jobStatus(job), 'filled');
  }
});

test('the same worker accepted twice does not fill a job for two', async () => {
  const job = await t.job(hirer, { workersRequired: 2 });
  const application = await t.apply(worker, job);
  assert.deepEqual(statuses(await Promise.all([accept(application), accept(application)])), [200, 200]);
  assert.equal(await jobStatus(job), 'open');
  await t.answer(hirer, await t.apply(other, job), 'accepted');
  assert.equal(await jobStatus(job), 'filled');
});

test('pay twice at once: one payment', async () => {
  const cash = (await t.takenJob(hirer, worker, 'completed')).application;
  const answers = await Promise.all([pay(cash._id, 500), pay(cash._id, 500), pay(cash._id, 500)]);
  assert.deepEqual(statuses(answers), [201, 409, 409]);
  t.expect(answers.find((a) => a.status === 409), 409, 'Payment already logged for this application');

  const online = (await t.takenJob(hirer, worker, 'completed')).application;
  const orders = await Promise.all([order(online._id, 500), order(online._id, 500)]);
  assert.deepEqual(statuses(orders), [200, 201]);
  assert.equal(orders[0].body.data.orderId, orders[1].body.data.orderId);
});

test('reviews at once: one for each job, and every star is counted', async () => {
  const rated = await t.person('worker');
  await t.profile(rated);
  const { job } = await t.takenJob(hirer, rated);
  const review = (as, body) => t.call('POST', '/api/reviews', { as, body: { workerId: rated.id, ...body } });
  const answers = await Promise.all([5, 5, 5].map((rating) => review(hirer, { jobId: job._id, rating })));
  assert.deepEqual(statuses(answers), [201, 409, 409]);
  t.expect(answers.find((a) => a.status === 409), 409, 'You have already rated this worker for this job');

  const hirers = await Promise.all([t.person('hirer'), t.person('hirer'), t.person('hirer')]);
  await Promise.all(hirers.map((h) => t.contact(h, rated)));
  assert.deepEqual(statuses(await Promise.all(hirers.map((h) => review(h, { rating: 2 })))), [201, 201, 201]);
  const page = await t.call('GET', `/api/workers/${rated.id}`);
  assert.deepEqual(page.body.data.rating, { avg: 2.8, count: 4 });
});

/* ─── Money ─── */

test('a payment is above zero and kept to the paisa', async () => {
  const { application } = await t.takenJob(hirer, worker, 'completed');
  t.expect(await pay(application._id, -5), 400, 'amount must be a non-negative number');
  t.expect(await pay(application._id, 0), 400, 'amount must be a positive number');
  t.expect(await pay(application._id, 0.001), 400, 'amount must be a positive number');
  t.expect(await pay(application._id, 1e300), 400, 'This amount is too large');
  const paid = await pay(application._id, 750.29);
  t.expect(paid, 201);
  assert.equal(paid.body.data.amount, 750.29);
  const { rows } = await sql('SELECT amount_paise FROM payments WHERE id = $1', [paid.body.data._id]);
  assert.equal(rows[0].amount_paise, '75029');
});

/* ─── Input that used to end in "Internal server error" ─── */

test('a wrong ID is "not found"', async () => {
  const get = (path, as) => t.call('GET', path, { as });
  const send = (method, path, as, body = {}) => t.call(method, path, { as, body });
  for (const bad of ['abc', '507f1f77bcf86cd799439011', worker.id.toUpperCase(), "1' OR '1'='1"]) {
    const id = encodeURIComponent(bad);
    t.expect(await get(`/api/users/${id}`), 404, 'User not found');
    t.expect(await send('PUT', `/api/users/${id}`, admin, { name: 'Other' }), 404, 'User not found');
    t.expect(await send('DELETE', `/api/users/${id}`, admin), 404, 'User not found');
    t.expect(await get(`/api/workers/${id}`), 404, 'Worker not found');
    t.expect(await get(`/api/jobs/${id}`), 404, 'Job not found');
    t.expect(await send('PUT', `/api/jobs/${id}`, hirer), 404, 'Job not found');
    t.expect(await send('DELETE', `/api/jobs/${id}`, hirer), 404, 'Job not found');
    t.expect(await send('PATCH', `/api/jobs/${id}/status`, hirer, { status: 'cancelled' }), 404, 'Job not found');
    t.expect(await send('POST', '/api/applications', worker, { jobId: bad }), 404, 'Job not found');
    t.expect(await send('POST', '/api/applications/contact', hirer, { workerId: bad }), 404, 'Worker not found');
    t.expect(await get(`/api/applications/job/${id}`, hirer), 404, 'Job not found');
    t.expect(await send('PUT', `/api/applications/${id}`, hirer, { status: 'accepted' }), 404, 'Application not found');
    t.expect(await send('PATCH', `/api/applications/${id}/withdraw`, worker), 404, 'Application not found');
    t.expect(await send('POST', '/api/messages', worker, { receiverId: bad, content: 'Hello' }), 404, 'Receiver not found');
    t.expect(await get(`/api/messages/${worker.id}_${id}`, worker), 403, 'You do not have access to this conversation');
    t.expect(await send('DELETE', `/api/messages/${id}`, worker), 404, 'Message not found');
    t.expect(await send('POST', '/api/reviews', hirer, { workerId: bad, rating: 5 }), 403);
    t.expect(await send('POST', '/api/reviews', hirer, { workerId: worker.id, jobId: bad, rating: 5 }), 404, 'Job not found');
    t.expect(await get(`/api/reviews/worker/${id}`), 400, 'Invalid worker id');
    t.expect(await send('PUT', `/api/reviews/${id}`, hirer, { rating: 1 }), 404, 'Review not found');
    t.expect(await send('DELETE', `/api/reviews/${id}`, hirer), 404, 'Review not found');
    t.expect(await pay(bad, 5), 404, 'Application not found');
    t.expect(await order(bad, 5), 404, 'Application not found');
    t.expect(await send('PUT', `/api/payments/${id}/confirm`, worker), 404, 'Payment not found');
    t.expect(await get(`/api/payments/job/${id}`, hirer), 404, 'Job not found');
    t.expect(await get(`/api/payments/application/${id}`, hirer), 404, 'Application not found');
    t.expect(await send('PATCH', `/api/admin/users/${id}/status`, admin, { isActive: false }), 404, 'User not found');
    t.expect(await send('DELETE', `/api/admin/users/${id}`, admin), 404, 'User not found');
    t.expect(await send('PATCH', `/api/admin/jobs/${id}/status`, admin, { status: 'open' }), 404, 'Job not found');
    t.expect(await send('PATCH', `/api/admin/applications/${id}/status`, admin, { status: 'pending' }), 404, 'Application not found');
    for (const path of [`/api/applications/check?jobId=${id}`, `/api/applications/check?workerId=${id}`]) {
      const check = await get(path, hirer);
      t.expect(check, 200);
      assert.deepEqual(check.body.data, { hasInteraction: false, application: null, conversationId: null });
    }
    assert.deepEqual((await get(`/api/admin/applications?jobId=${id}`, admin)).body.data, []);
  }
  // An object instead of an ID is not an ID either.
  t.expect(await send('POST', '/api/applications', worker, { jobId: { $ne: null } }), 404, 'Job not found');
});

test('text and numbers that break a rule say which rule', async () => {
  const job = (fields) =>
    t.call('POST', '/api/jobs', {
      as: hirer,
      body: { title: 'Wall', description: 'A wall', category: 'Mason', location: { address: 'Delhi' }, ...fields }
    });
  t.expect(await job({ title: 'x'.repeat(121) }), 400, 'Title cannot exceed 120 characters');
  t.expect(await job({ title: '   ' }), 400, 'Job title is required');
  t.expect(await job({ description: 'x'.repeat(501) }), 400, 'Description cannot exceed 500 characters');
  t.expect(await job({ title: 'Wall\u0000' }), 400, 'This text contains a character that cannot be saved');
  t.expect(await job({ workersRequired: 1e12 }), 400, 'This number is too large');
  t.expect(await job({ wage: { amount: 1e300 } }), 400, 'This amount is too large');

  const { _id } = await t.job(hirer);
  const change = (body) => t.call('PUT', `/api/jobs/${_id}`, { as: hirer, body });
  t.expect(await change({ title: 'x'.repeat(121) }), 400, 'Title cannot exceed 120 characters');
  t.expect(await change({ description: '' }), 400, 'Description is required');

  const profile = (body) => t.call('PUT', '/api/auth/profile', { as: worker, body });
  t.expect(await profile({ name: 'x'.repeat(81) }), 400, 'Name cannot exceed 80 characters');
  t.expect(await profile({ name: 'R' }), 400, 'Name must be at least 2 characters');
  t.expect(await profile({ phone: '12345' }), 400, 'Phone must be exactly 10 digits');
});

test('whole workers and years, and only real map positions', async () => {
  const job = await t.job(hirer, { workersRequired: 2.5, location: { address: 'Delhi', lat: 95, lng: 77 } });
  assert.equal(job.workersRequired, 3);
  assert.deepEqual(job.location, { address: 'Delhi' });
  assert.deepEqual((await t.job(hirer, { location: { address: 'Delhi', lat: 28.7 } })).location, { address: 'Delhi' });

  const person = await t.person('worker', { location: { city: 'Delhi', lat: 28.7 } });
  assert.deepEqual((await t.call('GET', '/api/auth/me', { as: person })).body.data.location, { city: 'Delhi', area: '' });
  const profile = await t.profile(person, { yearsOfExperience: 2.9, location: { address: 'Delhi', lat: 28.7, lng: 200 } });
  assert.equal(profile.yearsOfExperience, 2);
  assert.deepEqual(profile.location, { address: 'Delhi' });
});

/* ─── Search ─── */

test('search takes typed signs as they are', async () => {
  const names = ['Paint 50% of a wall', 'Paint 500 walls', 'File_name job', 'Filexname job', 'Back\\slash job'];
  for (const title of names) await t.job(hirer, { title });
  const find = async (q) =>
    (await t.call('GET', `/api/jobs?limit=50&q=${encodeURIComponent(q)}`)).body.data.jobs.map((j) => j.title).sort();
  assert.deepEqual(await find('50%'), [names[0]]);
  assert.deepEqual(await find('file_'), [names[2]]);
  assert.deepEqual(await find('k\\s'), [names[4]]);
  assert.deepEqual(await find("'; DROP TABLE jobs; --"), []);
  for (const sort of ['constructor', 'id; DROP TABLE jobs', '__proto__']) {
    t.expect(await t.call('GET', `/api/jobs?sort=${encodeURIComponent(sort)}`), 200);
    t.expect(await t.call('GET', `/api/workers?sort=${encodeURIComponent(sort)}`), 200);
  }
});

test('the score and distance made in SQL are those of utils/helpers.js', async () => {
  const places = [[28.7, 77.1], [28.9, 77.3], [28.4, 77.0], null];
  for (const [i, place] of places.entries()) {
    const person = await t.person('worker');
    await t.profile(person, {
      category: 'Welder',
      wage: { amount: 500 + i * 133, unit: 'daily' },
      location: place ? { address: 'Delhi', lat: place[0], lng: place[1] } : { address: 'Delhi' }
    });
    await sql('UPDATE worker_profiles SET rating_avg = $1, created_at = now() - $2::interval WHERE user_id = $3', [i + 1.5, `${i * 9} days`, person.id]);
    await t.job(hirer, { category: 'Welder', wage: { amount: 500 + i * 133 }, location: place ? { lat: place[0], lng: place[1] } : { address: 'Delhi' } });
  }
  const here = [28.65, 77.2];
  for (const [list, perspective] of [['workers', 'hirer'], ['jobs', 'worker']]) {
    const res = await t.call('GET', `/api/${list}?category=Welder&sort=best&lat=${here[0]}&lng=${here[1]}&radiusKm=80`);
    const rows = res.body.data[list];
    assert.equal(rows.length, 4);
    const pay = wageBoundsFromAmounts(rows.map((r) => r.wage.amount));
    for (const row of rows) {
      const distanceKm = haversineDistance(...here, row.location.lat, row.location.lng);
      const expected = smartScore(
        { distanceKm, wageAmount: row.wage.amount, ratingAvg: row.rating?.avg ?? 0, createdAt: row.createdAt },
        { perspective, wageMin: pay.min, wageMax: pay.max, maxDistanceKm: 80 }
      );
      if (distanceKm === null) assert.equal(row.distanceKm, null);
      else assert.ok(Math.abs(row.distanceKm - distanceKm) < 0.01, `${row.distanceKm} km is not ${distanceKm} km`);
      assert.ok(Math.abs(row.smartScore - expected) < 0.0005, `${row.smartScore} is not ${expected}`);
    }
  }
});

/* ─── Deleting ─── */

test('a job with a payment or a review stays', async () => {
  const remove = (job) => t.call('DELETE', `/api/jobs/${job._id}`, { as: hirer });
  const paid = await t.takenJob(hirer, worker, 'completed');
  t.expect(await pay(paid.application._id, 500), 201);
  // Admins can settle an application afterwards, so the job has no accepted worker any more.
  const settle = (application) =>
    t.call('PATCH', `/api/admin/applications/${application._id}/status`, { as: admin, body: { status: 'rejected' } });
  t.expect(await settle(paid.application), 200);
  t.expect(await remove(paid.job), 400, 'This job has a payment, so it cannot be deleted. It stays in your list as a record.');

  const rated = await t.takenJob(hirer, worker);
  t.expect(await t.call('POST', '/api/reviews', { as: hirer, body: { workerId: worker.id, jobId: rated.job._id, rating: 4 } }), 201);
  t.expect(await settle(rated.application), 200);
  t.expect(await remove(rated.job), 400, 'This job has a review, so it cannot be deleted. You can close it instead.');
  assert.equal(await jobStatus(rated.job), 'filled');
});

test('a person without any history is erased and can sign up again', async () => {
  const person = await t.person('worker');
  await t.profile(person);
  t.expect(await t.call('DELETE', `/api/admin/users/${person.id}`, { as: admin }), 200, 'User and all associated data deleted successfully');
  const { rows } = await sql('SELECT (SELECT count(*)::int FROM users WHERE id = $1) AS person, (SELECT count(*)::int FROM worker_profiles WHERE user_id = $1) AS profile', [person.id]);
  assert.deepEqual(rows[0], { person: 0, profile: 0 });
  t.expect(await t.call('POST', '/api/auth/register', { body: { name: 'Again', email: person.email, password: t.PASSWORD } }), 201);
});

const CLOSED =
  'This person has past work, so the account was closed. Their name, phone, email and photo were removed. The work and payment records stay.';

test('a worker with history is closed, not erased', async () => {
  const leaving = await t.person('worker', { phone: '9123456780', location: { city: 'Delhi', area: 'Rohini' } });
  await t.profile(leaving);
  const picture = 'https://res.cloudinary.com/test/image/upload/v1/kaamsetu/portfolio/leaving.jpg';
  await sql('UPDATE worker_profiles SET portfolio = $1 WHERE user_id = $2', [[picture], leaving.id]);

  const done = await t.takenJob(hirer, leaving, 'completed');
  t.expect(await pay(done.application._id, 650), 201);
  const running = await t.takenJob(hirer, leaving, 'in_progress');
  const waiting = await t.job(hirer);
  await t.apply(leaving, waiting);
  t.expect(await t.call('POST', '/api/messages', { as: leaving, body: { receiverId: hirer.id, content: 'See you' } }), 201);

  t.expect(await t.call('DELETE', `/api/admin/users/${leaving.id}`, { as: admin }), 200, CLOSED);
  assert.equal(await t.sent('pictureDeleted', (id) => id.includes('leaving')), 'kaamsetu/portfolio/leaving');

  // Gone for everyone, as after deleting today.
  const login = await t.call('POST', '/api/auth/login', { body: { email: leaving.email, password: t.PASSWORD } });
  t.expect(login, 401, 'Invalid email or password');
  t.expect(await t.call('GET', '/api/auth/me', { as: leaving }), 401, 'Not authorized, user not found');
  t.expect(await t.call('GET', `/api/users/${leaving.id}`), 404, 'User not found');
  t.expect(await t.call('GET', `/api/workers/${leaving.id}`), 404, 'Worker not found');
  t.expect(await t.call('POST', '/api/applications/contact', { as: hirer, body: { workerId: leaving.id } }), 404, 'Worker not found');
  t.expect(await t.call('POST', '/api/messages', { as: hirer, body: { receiverId: leaving.id, content: 'Hello?' } }), 404, 'Receiver not found');
  t.expect(await t.call('PATCH', `/api/admin/users/${leaving.id}/status`, { as: admin, body: { isActive: true } }), 404, 'User not found');
  t.expect(await t.call('DELETE', `/api/admin/users/${leaving.id}`, { as: admin }), 404, 'User not found');
  const list = await t.call('GET', `/api/admin/users?limit=100`, { as: admin });
  assert.ok(!list.body.data.some((p) => p._id === leaving.id));

  // Nothing that identifies the person is left in the database.
  const { rows } = await sql('SELECT * FROM users WHERE id = $1', [leaving.id]);
  const { id, name, role, is_active, is_verified, active_mode, last_login, closed_at, created_at, updated_at, ...rest } = rows[0];
  assert.equal(name, 'Closed account');
  assert.equal(is_active, false);
  assert.ok(closed_at);
  assert.ok(Object.values(rest).every((v) => v === null || v === ''), JSON.stringify(Object.keys(rest)));

  // The work history stays for the hirer.
  const payments = await t.call('GET', `/api/payments/job/${done.job._id}`, { as: hirer });
  assert.equal(payments.body.data[0].amount, 650);
  assert.equal(payments.body.data[0].workerId.name, 'Closed account');
  const applicants = async (job) =>
    (await t.call('GET', `/api/applications/job/${job._id}`, { as: hirer })).body.data.map((a) => a.status);
  assert.deepEqual(await applicants(done.job), ['accepted']);
  assert.deepEqual(await applicants(running.job), ['withdrawn']);
  assert.deepEqual(await applicants(waiting), ['withdrawn']);
  const chats = await t.call('GET', '/api/messages/conversations', { as: hirer });
  assert.equal(chats.body.data.find((c) => c.otherUserId === leaving.id).name, 'Closed account');

  // The email and phone are free again.
  t.expect(
    await t.call('POST', '/api/auth/register', { body: { name: 'Back again', email: leaving.email, phone: '9123456780', password: t.PASSWORD } }),
    201
  );
});

test('a hirer with history is closed: open work ends, finished work stays', async () => {
  const leaving = await t.person('hirer');
  const open = await t.job(leaving);
  const application = await t.apply(worker, open);
  const running = await t.takenJob(leaving, worker, 'in_progress');
  const done = await t.takenJob(leaving, worker, 'completed');

  t.expect(await t.call('DELETE', `/api/users/${leaving.id}`, { as: admin }), 200, CLOSED);
  assert.equal(await jobStatus(open), 'cancelled');
  assert.equal(await jobStatus(running.job), 'cancelled');
  assert.equal(await jobStatus(done.job), 'completed');
  t.expect(await apply(other, open), 400, 'This job is no longer accepting applications');
  const mine = await t.call('GET', '/api/applications/mine', { as: worker });
  const seen = mine.body.data.find((a) => a._id === application._id);
  assert.equal(seen.hirerId.name, 'Closed account');
});

/* ─── When the database is away for a moment ─── */

test('cut connections: the next request works', async () => {
  for (let i = 0; i < 3; i += 1) {
    await Promise.all([1, 2, 3, 4].map(() => t.call('GET', '/api/jobs')));
    await sql('SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = current_database() AND pid <> pg_backend_pid()');
    await new Promise((r) => setTimeout(r, 100));
    t.expect(await t.call('GET', '/api/auth/me', { as: hirer }), 200);
  }
});

test('a database problem is not a sign-out, and shows no database text', async () => {
  await sql('ALTER TABLE users RENAME TO users_away');
  try {
    for (const [method, path, body] of [
      ['GET', '/api/auth/me'],
      ['POST', '/api/auth/login', { email: hirer.email, password: t.PASSWORD }],
      ['POST', '/api/auth/register', { name: 'Someone', email: 'private-person@example.com', password: t.PASSWORD }]
    ]) {
      const res = await t.call(method, path, { as: hirer, body });
      assert.equal(res.status, 500);
      assert.deepEqual(res.body, { success: false, code: 'SERVER_ERROR', message: 'Internal server error' });
    }
  } finally {
    await sql('ALTER TABLE users_away RENAME TO users');
  }
  t.expect(await t.call('GET', '/api/auth/me', { as: hirer }), 200);
  assert.match(t.log(), /database error 42P01/);
  assert.doesNotMatch(t.log(), /private-person|\$2[aby]\$/);

  // Node gives no message when the database refuses the connection, only this code.
  assert.equal(describeForLog(Object.assign(new AggregateError([]), { code: 'ECONNREFUSED' })), 'ECONNREFUSED');
});
