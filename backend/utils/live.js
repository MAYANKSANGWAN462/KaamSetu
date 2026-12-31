const { getIo } = require('../config/socket');

/**
 * Sends a live update to a person or a chat. Call it after the change is saved. When it fails
 * the request goes on: the change itself is safe, only the live update is missed.
 */
function sendLive(room, event, data) {
  try {
    getIo().to(room).emit(event, data);
  } catch (error) {
    console.warn(`[live] ${event} was not sent:`, error.message);
  }
}

module.exports = { sendLive };
