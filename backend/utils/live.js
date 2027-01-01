const { getIo } = require('../config/socket');

/**
 * Sends a live update to the open screens of these people. Call it after the change is saved.
 * When it fails the request goes on: the change itself is safe, only the live update is missed.
 */
function sendLive(userIds, event, data) {
  const rooms = [...new Set(userIds)].filter(Boolean);
  if (!rooms.length) return; // without a room Socket.IO would send it to everyone
  try {
    getIo().to(rooms).emit(event, data);
  } catch (error) {
    console.warn(`[live] ${event} was not sent:`, error.message);
  }
}

module.exports = { sendLive };
