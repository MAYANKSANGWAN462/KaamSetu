// frontend/src/services/userService.js
// User service with industry-standard patterns

import api from './api';

class UserService {
  // Get all users (admin only)
  async getAllUsers(filters = {}) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value);
      }
    });
    
    const queryString = params.toString();
    const response = await api.get(`/users${queryString ? `?${queryString}` : ''}`);
    return response.data;
  }

  // Get user by ID
  async getUserById(id) {
    const response = await api.get(`/users/${id}`);
    return response.data;
  }

  // Update user (admin only)
  async updateUser(id, userData) {
    const response = await api.put(`/users/${id}`, userData);
    return response.data;
  }

  // Delete user (admin only)
  async deleteUser(id) {
    const response = await api.delete(`/users/${id}`);
    return response.data;
  }
}

export default new UserService();