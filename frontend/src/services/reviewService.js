// frontend/src/services/reviewService.js
// Review service with industry-standard patterns

import api from './api';

class ReviewService {
  // Get reviews for a worker
  async getWorkerReviews(workerId, filters = {}) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value);
      }
    });
    
    const queryString = params.toString();
    const endpoint = `/reviews/worker/${workerId}${queryString ? `?${queryString}` : ''}`;
    const response = await api.get(endpoint);
    return response.data;
  }

  // Create a review
  async createReview(reviewData) {
    const response = await api.post('/reviews', reviewData);
    return response.data;
  }

  // Update review
  async updateReview(id, reviewData) {
    const response = await api.put(`/reviews/${id}`, reviewData);
    return response.data;
  }

  // Delete review
  async deleteReview(id) {
    const response = await api.delete(`/reviews/${id}`);
    return response.data;
  }
}

// IMPORTANT: Default export
export default new ReviewService();