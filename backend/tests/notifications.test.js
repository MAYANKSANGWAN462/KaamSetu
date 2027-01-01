/** /api/notifications: reading, counting, marking, and what is saved when. */
const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { useServer } = require('./helpers');
const { sql, serverSettings } = require('./helpers/database');

const t = useServer('notifications');
let hirer;
let worker;

before(async () => {
  [hirer, worker] = await Promise.all([t.person('hirer', { name: 'Hirer' }), t.person('worker', { name: 'Worker' })]);
});

const list = async (as, query = '') => t.expect(await t.call('GET', `/api/notifications${query}`, { as }), 200).data;
const unread = async (as) => t.expect(await t.call('GET', '/api/notifications/unread/count', { as }), 200).data.unreadCount;
const readOne = (as, id) => t.call('PATCH', `/api/notifications/${id}/read`, { as });
const write = (from, to, content) => t.call('POST', '/api/messages', { as: from, body: { receiverId: to.id, content } });

test('only for people who are signed in', async () => {
  for (const [method, path] of [['GET', ''], ['GET', '/unread/count'], ['PATCH', '/read-all'], ['PATCH', `/${t.missingId()}/read`]]) {
    assert.equal((await t.call(method, `/api/notifications${path}`)).status, 401);
  }
});

test('newest first, in pages, also when new ones arrive in between', async () => {
  const me = await t.person('hirer');
  const jobs = [];
  for (const n of [1, 2, 3, 4, 5]) {
    jobs.push(await t.job(me, { title: `Job ${n}` }));
    await t.apply(worker, jobs.at(-1));
  }
  const titles = (page) => page.notifications.map((n) => n.values.job);
  const first = await list(me, '?limit=2');
  assert.deepEqual(titles(first), ['Job 5', 'Job 4']);
  assert.equal(first.unreadCount, 5);
  const { _id, createdAt, ...line } = first.notifications[0];
  assert.deepEqual(line, { type: 'newApplication', values: { job: 'Job 5', name: 'Worker' }, link: `/jobs/${jobs[4]._id}`, isRead: false });
  assert.ok(_id && createdAt);

  await t.apply(await t.person('worker'), jobs[0]);
  const second = await list(me, `?limit=2&before=${first.next}`);
  assert.deepEqual(titles(second), ['Job 3', 'Job 2']);
  const third = await list(me, `?limit=2&before=${second.next}`);
  assert.deepEqual(titles(third), ['Job 1']);
  assert.equal(third.next, null);
  for (const wrong of ['nonsense', `2027-99-99T00:00:00.000Z_${t.missingId()}`, '2027-01-01T00:00:00.000Z_nobody']) {
    t.expect(await t.call('GET', `/api/notifications?before=${wrong}`, { as: me }), 400);
  }
});

test('read one, read all, and never those of someone else', async () => {
  const me = await t.person('hirer');
  for (const n of [1, 2, 3]) await t.apply(worker, await t.job(me, { title: `Job ${n}` }));
  const { notifications } = await list(me);
  t.expect(await readOne(worker, notifications[0]._id), 404, 'Notification not found');
  t.expect(await readOne(me, 'nonsense'), 404);
  assert.equal(await unread(me), 3);
  t.expect(await readOne(me, notifications[0]._id), 200);
  t.expect(await readOne(me, notifications[0]._id), 200);
  assert.equal(await unread(me), 2);
  assert.deepEqual((await list(me)).notifications.map((n) => n.isRead), [true, false, false]);

  const others = await unread(hirer);
  const all = await t.call('PATCH', '/api/notifications/read-all', { as: me });
  assert.deepEqual(t.expect(all, 200).data, { count: 2 });
  assert.equal(await unread(me), 0);
  assert.equal(await unread(hirer), others);
});

test('one line for each chat: the newest message, unread again, and gone after reading', async () => {
  const me = await t.person('worker');
  const { conversationId } = await t.contact(hirer, me);
  const chat = async () => (await list(me)).notifications.filter((n) => n.type === 'newMessage');
  await write(hirer, me, 'First');
  await readOne(me, (await chat())[0]._id);
  const last = (await write(hirer, me, `Second ${'👷🏽‍♀️'.repeat(200)}`)).body.data;
  const lines = await chat();
  assert.equal(lines.length, 1);
  assert.equal(lines[0].isRead, false);
  assert.match(lines[0].values.text, /^Second 👷/u);
  assert.equal([...lines[0].values.text].length, 120);
  assert.equal(lines[0].link, `/messages/${conversationId}`);

  const older = last._id;
  await write(hirer, me, 'Third');
  const see = (lastMessageId) => t.call('PATCH', `/api/messages/${conversationId}/read`, { as: me, body: { lastMessageId } });
  await see(older);
  assert.equal((await chat())[0].isRead, false, 'the newest message was not seen yet');
  const newest = (await t.call('GET', `/api/messages/${conversationId}`, { as: me })).body.data.messages.at(-1);
  await see(newest._id);
  assert.equal((await chat())[0].isRead, true);

  const deleted = (await write(hirer, me, 'Wrong words')).body.data;
  await t.call('DELETE', `/api/messages/${deleted._id}`, { as: hirer });
  assert.deepEqual(await chat(), [], 'a deleted message cannot be read in the news');
});

test('a message sent again brings no second news', async () => {
  const me = await t.person('worker');
  await t.contact(hirer, me);
  const body = { receiverId: me.id, content: 'Once', clientId: t.missingId() };
  await t.call('POST', '/api/messages', { as: hirer, body });
  await t.call('PATCH', '/api/notifications/read-all', { as: me });
  await t.call('POST', '/api/messages', { as: hirer, body });
  assert.equal(await unread(me), 0);
});

test('two people write to each other at the same moment', async () => {
  const me = await t.person('worker');
  await t.contact(hirer, me);
  const answers = await Promise.all(Array.from({ length: 12 }, (_, i) => (i % 2 ? write(hirer, me, `a${i}`) : write(me, hirer, `b${i}`))));
  answers.forEach((res) => t.expect(res, 201));
});

test('both or neither: without the news the change is not saved either', async () => {
  const job = await t.job(hirer);
  await sql('ALTER TABLE notifications ADD CONSTRAINT stop_for_test CHECK (type <> \'newApplication\') NOT VALID');
  try {
    assert.equal((await t.call('POST', '/api/applications', { as: worker, body: { jobId: job._id } })).status >= 400, true);
  } finally {
    await sql('ALTER TABLE notifications DROP CONSTRAINT stop_for_test');
  }
  const { rows } = await sql('SELECT count(*)::int AS number FROM applications WHERE job_id = $1', [job._id]);
  assert.equal(rows[0].number, 0);
  t.expect(await t.call('POST', '/api/applications', { as: worker, body: { jobId: job._id } }), 201);
});

test('after 90 days news is removed, by one server at a time', async () => {
  const me = await t.person('hirer');
  for (const title of ['Old', 'Still new']) await t.apply(worker, await t.job(me, { title }));
  const age = (title, days) =>
    sql(`UPDATE notifications SET created_at = now() - make_interval(days => $2) WHERE "values"->>'job' = $1`, [title, days]);
  await age('Old', 91);
  await age('Still new', 89);

  process.env.DATABASE_URL = serverSettings.DATABASE_URL;
  const { cleanNews, LOCK } = require('../utils/cleanup');
  const { db } = require('../db');
  try {
    await db.transaction(async (other) => {
      await other.raw('SELECT pg_advisory_xact_lock(?)', [LOCK]);
      assert.equal(await cleanNews(), null, 'another server is doing it');
    });
    assert.equal(await cleanNews(), 1);
    assert.deepEqual((await list(me)).notifications.map((n) => n.values.job), ['Still new']);
  } finally {
    await db.destroy();
  }
});

test('a person who is erased takes their news along', async () => {
  const admin = await t.admin();
  const me = await t.person('hirer');
  const gone = await t.person('worker');
  const job = await t.job(me);
  await t.apply(gone, job);
  await t.call('DELETE', `/api/jobs/${job._id}`, { as: me });
  t.expect(await t.call('DELETE', `/api/admin/users/${gone.id}`, { as: admin }), 200, 'User and all associated data deleted successfully');
  const { rows } = await sql('SELECT count(*)::int AS number FROM notifications WHERE user_id = $1 OR actor_id = $1', [gone.id]);
  assert.equal(rows[0].number, 0);
});
