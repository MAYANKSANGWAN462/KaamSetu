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

  // Send a message
  async sendMessage(receiverId, message) {
    const response = await api.post('/messages', { receiverId, content: message });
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