const Home = require('../models/Home');
const { findProfile } = require('../models/WorkerProfile');
const { countUnread } = require('../models/Message');
const { readSide } = require('../utils/side');
const { sendError } = require('../utils/answers');

/** Most important first. Money and waiting people come before messages. */
const WORKER = [Home.moneyToConfirm, Home.acceptedWork, Home.unreadMessage];
const HIRER = [Home.waitingWorker, Home.workerToPay, Home.unreadMessage, Home.workToStart];

async function firstOf(questions, me) {
  for (const ask of questions) {
    const found = await ask(me);
    if (found) return found;
  }
  return null;
}

/* ─── GET /api/home?as=worker|hirer ───────────────────────── */
// attention: the one thing to show first, or null.
// isFree: the "I am free for work" switch. Null when the person has no worker details yet.

const getHome = async (req, res) => {
  try {
    const side = readSide(req.query.as);
    const me = req.user._id;
    const [found, unreadCount, profile] = await Promise.all([
      firstOf(side === 'worker' ? WORKER : HIRER, me),
      countUnread(me),
      side === 'worker' ? findProfile(me) : null
    ]);
    const needsDetails = side === 'worker' && !profile;

    return res.json({
      success: true,
      data: {
        attention: found || (needsDetails ? { type: 'noDetails' } : null),
        unreadCount,
        ...(side === 'worker' ? { isFree: profile ? profile.isAvailable : null } : {})
      }
    });
  } catch (error) {
    return sendError(res, 'getHome', error);
  }
};

module.exports = { getHome };
