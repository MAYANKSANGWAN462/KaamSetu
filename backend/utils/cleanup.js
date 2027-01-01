/** Once a day: news that nobody needs any more. */
const { db } = require('../db');
const { removeNewsOlderThan } = require('../models/Notification');
const { describeForLog } = require('./dbErrors');

const KEEP_DAYS = 90;
const FIRST_AFTER = 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
const LOCK = 505001; // any number, as long as nothing else uses it

/** How many lines were removed. Null when another server is doing it right now. */
const cleanNews = () =>
  db.transaction(async (tx) => {
    const { rows } = await tx.raw('SELECT pg_try_advisory_xact_lock(?) AS mine', [LOCK]);
    return rows[0].mine ? removeNewsOlderThan(KEEP_DAYS, tx) : null;
  });

function startCleaning() {
  const clean = async () => {
    try {
      const removed = await cleanNews();
      if (removed) console.log(`🧹 Removed ${removed} old news`);
    } catch (error) {
      console.error('[cleanup]', describeForLog(error));
    }
  };
  // Soon after the start as well, because a small server sleeps and may never run for a whole day.
  setTimeout(clean, FIRST_AFTER).unref();
  setInterval(clean, DAY).unref();
}

module.exports = { cleanNews, startCleaning, LOCK };
