const News = require('../models/Notification');
const { readPage } = require('../utils/paging');
const { refuse, sendError } = require('../utils/answers');
const { sendChanged } = require('../utils/notify');

/** The person's other devices clear it too. */
const tellRead = (userId, count) => {
  if (count) sendChanged([userId], { kind: 'news.read' });
};

/* ─── GET /api/notifications?limit=&before= ───────────────── */
// A new line can move to the top, so the next page starts after the last line seen: before=<next>.

const getNotifications = async (req, res) => {
  try {
    const { limit } = readPage(req.query, { limit: 20, max: 50 });
    const { before } = req.query;
    if (before && !News.isCursor(before)) return refuse(res, 400, 'BEFORE_NOT_VALID');

    const [page, unreadCount] = await Promise.all([
      News.listNews(req.user._id, { limit, before }),
      News.countUnreadNews(req.user._id)
    ]);
    return res.json({ success: true, data: { ...page, unreadCount } });
  } catch (error) {
    return sendError(res, 'getNotifications', error);
  }
};

/* ─── GET /api/notifications/unread/count ─────────────────── */

const getUnreadNotifications = async (req, res) => {
  try {
    return res.json({ success: true, data: { unreadCount: await News.countUnreadNews(req.user._id) } });
  } catch (error) {
    return sendError(res, 'getUnreadNotifications', error);
  }
};

/* ─── PATCH /api/notifications/:id/read ───────────────────── */

const readNotification = async (req, res) => {
  try {
    const { id } = req.params;
    if (!(await News.hasNews(id, req.user._id))) return refuse(res, 404, 'NEWS_NOT_FOUND');
    tellRead(req.user._id, await News.markNewsRead(id, req.user._id));
    return res.json({ success: true, message: 'Marked as read', data: { _id: id } });
  } catch (error) {
    return sendError(res, 'readNotification', error);
  }
};

/* ─── PATCH /api/notifications/read-all ───────────────────── */

const readAllNotifications = async (req, res) => {
  try {
    const count = await News.markAllNewsRead(req.user._id);
    tellRead(req.user._id, count);
    return res.json({ success: true, message: 'All marked as read', data: { count } });
  } catch (error) {
    return sendError(res, 'readAllNotifications', error);
  }
};

module.exports = { getNotifications, getUnreadNotifications, readNotification, readAllNotifications };
