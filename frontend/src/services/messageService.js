// frontend/src/services/messageService.js
// Message service with industry-standard patterns

import api from './api';

class MessageService {
  // Get all conversations
  async getConversations() {
    const response = await api.get('/messages/conversations');
    return response.data;
  }

  // Get messages between users
  async getMessages(userId, page = 1, limit = 50) {
    const response = await api.get(`/messages/${userId}?page=${page}&limit=${limit}`);
    return response.data;
  }

  // Send a message. clientId is our own ID for it: sent again, it is not written twice.
  async sendMessage(receiverId, message, clientId) {
    const response = await api.post('/messages', { receiverId, content: message, clientId });
    return response.data;
  }

  // The person has seen the chat up to this message
  async markSeen(conversationId, lastMessageId) {
    const response = await api.patch(`/messages/${conversationId}/read`, { lastMessageId });
    return response.data;
  }

  // Get unread message count
  async getUnreadCount() {
    const response = await api.get('/messages/unread/count');
    return response.data;
  }

  // Delete a message
  async deleteMessage(messageId) {
    const response = await api.delete(`/messages/${messageId}`);
    return response.data;
  }
}

// IMPORTANT: Default export
export default new MessageService();