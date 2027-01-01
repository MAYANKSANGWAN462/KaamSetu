/**
 * The one way to tell people that something changed.
 *
 *   const job = await saveAndTell(async (tx, tell) => {
 *     ...save the change with tx...
 *     await tell.news([workerId], { type: 'jobStarted', actorId: hirerId, values: { job: title }, link });
 *     tell.changed([hirerId, workerId], { kind: 'job.started', jobId });
 *     return job;
 *   });
 *
 * News is saved together with the change: both or neither. Open screens hear about it only
 * after that, and get IDs, never content. They ask the API again, so its checks still apply.
 */
const { db } = require('../db');
const { NEWS_TYPES, CHANGES } = require('../constants/notifications');
const { saveNews } = require('../models/Notification');
const { connectedPeople } = require('../models/Application');
const { describeForLog } = require('./dbErrors');
const { sendLive } = require('./live');

const known = (list, name) => {
  if (!list.includes(name)) throw new Error(`Unknown news or change "${name}". Add it to constants/notifications.js.`);
};

/** For a change that is saved already and brings no news. */
function sendChanged(userIds, change) {
  known(CHANGES, change.kind);
  sendLive(userIds, 'changed', change);
}

async function saveAndTell(work) {
  const changes = [];
  const withNews = new Set();
  const tell = {
    /** actorId: the other person, whose name the sentence may say. */
    news: async (userIds, news) => {
      known(NEWS_TYPES, news.type);
      userIds.forEach((id) => withNews.add(id));
      await saveNews(userIds, news, tell.tx);
    },
    changed: (userIds, change) => {
      known(CHANGES, change.kind);
      changes.push([userIds, change]);
    }
  };
  const result = await db.transaction((tx) => {
    tell.tx = tx;
    return work(tx, tell);
  });
  changes.forEach(([userIds, change]) => sendChanged(userIds, change));
  sendChanged([...withNews], { kind: 'news.new' });
  return result;
}

/** A person's details, pay or "free for work" changed: for their own devices and everyone they work with. */
async function tellProfileChanged(userId) {
  try {
    sendChanged([userId, ...(await connectedPeople(userId))], { kind: 'profile.changed', personId: userId });
  } catch (error) {
    console.warn('[live] profile.changed was not sent:', describeForLog(error));
  }
}

module.exports = { saveAndTell, sendChanged, tellProfileChanged };
