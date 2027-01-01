const express = require('express');
const router = express.Router();
const {
  getNotifications,
  getUnreadNotifications,
  readNotification,
  readAllNotifications
} = require('../controllers/notificationController');
const { protect } = require('../middleware/authMiddleware');

// Everyone reads only their own news. The queries always ask for it.
router.use(protect);

router.get('/', getNotifications);
router.get('/unread/count', getUnreadNotifications);
router.patch('/read-all', readAllNotifications);
router.patch('/:id/read', readNotification);

module.exports = router;
