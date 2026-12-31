/** /api/jobs: post, read, change, move on and delete. The search has its own file. */
const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { useServer } = require('./helpers');

const t = useServer('jobs');
let hirer;
let other;
let worker;

before(async () => {
  hirer = await t.person('hirer', { phone: '9000000021', location: { city: 'Delhi', area: 'Rohini', lat: 28.7, lng: 77.1 } });
  other = await t.person('hirer');
  worker = await t.person('worker');
});

const FULL = {
  title: ' Three masons ',
  description: ' Three days of work ',
  category: 'Mason',
  wage: { amount: 899.5, unit: 'job' },
  workersRequired: 3,
  duration: '3 days',
  requiredSkills: [' bricks ', '', 'plaster'],
  location: { address: 'Rohini', lat: 28.73, lng: 77.05 },
  startDate: '2027-02-01'
};

test('post a job', async () => {
  const post = (body) => t.call('POST', '/api/jobs', { as: hirer, body });
  const full = await post(FULL);
  t.expect(full, 201, 'Job posted successfully');
  assert.equal(full.body.data.startDate, '2027-02-01T00:00:00.000Z');
  t.recorded('all details', full);
  t.recorded('fewest details', await post({ title: 'Help', description: 'Carry boxes', category: 'Loader', location: 'Pune' }));

  const missing = 'title, description, and category are required';
  t.expect(await post({ ...FULL, title: '' }), 400, missing);
  t.expect(await post({ ...FULL, description: undefined }), 400, missing);
  t.expect(await post({ ...FULL, category: undefined }), 400, missing);
  t.expect(
    await post({ ...FULL, category: 'Astronaut' }),
    400,
    'Invalid category. Valid values: Construction, Agriculture, Household, Technical, Other'
  );
  t.expect(await post({ ...FULL, location: undefined }), 400, 'location must include address or lat/lng coordinates');
});

test('my jobs, with the number of applications', async () => {
  const owner = await t.person('hirer');
  const older = await t.job(owner, { title: 'Older' });
  await t.job(owner, { title: 'Newer' });
  await t.apply(worker, older);
  const mine = await t.call('GET', '/api/jobs/mine', { as: owner });
  t.expect(mine, 200);
  assert.deepEqual(mine.body.data.map((j) => [j.title, j.applicationCount]), [['Newer', 0], ['Older', 1]]);
  t.recorded('my jobs', mine);
  assert.deepEqual((await t.call('GET', '/api/jobs/my-jobs', { as: owner })).body, mine.body);
});

test('the older list of my applications', async () => {
  const person = await t.person('worker');
  await t.apply(person, await t.job(hirer));
  await t.contact(hirer, person);
  const res = await t.call('GET', '/api/jobs/applications/my', { as: person });
  t.expect(res, 200);
  t.recorded('older list of my applications', res);
});

test('one job', async () => {
  const job = await t.job(hirer, FULL);
  const look = (as) => t.call('GET', `/api/jobs/${job._id}`, { as });
  t.recorded('seen by nobody signed in', await look());
  assert.equal((await look(worker)).body.data.hirerId.phone, undefined);
  t.recorded('seen by the owner', await look(hirer));
  await t.apply(worker, job);
  const known = await look(worker);
  assert.equal(known.body.data.hirerId.phone, '9000000021');
  assert.equal(known.body.data.applicationCount, 1);
  t.recorded('seen after applying', known);
  t.expect(await t.call('GET', `/api/jobs/${t.missingId()}`), 404, 'Job not found');
});

test('change a job', async () => {
  const job = await t.job(hirer, FULL);
  const change = (body, as = hirer, id = job._id) => t.call('PUT', `/api/jobs/${id}`, { as, body });

  const small = await change({ title: ' New title ', startDate: '', hirerId: other.id, status: 'completed' });
  t.expect(small, 200, 'Job updated successfully');
  t.recorded('one change', small);
  assert.equal(small.body.data.status, 'open');
  assert.equal(small.body.data.hirerId, hirer.id);
  t.recorded('every change', await change({
    description: 'Other work',
    category: 'Cook',
    workersRequired: 0,
    duration: '',
    requiredSkills: 'none',
    location: 'Agra',
    budget: 1200,
    startDate: '2027-03-01'
  }));

  t.expect(await change({ category: 'Astronaut' }), 400);
  t.expect(await change({ title: 'Mine now' }, other), 403, 'Not authorized to update this job');
  t.expect(await change({ title: 'x' }, hirer, t.missingId()), 404, 'Job not found');
  await t.setJob(hirer, job, 'cancelled');
  t.expect(await change({ title: 'Too late' }), 400, 'Only open jobs can be updated');
});

test('move a job on', async () => {
  const move = (job, status, as = hirer) => t.call('PATCH', `/api/jobs/${job._id}/status`, { as, body: { status } });
  const job = await t.job(hirer);
  t.expect(await move(job, 'finished'), 400, 'Invalid status. Valid values: open, filled, in_progress, completed, cancelled');
  t.expect(await move(job, 'completed'), 400, "Cannot move job from 'open' to 'completed'");
  t.expect(await move(job, 'cancelled', other), 403, 'Not authorized');
  t.expect(await move({ _id: t.missingId() }, 'cancelled'), 404, 'Job not found');
  t.recorded('closed', await move(job, 'cancelled'));
  t.recorded('opened again', await move(job, 'open'));

  const { job: taken } = await t.takenJob(hirer, worker);
  t.expect(await move(taken, 'completed'), 400, "Cannot move job from 'filled' to 'completed'");
  t.recorded('started', await move(taken, 'in_progress'));
  t.recorded('finished', await move(taken, 'completed'));
  t.expect(await move(taken, 'cancelled'), 400, "Cannot move job from 'completed' to 'cancelled'");

  const { job: filled } = await t.takenJob(hirer, worker);
  t.expect(await move(filled, 'cancelled'), 200);
  const { job: running } = await t.takenJob(hirer, worker, 'in_progress');
  t.expect(await move(running, 'cancelled'), 200, 'Job marked as cancelled');
});

test('delete a job', async () => {
  const remove = (job, as = hirer) => t.call('DELETE', `/api/jobs/${job._id}`, { as });
  const person = await t.person('worker');
  const job = await t.job(hirer);
  await t.apply(person, job);
  t.expect(await remove(job, other), 403, 'Not authorized to delete this job');
  const res = await remove(job);
  t.expect(res, 200, 'Job deleted successfully');
  t.recorded('deleted', res);
  t.expect(await t.call('GET', `/api/jobs/${job._id}`), 404);
  assert.deepEqual((await t.call('GET', '/api/applications/mine', { as: person })).body.data, []);
  t.expect(await remove(job), 404, 'Job not found');

  const { job: taken } = await t.takenJob(hirer, worker);
  t.expect(await remove(taken), 400, 'Cannot delete a job that has accepted workers. Close the job instead.');
});
