/** News for one person. Saved only through utils/notify.js. */
const { db } = require('../db');
const { isId } = require('../utils/ids');

/** Table row to API answer. The name of the other person is always their current one. */
const toNotification = (row) => ({
  _id: row.id,
  type: row.type,
  values: { ...row.values, name: row.actor_name },
  link: row.link,
  isRead: row.read_at !== null,
  createdAt: row.created_at
});

/** One line for each person. With a groupKey it takes the place of their older line, as new and unread. */
async function saveNews(userIds, { type, actorId, values = {}, link, groupKey = null }, tx) {
  // Always in the same order, so two changes at once never wait for each other.
  const rows = [...new Set(userIds)].sort().map((userId) => ({
    user_id: userId, actor_id: actorId, type, values: JSON.stringify(values), link, group_key: groupKey
  }));
  if (!rows.length) return;
  const query = tx('notifications').insert(rows);
  if (groupKey) {
    query
      .onConflict(tx.raw('(user_id, group_key) WHERE group_key IS NOT NULL'))
      .merge({
        actor_id: tx.raw('excluded.actor_id'),
        type: tx.raw('excluded.type'),
        values: tx.raw('excluded."values"'),
        link: tx.raw('excluded.link'),
        read_at: null,
        created_at: tx.raw('excluded.created_at')
      });
  }
  await query;
}

/** The place of a line in the list, for `before`. */
const CURSOR = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z)_([0-9a-f-]{36})$/;
const isCursor = (value) => {
  const found = CURSOR.exec(value);
  return Boolean(found) && !Number.isNaN(Date.parse(found[1])) && isId(found[2]);
};

/** One page, newest first. `before` is the `next` of the page before. */
async function listNews(userId, { limit, before }) {
  const query = db('notifications as n')
    .join('users as actor', 'actor.id', 'n.actor_id')
    .where('n.user_id', userId)
    .select('n.id', 'n.type', 'n.values', 'n.link', 'n.read_at', 'n.created_at', 'actor.name as actor_name')
    .orderBy([{ column: 'n.created_at', order: 'desc' }, { column: 'n.id', order: 'desc' }])
    .limit(limit + 1); // one more tells whether there is another page
  if (before) {
    const [, time, id] = CURSOR.exec(before);
    query.whereRaw('(n.created_at, n.id) < (?::timestamptz, ?::uuid)', [time, id]);
  }
  const rows = await query;
  const page = rows.slice(0, limit);
  const last = page.at(-1);
  return {
    notifications: page.map(toNotification),
    next: rows.length > limit ? `${last.created_at.toISOString()}_${last.id}` : null
  };
}

const countUnreadNews = async (userId) =>
  (await db('notifications').where({ user_id: userId }).whereNull('read_at').count())[0].count;

const hasNews = async (id, userId) =>
  isId(id) && Boolean(await db('notifications').where({ id, user_id: userId }).first('id'));

/** Both return how many lines were unread until now. */
const markNewsRead = (id, userId) =>
  db('notifications').where({ id, user_id: userId }).whereNull('read_at').update({ read_at: db.fn.now() });
const markAllNewsRead = (userId) =>
  db('notifications').where({ user_id: userId }).whereNull('read_at').update({ read_at: db.fn.now() });

/** After a chat was read. A message that arrived in the same moment is still unread, and so is its line. */
const markChatNewsRead = (conversationId, userId, tx) =>
  tx('notifications')
    .where({ user_id: userId, group_key: conversationId })
    .whereNull('read_at')
    .whereExists(tx('messages').select('id').whereRaw(`id = ("values"->>'messageId')::uuid AND is_read`))
    .update({ read_at: tx.fn.now() });

/** A deleted message must not stay readable in the news. */
const removeMessageNews = (message, tx) =>
  tx('notifications')
    .where({ user_id: message.receiverId, group_key: message.conversationId })
    .whereRaw(`"values"->>'messageId' = ?`, [message._id])
    .delete();

/** Before a job is deleted: its news would lead to an empty page. */
const removeJobNews = (link, userIds, tx) => tx('notifications').whereIn('user_id', userIds).where({ link }).delete();

const removeNewsOlderThan = (days, tx) =>
  tx('notifications').whereRaw('created_at < now() - make_interval(days => ?)', [days]).delete();

module.exports = {
  saveNews,
  isCursor,
  listNews,
  countUnreadNews,
  hasNews,
  markNewsRead,
  markAllNewsRead,
  markChatNewsRead,
  removeMessageNews,
  removeJobNews,
  removeNewsOlderThan
};
