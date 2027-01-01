/** Chat messages between two connected people. */
const { db } = require('../db');
const { rename, joined, part } = require('../db/rows');
const { isId } = require('../utils/ids');
const { toUser } = require('./User');

const ALL = ['id', 'conversation_id', 'sender_id', 'receiver_id', 'content', 'is_read', 'client_id', 'created_at', 'updated_at'];

const NAMES = {
  id: '_id',
  conversation_id: 'conversationId',
  sender_id: 'senderId',
  receiver_id: 'receiverId',
  content: 'content',
  is_read: 'isRead',
  created_at: 'createdAt',
  updated_at: 'updatedAt'
};

/** Table row to API answer. Joined sender and receiver take the place of their IDs. */
function toMessage(row) {
  if (!row) return null;
  const message = rename(row, NAMES);
  if (row.client_id) message.clientId = row.client_id; // lets the website recognise what it just sent
  const [sender, receiver] = [part(row, 'sender'), part(row, 'receiver')];
  if (sender) message.senderId = toUser(sender);
  if (receiver) message.receiverId = toUser(receiver);
  return message;
}

const withPeople = (conn = db) =>
  conn('messages')
    .join('users as sender', 'sender.id', 'messages.sender_id')
    .join('users as receiver', 'receiver.id', 'messages.receiver_id')
    .select(
      ...ALL.map((c) => `messages.${c}`),
      ...joined('sender', ['id', 'name', 'profile_photo']),
      ...joined('receiver', ['id', 'name', 'profile_photo'])
    );

/**
 * clientId is the sender's own ID. Sent a second time, because the first answer got lost, the
 * message is there already: isNew is false then.
 */
async function createMessage({ senderId, receiverId, content, clientId = null }, tx) {
  const query = tx('messages').insert({ sender_id: senderId, receiver_id: receiverId, content, client_id: clientId });
  if (clientId) query.onConflict(tx.raw('(sender_id, client_id) WHERE client_id IS NOT NULL')).ignore();
  const [created] = await query.returning('id');
  const where = created ? { 'messages.id': created.id } : { 'messages.sender_id': senderId, 'messages.client_id': clientId };
  return { message: toMessage(await withPeople(tx).where(where).first()), isNew: Boolean(created) };
}

const findMessageById = async (id) => (isId(id) ? toMessage(await db('messages').where({ id }).first(ALL)) : null);

const deleteMessage = (id, tx) => tx('messages').where({ id }).delete();

/** One page of a chat, newest first. */
async function listMessages(conversationId, { limit, offset }) {
  const rows = await withPeople()
    .where('messages.conversation_id', conversationId)
    .orderBy([{ column: 'messages.created_at', order: 'desc' }, { column: 'messages.id', order: 'desc' }])
    .limit(limit)
    .offset(offset);
  return rows.map(toMessage);
}

/** Up to the last message the reader has on the screen. Returns how many were unread until now. */
const markChatRead = (conversationId, readerId, lastMessageId, tx) =>
  tx('messages')
    .where({ conversation_id: conversationId, receiver_id: readerId, is_read: false })
    .whereRaw(
      '(created_at, id) <= (SELECT last.created_at, last.id FROM messages AS last WHERE last.id = ? AND last.conversation_id = ?)',
      [lastMessageId, conversationId]
    )
    .update({ is_read: true });

const countUnread = async (userId) =>
  (await db('messages').where({ receiver_id: userId, is_read: false }).count())[0].count;

/** Each chat of a person once: the other person, the newest message and how many are unread. */
async function listChats(userId) {
  const { rows } = await db.raw(
    `WITH newest AS (
       SELECT DISTINCT ON (conversation_id)
              id, conversation_id, content, created_at,
              CASE WHEN sender_id = :me THEN receiver_id ELSE sender_id END AS other_id
       FROM messages
       WHERE sender_id = :me OR receiver_id = :me
       ORDER BY conversation_id, created_at DESC, id DESC
     ), unread AS (
       SELECT sender_id, count(*) AS number
       FROM messages
       WHERE receiver_id = :me AND NOT is_read
       GROUP BY sender_id
     )
     SELECT newest.conversation_id, newest.other_id, newest.content, newest.created_at,
            other.name, other.profile_photo, coalesce(unread.number, 0) AS unread
     FROM newest
     JOIN users AS other ON other.id = newest.other_id
     LEFT JOIN unread ON unread.sender_id = newest.other_id
     WHERE EXISTS (
       SELECT 1 FROM applications AS a
       WHERE (a.worker_id = :me AND a.hirer_id = newest.other_id)
          OR (a.hirer_id = :me AND a.worker_id = newest.other_id)
     )
     ORDER BY newest.created_at DESC, newest.id DESC`,
    { me: userId }
  );
  return rows.map((row) => ({
    conversationId: row.conversation_id,
    otherUserId: row.other_id,
    name: row.name,
    profilePhoto: row.profile_photo,
    lastMessage: row.content,
    lastMessageTime: row.created_at,
    unreadCount: row.unread
  }));
}

/** For the admin: who wrote, how much and when. Never the text. */
async function listChatsWithoutText(limit) {
  const rows = await db('messages')
    .select('conversation_id', db.raw('array_agg(DISTINCT sender_id::text) AS participants'), db.raw('max(created_at) AS last_time'))
    .count('* as number')
    .groupBy('conversation_id')
    .orderBy('last_time', 'desc')
    .limit(limit);
  return rows.map((row) => ({
    conversationId: row.conversation_id,
    participants: row.participants,
    messageCount: row.number,
    lastMessageTime: row.last_time
  }));
}

module.exports = {
  createMessage,
  findMessageById,
  deleteMessage,
  listMessages,
  markChatRead,
  countUnread,
  listChats,
  listChatsWithoutText
};
