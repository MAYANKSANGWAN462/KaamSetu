/** /api/admin: the admin screens. */
const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { useServer } = require('./helpers');

const t = useServer('admin');
let admin;
let hirer;
let worker;

before(async () => {
  admin = await t.admin();
  hirer = await t.person('hirer', { name: `Hirer ${t.tag}` });
  worker = await t.person('worker', { name: `Worker ${t.tag}`, phone: '9000000041' });
  await t.profile(worker);
});

const get = (path) => t.call('GET', `/api/admin${path}`, { as: admin });
const patch = (path, body) => t.call('PATCH', `/api/admin${path}`, { as: admin, body });
const login = (body) => t.call('POST', '/api/admin/login', { body });

test('login', async () => {
  const other = await t.admin();
  const res = await login({ email: other.email.toUpperCase(), password: t.PASSWORD });
  t.expect(res, 200, 'Admin login successful');
  t.recorded('login', res);
  assert.equal(res.headers.get('set-cookie'), null, 'the admin login never touches the normal one');

  t.expect(await login({ email: other.email }), 400, 'Email and password are required');
  t.expect(await login({ email: other.email, password: 'wrong' }), 401, 'Invalid admin credentials');
  t.expect(await login({ email: hirer.email, password: t.PASSWORD }), 401, 'Invalid admin credentials');
  t.expect(await patch(`/users/${other.id}/status`, { isActive: false }), 200);
  t.expect(await login({ email: other.email, password: t.PASSWORD }), 403, 'Admin account is deactivated');
});

test('numbers', async () => {
  const numbers = async () => (await get('/stats')).body.data;
  const before = await numbers();
  assert.equal(before.health.db, 'connected');
  assert.equal(before.health.nodeEnv, 'development');
  assert.ok(before.recentUsers.length <= 5);
  t.recorded('newest person', { status: 200, body: before.recentUsers[0] });

  const boss = await t.person('hirer');
  const helper = await t.person('worker');
  await t.profile(helper);
  await t.job(boss);
  await t.takenJob(boss, helper);
  const after = await numbers();
  const change = Object.fromEntries(
    Object.keys(before).filter((k) => typeof before[k] === 'number').map((k) => [k, after[k] - before[k]])
  );
  assert.deepEqual(change, {
    totalUsers: 2, totalWorkers: 1, totalHirers: 1, activeUsers: 2, admins: 0,
    totalJobs: 2, activeJobs: 1, filledJobs: 1, totalWorkerPosts: 1, recentRegistrations: 2
  });
});

test('list of people, with filters', async () => {
  const people = async (query) => {
    const res = await get(`/users?${new URLSearchParams({ q: t.tag, limit: 100, ...query })}`);
    t.expect(res, 200);
    return res.body;
  };
  const named = await people({ q: `worker ${t.tag}` });
  assert.deepEqual(named.data.map((u) => u._id), [worker.id]);
  assert.deepEqual(named.pagination, { page: 1, limit: 100, total: 1, totalPages: 1 });
  t.recorded('one person', { status: 200, body: named });
  assert.deepEqual((await people({ q: `.*${t.tag}` })).data, []);
  assert.deepEqual((await people({ q: `%${t.tag}` })).data, []);

  const undecided = await t.person();
  const has = (list, person) => list.data.some((u) => u._id === person.id);
  assert.ok(has(await people({ role: 'admin' }), admin));
  assert.ok(!has(await people({ role: 'admin' }), hirer));
  assert.ok(has(await people({ mode: 'hirer' }), hirer));
  assert.ok(!has(await people({ mode: 'hirer' }), worker));
  assert.ok(has(await people({ mode: 'none' }), undecided));
  await patch(`/users/${undecided.id}/status`, { isActive: false });
  assert.ok(has(await people({ status: 'suspended' }), undecided));
  assert.ok(!has(await people({ status: 'active' }), undecided));
  const pages = await people({ limit: 1, page: 2 });
  assert.equal(pages.data.length, 1);
  assert.equal(pages.pagination.totalPages, pages.pagination.total);
});

test('lists of workers, jobs, applications and chats', async () => {
  const newest = await t.person('worker', { name: 'Newest', phone: '9000000042' });
  await t.profile(newest);
  const workers = await get('/workers?limit=1');
  assert.equal(workers.body.data[0].userId._id, newest.id);
  assert.equal(workers.body.pagination.totalPages, workers.body.pagination.total);
  t.recorded('one worker', { status: 200, body: workers.body.data });

  const job = await t.job(hirer, { title: `Roof ${t.tag}` });
  const jobs = await get(`/jobs?q=ROOF ${t.tag}`);
  t.recorded('one job', jobs);
  assert.deepEqual((await get(`/jobs?q=${t.tag}&status=completed`)).body.data, []);
  assert.equal((await get(`/jobs?q=${t.tag}&status=all`)).body.data.length, 1);

  await t.apply(worker, job);
  t.recorded('one application', await get(`/applications?jobId=${job._id}`));
  assert.deepEqual((await get(`/applications?jobId=${job._id}&status=accepted`)).body.data, []);
  assert.equal((await get(`/applications?jobId=${job._id}&status=pending`)).body.data.length, 1);

  await t.call('POST', '/api/messages', { as: hirer, body: { receiverId: worker.id, content: 'secret words' } });
  await t.call('POST', '/api/messages', { as: hirer, body: { receiverId: worker.id, content: 'more words' } });
  const chats = await get('/conversations?limit=1');
  t.recorded('one chat', chats);
  assert.deepEqual(chats.body.data[0].participants, [hirer.id]);
  assert.ok(!JSON.stringify(chats.body).includes('words'), 'the text of a chat is never shown');
});

test('suspend and activate', async () => {
  const person = await t.person('worker');
  t.expect(await patch(`/users/${person.id}/status`, { isActive: 'no' }), 400, 'isActive (boolean) is required');
  t.expect(await patch(`/users/${admin.id}/status`, { isActive: false }), 400, 'You cannot suspend your own admin account');
  t.expect(await patch(`/users/${t.missingId()}/status`, { isActive: false }), 404, 'User not found');
  const off = await patch(`/users/${person.id}/status`, { isActive: false });
  t.expect(off, 200, 'User suspended');
  t.recorded('suspended', off);
  t.expect(await patch(`/users/${person.id}/status`, { isActive: true }), 200, 'User activated');
  t.expect(await t.call('GET', '/api/auth/me', { as: person }), 200);
});

test('delete a person without any history', async () => {
  const person = await t.person('worker');
  await t.profile(person);
  const remove = (id) => t.call('DELETE', `/api/admin/users/${id}`, { as: admin });
  t.expect(await remove(admin.id), 400, 'You cannot delete your own admin account');
  t.expect(await remove(t.missingId()), 404, 'User not found');
  const res = await remove(person.id);
  t.expect(res, 200, 'User and all associated data deleted successfully');
  t.recorded('deleted', res);
  t.expect(await t.call('GET', `/api/users/${person.id}`), 404);
});

test('settle a job or an application', async () => {
  const job = await t.job(hirer);
  t.expect(await patch(`/jobs/${job._id}/status`, { status: 'gone' }), 400, 'Status must be one of: open, filled, in_progress, completed, cancelled');
  t.expect(await patch(`/jobs/${t.missingId()}/status`, { status: 'open' }), 404, 'Job not found');
  t.recorded('job settled', await patch(`/jobs/${job._id}/status`, { status: 'completed' }));

  const application = await t.apply(worker, await t.job(hirer));
  t.expect(await patch(`/applications/${application._id}/status`, { status: 'gone' }), 400, 'Status must be one of: pending, accepted, rejected, withdrawn, abandoned');
  t.expect(await patch(`/applications/${t.missingId()}/status`, { status: 'pending' }), 404, 'Application not found');
  t.recorded('application settled', await patch(`/applications/${application._id}/status`, { status: 'abandoned' }));
});

test('an admin may act on the jobs of others', async () => {
  const job = await t.job(hirer);
  t.expect(await t.call('PUT', `/api/jobs/${job._id}`, { as: admin, body: { title: 'Changed' } }), 200);
  t.expect(await t.call('PATCH', `/api/jobs/${job._id}/status`, { as: admin, body: { status: 'cancelled' } }), 200);
  t.expect(await t.call('DELETE', `/api/jobs/${job._id}`, { as: admin }), 200);
});
