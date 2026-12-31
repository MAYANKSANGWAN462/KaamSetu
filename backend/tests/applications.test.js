/** /api/applications: apply, contact, accept, refuse and leave. */
const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { useServer } = require('./helpers');

const t = useServer('applications');
let hirer;
let worker;

before(async () => {
  hirer = await t.person('hirer');
  worker = await t.person('worker', { phone: '9000000031' });
  await t.profile(worker);
});

const chatId = (a, b) => [a.id, b.id].sort().join('_');
const answer = (application, status, as = hirer, end = '/status') =>
  t.call('PUT', `/api/applications/${application._id ?? application}${end}`, { as, body: { status } });
const leave = (application, as = worker) =>
  t.call('PATCH', `/api/applications/${application._id ?? application}/withdraw`, { as });

test('apply', async () => {
  const apply = (jobId, as = worker) => t.call('POST', '/api/applications', { as, body: { jobId } });
  const job = await t.job(hirer);
  const res = await apply(job._id);
  t.expect(res, 201, 'Application submitted successfully');
  t.recorded('applied', res);

  t.expect(await apply(job._id), 409, 'You have already applied for this job');
  t.expect(await apply(), 400, 'jobId is required');
  t.expect(await apply(t.missingId()), 404, 'Job not found');
  const closed = await t.job(hirer);
  await t.setJob(hirer, closed, 'cancelled');
  t.expect(await apply(closed._id), 400, 'This job is no longer accepting applications');

  const both = await t.person('hirer');
  const own = await t.job(both);
  await t.call('PATCH', '/api/auth/mode', { as: both, body: { mode: 'worker' } });
  t.expect(await apply(own._id, both), 400, 'You cannot apply to your own job posting');
  // A worker profile is not needed.
  t.expect(await apply(job._id, both), 201);
});

test('contact a worker', async () => {
  const person = await t.person('worker');
  const contact = (workerId) => t.call('POST', '/api/applications/contact', { as: hirer, body: { workerId } });
  const res = await contact(person.id);
  t.expect(res, 201, 'Contact request sent');
  assert.equal(res.body.data.conversationId, chatId(hirer, person));
  t.recorded('contacted', res);
  const again = await contact(person.id);
  t.expect(again, 200, 'Interaction already exists');
  assert.equal(again.body.data.application._id, res.body.data.application._id);
  t.recorded('contacted again', again);

  t.expect(await contact(), 400, 'workerId is required');
  t.expect(await contact(t.missingId()), 404, 'Worker not found');
  t.expect(await contact(hirer.id), 400, 'You cannot contact yourself');
});

test('my applications and the applicants of a job', async () => {
  const person = await t.person('worker', { phone: '9000000032' });
  const job = await t.job(hirer, { location: { address: 'Rohini', lat: 28.7, lng: 77.1 } });
  await t.contact(hirer, person);
  await t.apply(person, job);
  await t.apply(worker, job);

  const mine = await t.call('GET', '/api/applications/mine', { as: person });
  t.expect(mine, 200);
  t.recorded('my applications', mine);

  const list = (id, as = hirer) => t.call('GET', `/api/applications/job/${id}`, { as });
  const applicants = await list(job._id);
  t.expect(applicants, 200);
  assert.deepEqual(applicants.body.data.map((a) => a.workerId._id), [worker.id, person.id]);
  t.recorded('applicants', applicants);
  t.expect(await list(job._id, await t.person('hirer')), 403, 'Not authorized to view applicants for this job');
  t.expect(await list(t.missingId()), 404, 'Job not found');
  t.expect(await list(job._id, await t.admin()), 200);
});

test('check for a connection', async () => {
  const person = await t.person('worker');
  const job = await t.job(hirer);
  const check = (query, as) => t.call('GET', `/api/applications/check?${new URLSearchParams(query)}`, { as });
  t.expect(await check({}, person), 400, 'Provide jobId or workerId as query parameter');
  t.recorded('no connection', await check({ jobId: job._id }, person));
  await t.apply(person, job);
  const byWorker = await check({ jobId: job._id }, person);
  assert.equal(byWorker.body.data.conversationId, chatId(hirer, person));
  t.recorded('worker checks a job', byWorker);
  const byHirer = await check({ workerId: person.id }, hirer);
  assert.equal(byHirer.body.data.conversationId, chatId(hirer, person));
  t.recorded('hirer checks a worker', byHirer);
});

test('accept, refuse, and the last accept fills the job', async () => {
  const second = await t.person('worker');
  const third = await t.person('worker');
  const job = await t.job(hirer, { workersRequired: 2 });
  const [a, b, c] = [await t.apply(worker, job), await t.apply(second, job), await t.apply(third, job)];

  t.expect(await answer(a, 'maybe'), 400, 'Status must be "accepted", "rejected", or "abandoned"');
  t.expect(await answer(t.missingId(), 'accepted'), 404, 'Application not found');
  t.expect(await answer(a, 'accepted', await t.person('hirer')), 403, 'Not authorized to update this application');
  t.expect(await answer(a, 'abandoned'), 400, 'Can only mark accepted workers as abandoned');

  const first = await answer(a, 'accepted');
  t.expect(first, 200, 'Application accepted');
  assert.equal(first.body.job, null);
  t.recorded('first accepted', first);
  const last = await answer(b, 'accepted', hirer, '');
  assert.deepEqual(last.body.job, { _id: job._id, status: 'filled' });
  t.recorded('last accepted', last);
  assert.equal((await t.call('GET', `/api/jobs/${job._id}`)).body.data.status, 'filled');
  t.expect(await answer(c, 'accepted'), 400, 'This job only needs 2 worker(s) and that quota is already filled');
  t.recorded('refused', await answer(c, 'rejected'));
  t.recorded('left in the middle', await answer(b, 'abandoned'));
  // A place is free again.
  t.expect(await answer(c, 'accepted'), 200);

  // Accepting a direct contact has no job behind it.
  const contact = await t.contact(hirer, await t.person('worker'));
  t.recorded('direct contact accepted', await answer(contact.application, 'accepted'));
});

test('a worker takes an application back', async () => {
  const waiting = await t.apply(worker, await t.job(hirer));
  t.expect(await leave(waiting, await t.person('worker')), 403, 'Not authorized to withdraw this application');
  t.expect(await leave(t.missingId()), 404, 'Application not found');
  const res = await leave(waiting);
  t.expect(res, 200, 'Application withdrawn successfully.');
  t.recorded('taken back', res);
  t.expect(await leave(waiting), 400, "Cannot withdraw an application with status 'withdrawn'");

  const { job, application } = await t.takenJob(hirer, worker);
  t.recorded('left after being accepted', await leave(application));
  assert.equal((await t.call('GET', `/api/jobs/${job._id}`)).body.data.status, 'filled');

  const refused = await t.apply(worker, await t.job(hirer));
  await t.answer(hirer, refused, 'rejected');
  t.expect(await leave(refused), 400, "Cannot withdraw an application with status 'rejected'");
});
