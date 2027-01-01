const Message = require('../models/Message');
const { markChatNewsRead, removeMessageNews } = require('../models/Notification');
const { findUserById } = require('../models/User');
const { makeConversationId } = require('../utils/conversationId');
const { hasInteraction } = require('../utils/interaction');
const { readPage } = require('../utils/paging');
const { Refusal, refuse, sendError } = require('../utils/answers');
const { saveAndTell } = require('../utils/notify');
const { isId } = require('../utils/ids');

/** The first words of a message for the news. Counted in whole characters, so no emoji is cut in half. */
const beginningOf = (text) => [...text].slice(0, 120).join('');

/** The other person of a chat. Only the two people in its ID may use it, and only while they are connected. */
async function findOther(conversationId, myId) {
  const parts = conversationId.split('_');
  if (parts.length !== 2) throw new Refusal(400, 'CHAT_ID_NOT_VALID');
  const otherId = parts[0] === myId ? parts[1] : parts[0];
  if (!parts.includes(myId) || !(await hasInteraction(myId, otherId))) throw new Refusal(403, 'CHAT_NOT_YOURS');
  return otherId;
}

/* ─── POST /api/messages ─────────────────────────────────── */
// clientId: the sender's own ID. Sending it again after a lost answer does not write it twice.

const sendMessage = async (req, res) => {
  try {
    const { receiverId, content, clientId } = req.body;
    const text = String(content || '').trim();

    if (!receiverId || !text) {
      return refuse(res, 400, 'MESSAGE_FIELDS_MISSING');
    }

    if (text.length > 5000) {
      return refuse(res, 400, 'MESSAGE_TOO_LONG');
    }

    if (clientId !== undefined && !isId(clientId)) {
      return refuse(res, 400, 'CLIENT_ID_NOT_VALID');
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

    const message = await saveAndTell(async (tx, tell) => {
      const { message: saved, isNew } = await Message.createMessage(
        { senderId: req.user._id, receiverId: receiver._id, content: text, clientId },
        tx
      );
      if (!isNew) return saved;
      const { conversationId } = saved;
      // One line for each chat, with the newest message.
      await tell.news([receiver._id], {
        type: 'newMessage',
        actorId: req.user._id,
        values: { text: beginningOf(saved.content), messageId: saved._id },
        link: `/messages/${conversationId}`,
        groupKey: conversationId
      });
      tell.changed([receiver._id, req.user._id], { kind: 'message.new', conversationId });
      return saved;
    });

    return res.status(201).json({ success: true, data: message });
  } catch (error) {
    return sendError(res, 'sendMessage', error);
  }
};

/* ─── GET /api/messages/:conversationId ──────────────────── */
// Only reads. Screens also load in the background, so "seen" is a request of its own, below.

const getConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;
    await findOther(conversationId, req.user._id);

    const paging = readPage(req.query, { limit: 50 });
    const newestFirst = await Message.listMessages(conversationId, paging);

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

/* ─── PATCH /api/messages/:conversationId/read ───────────── */
// The person sees the chat, up to lastMessageId. Anything newer stays unread.

const readConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { lastMessageId } = req.body;
    if (!isId(lastMessageId)) return refuse(res, 400, 'LAST_MESSAGE_MISSING');

    const myId = req.user._id;
    const otherId = await findOther(conversationId, myId);
    const count = await saveAndTell(async (tx, tell) => {
      const read = await Message.markChatRead(conversationId, myId, lastMessageId, tx);
      if (read) tell.changed([myId, otherId], { kind: 'message.read', conversationId });
      if (await markChatNewsRead(conversationId, myId, tx)) tell.changed([myId], { kind: 'news.read' });
      return read;
    });

    return res.json({ success: true, message: 'Marked as read', data: { count } });
  } catch (error) {
    return sendError(res, 'readConversation', error);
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

    await saveAndTell(async (tx, tell) => {
      await Message.deleteMessage(message._id, tx);
      const { conversationId, senderId, receiverId } = message;
      if (await removeMessageNews(message, tx)) tell.changed([receiverId], { kind: 'news.read' });
      tell.changed([senderId, receiverId], { kind: 'message.deleted', conversationId });
    });
    return res.json({ success: true, message: 'Message deleted' });
  } catch (error) {
    return sendError(res, 'deleteMessage', error);
  }
};

module.exports = {
  sendMessage,
  getConversation,
  readConversation,
  getConversations,
  getUnreadCount,
  deleteMessage
};
