/** /api/users: public details of a person, and the older admin addresses. */
const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { useServer } = require('./helpers');

const t = useServer('users');
let admin;

before(async () => {
  admin = await t.admin();
});

test('contact details are hidden from strangers', async () => {
  const worker = await t.person('worker', {
    phone: '9000000001',
    location: { city: 'Delhi', area: 'Rohini', lat: 28.7, lng: 77.1 }
  });
  await t.profile(worker);
  const hirer = await t.person('hirer');
  const look = (as) => t.call('GET', `/api/users/${worker.id}`, { as });

  t.recorded('seen by nobody signed in', await look());
  const stranger = await look(hirer);
  assert.equal(stranger.body.data.phone, undefined);
  assert.equal(stranger.body.data.email, undefined);
  t.recorded('seen by a stranger', stranger);
  t.recorded('seen by the person', await look(worker));
  t.recorded('seen by the admin', await look(admin));

  await t.contact(hirer, worker);
  const known = await look(hirer);
  assert.equal(known.body.data.phone, '9000000001');
  t.recorded('seen after contact', known);

  t.recorded('a person without a worker profile', await t.call('GET', `/api/users/${hirer.id}`));
  t.expect(await t.call('GET', `/api/users/${t.missingId()}`), 404, 'User not found');
});

test('admin: list and numbers', async () => {
  const person = await t.person('hirer');
  const list = await t.call('GET', '/api/users?page=1&limit=50', { as: admin });
  t.expect(list, 200);
  assert.deepEqual(Object.keys(list.body).sort(), ['data', 'page', 'success', 'total', 'totalPages']);
  assert.equal(list.body.totalPages, Math.ceil(list.body.total / 50));
  assert.equal(list.body.data[0]._id, person.id, 'newest first');
  t.recorded('one person in the list', { status: 200, body: list.body.data[0] });

  const pageTwo = await t.call('GET', '/api/users?page=2&limit=1', { as: admin });
  assert.equal(pageTwo.body.data[0]._id, list.body.data[1]._id);

  const numbers = async () => (await t.call('GET', '/api/users/stats', { as: admin })).body.data;
  const first = await numbers();
  const worker = await t.person('worker');
  await t.profile(worker);
  assert.deepEqual(await numbers(), {
    totalUsers: first.totalUsers + 1,
    workersCount: first.workersCount + 1,
    hirersCount: first.hirersCount,
    activeUsers: first.activeUsers + 1,
    workerProfilesCreated: first.workerProfilesCreated + 1
  });
});

test('admin: change a person', async () => {
  const person = await t.person('worker');
  const change = (id, body) => t.call('PUT', `/api/users/${id}`, { as: admin, body });
  const res = await change(person.id, {
    name: 'Changed',
    phone: '9000000002',
    location: { city: 'Agra', area: 'Taj' },
    role: 'admin',
    isActive: false,
    email: 'other@example.com'
  });
  t.expect(res, 200);
  t.recorded('changed by the admin', res);
  assert.equal(res.body.data.email, person.email);
  t.expect(await change(t.missingId(), { name: 'Nobody' }), 404, 'User not found');
});

test('admin: remove a person without any history', async () => {
  const person = await t.person('worker');
  await t.profile(person);
  const remove = (id) => t.call('DELETE', `/api/users/${id}`, { as: admin });
  const res = await remove(person.id);
  t.expect(res, 200, 'User deleted successfully');
  t.recorded('removed', res);
  t.expect(await t.call('GET', `/api/users/${person.id}`), 404);
  t.expect(await t.call('GET', `/api/workers/${person.id}`), 404);
  t.expect(await t.call('GET', '/api/auth/me', { as: person }), 401, 'Not authorized, user not found');
  t.expect(await remove(person.id), 404, 'User not found');
});
