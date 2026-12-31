/** /api/messages: writing, reading, unread numbers and deleting. */
const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { useServer } = require('./helpers');

const t = useServer('messages');
let hirer;
let worker;

before(async () => {
  hirer = await t.person('hirer', { name: 'Hirer' });
  worker = await t.person('worker', { name: 'Worker' });
  await t.contact(hirer, worker);
});

const chatId = (a, b) => [a.id, b.id].sort().join('_');
const write = (from, to, content) =>
  t.call('POST', '/api/messages', { as: from, body: { receiverId: to?.id, content } });
const read = (as, id, query = '') => t.call('GET', `/api/messages/${id}${query}`, { as });
const unread = async (as) => (await t.call('GET', '/api/messages/unread/count', { as })).body.data.unreadCount;

test('write: allowed and refused', async () => {
  const res = await write(hirer, worker, '  Are you free tomorrow?  ');
  t.expect(res, 201);
  assert.equal(res.body.data.conversationId, chatId(hirer, worker));
  t.recorded('sent', res);
  t.expect(await write(worker, hirer, 'नमस्ते, हाँ 👍'), 201);

  t.expect(await write(hirer, worker, '   '), 400, 'receiverId and content are required');
  t.expect(await write(hirer, null, 'Hello'), 400, 'receiverId and content are required');
  t.expect(await write(hirer, worker, 'x'.repeat(5001)), 400, 'Message cannot exceed 5000 characters');
  t.expect(await write(hirer, worker, 'x'.repeat(5000)), 201);
  t.expect(await write(hirer, hirer, 'Hello'), 400, 'You cannot message yourself');
  t.expect(await write(hirer, { id: t.missingId() }, 'Hello'), 404, 'Receiver not found');
  t.expect(await write(hirer, await t.person('worker'), 'Hello'), 403, 'You can only message users you have a job interaction with');
});

test('read a chat: oldest first, pages from the end, marked as read', async () => {
  const person = await t.person('worker', { name: 'Reader' });
  await t.contact(hirer, person);
  for (const n of [1, 2, 3, 4, 5]) t.expect(await write(hirer, person, `Message ${n}`), 201);
  const id = chatId(hirer, person);
  assert.equal(await unread(person), 5);

  const texts = (res) => res.body.data.messages.map((m) => m.content);
  const newest = await read(person, id, '?page=1&limit=2');
  assert.deepEqual(texts(newest), ['Message 4', 'Message 5']);
  assert.equal(newest.body.data.hasMore, true);
  assert.equal(newest.body.data.messages[0].isRead, false, 'shown as they were before reading');
  t.recorded('newest page', newest);
  assert.equal(await unread(person), 0, 'reading marks the whole chat');

  const oldest = await read(person, id, '?page=3&limit=2');
  assert.deepEqual(texts(oldest), ['Message 1']);
  assert.equal(oldest.body.data.hasMore, false);
  assert.equal(oldest.body.data.messages[0].isRead, true);
  assert.equal(texts(await read(hirer, id)).length, 5);
});

test('read a chat: refusals', async () => {
  const outsider = await t.person('worker');
  t.expect(await read(outsider, 'nonsense'), 400, 'Invalid conversationId format');
  const no = 'You do not have access to this conversation';
  t.expect(await read(outsider, chatId(hirer, worker)), 403, no);
  t.expect(await read(outsider, chatId(outsider, hirer)), 403, no);
});

test('list of chats', async () => {
  const me = await t.person('hirer');
  const first = await t.person('worker', { name: 'First' });
  const second = await t.person('worker', { name: 'Second' });
  await t.contact(me, first);
  await t.contact(me, second);
  await write(first, me, 'Hello');
  await write(first, me, 'Hello again');
  await write(me, second, 'Are you there?');
  const list = () => t.call('GET', '/api/messages/conversations', { as: me });
  const res = await list();
  t.expect(res, 200);
  assert.deepEqual(res.body.data.map((c) => [c.name, c.lastMessage, c.unreadCount]), [
    ['Second', 'Are you there?', 0],
    ['First', 'Hello again', 2]
  ]);
  assert.equal(res.body.data[1].conversationId, chatId(me, first));
  t.recorded('chats', res);
  t.recorded('unread number', await t.call('GET', '/api/messages/unread/count', { as: me }));
  await write(first, me, 'Third');
  assert.equal((await list()).body.data[0].name, 'First');
});

test('delete a message', async () => {
  const sent = (await write(hirer, worker, 'Wrong chat')).body.data;
  const remove = (id, as) => t.call('DELETE', `/api/messages/${id}`, { as });
  t.expect(await remove(sent._id, await t.person('worker')), 403, 'Not authorized');
  const res = await remove(sent._id, hirer);
  t.expect(res, 200, 'Message deleted');
  t.recorded('deleted', res);
  t.expect(await remove(sent._id, hirer), 404, 'Message not found');
  const received = (await write(hirer, worker, 'Not wanted')).body.data;
  t.expect(await remove(received._id, worker), 200);
});
