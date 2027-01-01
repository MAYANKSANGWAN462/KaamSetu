const Message = require('../models/Message');
const { findUserById } = require('../models/User');
const { makeConversationId } = require('../utils/conversationId');
const { hasInteraction } = require('../utils/interaction');
const { readPage } = require('../utils/paging');
const { refuse, sendError } = require('../utils/answers');
const { sendLive } = require('../utils/live');

/* ─── POST /api/messages ─────────────────────────────────── */

const sendMessage = async (req, res) => {
  try {
    const { receiverId, content } = req.body;
    const text = String(content || '').trim();

    if (!receiverId || !text) {
      return refuse(res, 400, 'MESSAGE_FIELDS_MISSING');
    }

    if (text.length > 5000) {
      return refuse(res, 400, 'MESSAGE_TOO_LONG');
    }

    // Role rule: a user can never message themselves.
    if (receiverId === req.user._id) {
      return refuse(res, 400, 'OWN_MESSAGE');
    }

    const receiver = await findUserById(receiverId);
    if (!receiver) {
      return refuse(res, 404, 'RECEIVER_NOT_FOUND');
    }

    // Core guard — any Application record required
    if (!(await hasInteraction(req.user._id, receiver._id))) {
      return refuse(res, 403, 'NOT_CONNECTED');
    }

    const message = await Message.createMessage(req.user._id, receiver._id, text);
    const { conversationId, createdAt } = message;

    sendLive(conversationId, 'receiveMessage', {
      conversationId,
      messageId: message._id,
      senderId: req.user._id,
      receiverId: receiver._id,
      content: message.content,
      createdAt,
      isRead: false
    });
    // Notify the receiver's personal room so the bell/unread badge updates
    // even when they are not currently viewing this conversation.
    sendLive(receiver._id, 'newMessage', {
      conversationId,
      senderId: req.user._id,
      senderName: req.user.name,
      preview: message.content.slice(0, 120),
      createdAt
    });

    return res.status(201).json({ success: true, data: message });
  } catch (error) {
    return sendError(res, 'sendMessage', error);
  }
};

/* ─── GET /api/messages/:conversationId ──────────────────── */

const getConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;

    // Derive the other userId from conversationId
    const parts = conversationId.split('_');
    if (parts.length !== 2) {
      return refuse(res, 400, 'CHAT_ID_NOT_VALID');
    }

    // The requester MUST be one of the two participants encoded in the id —
    // otherwise a user could read a conversation between two other people by
    // guessing/constructing their conversationId. Mirrors the socket-layer guard.
    const myId = req.user._id;
    const otherId = parts[0] === myId ? parts[1] : parts[0];
    if (!parts.includes(myId) || !(await hasInteraction(myId, otherId))) {
      return refuse(res, 403, 'CHAT_NOT_YOURS');
    }

    const paging = readPage(req.query, { limit: 50 });
    const newestFirst = await Message.listMessages(conversationId, paging);
    await Message.markChatRead(conversationId, myId);

    return res.json({
      success: true,
      data: {
        messages: newestFirst.reverse(),
        page: paging.page,
        hasMore: newestFirst.length === paging.limit
      }
    });
  } catch (error) {
    return sendError(res, 'getConversation', error);
  }
};

/* ─── GET /api/messages/conversations ────────────────────── */

const getConversations = async (req, res) => {
  try {
    return res.json({ success: true, data: await Message.listChats(req.user._id) });
  } catch (error) {
    return sendError(res, 'getConversations', error);
  }
};

/* ─── GET /api/messages/unread/count ─────────────────────── */

const getUnreadCount = async (req, res) => {
  try {
    return res.json({ success: true, data: { unreadCount: await Message.countUnread(req.user._id) } });
  } catch (error) {
    return sendError(res, 'getUnreadCount', error);
  }
};

/* ─── DELETE /api/messages/:messageId ────────────────────── */

const deleteMessage = async (req, res) => {
  try {
    const message = await Message.findMessageById(req.params.messageId);
    if (!message) {
      return refuse(res, 404, 'MESSAGE_NOT_FOUND');
    }

    if (![message.senderId, message.receiverId].includes(req.user._id)) {
      return refuse(res, 403, 'NOT_ALLOWED');
    }

    await Message.deleteMessage(message._id);
    return res.json({ success: true, message: 'Message deleted' });
  } catch (error) {
    return sendError(res, 'deleteMessage', error);
  }
};

module.exports = {
  sendMessage,
  getConversation,
  getConversations,
  getUnreadCount,
  deleteMessage
};
