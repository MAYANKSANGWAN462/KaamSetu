// Purpose: Wraps worker profile API operations with normalized payload handling.
// frontend/src/services/workerService.js
// Worker service with industry-standard patterns

import api from "./api";

class WorkerService {
  // Get all workers with filters
  async getWorkers(filters = {}) {
    try {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        // A list becomes ?city=Delhi&city=..., see citySpellings
        for (const one of Array.isArray(value) ? value : [value]) {
          if (one !== undefined && one !== null && one !== "") params.append(key, one);
        }
      });

      const queryString = params.toString();
      const endpoint = `/workers${queryString ? `?${queryString}` : ""}`;
      const response = await api.get(endpoint);

      // Return the full response structure
      return {
        success: true,
        data: response.data,
        workers: response.data?.data?.workers || response.data?.workers || response.data?.data || [],
      };
    } catch (error) {
      console.error("Error fetching workers:", error);
      throw error;
    }
  }

  // Get worker by ID
  async getWorkerById(id) {
    const response = await api.get(`/workers/${id}`);
    return response.data;
  }

  // My own work details. Null when there are none yet.
  async getMyProfile() {
    try {
      const response = await api.get('/workers/profile/me');
      return response.data.data;
    } catch (error) {
      if (error.response?.status === 404) return null;
      throw error;
    }
  }

  // Create or update worker profile
  async createWorkerProfile(profileData) {
    const response = await api.post("/workers/profile", profileData);
    return response.data;
  }

  // Update worker profile
  async updateWorkerProfile(id, profileData) {
    const response = await api.put('/workers/profile', profileData);
    return response.data;
  }

  // Upload portfolio image
  async uploadPortfolio(file) {
    const formData = new FormData();
    formData.append('images', file);
    const response = await api.post("/workers/portfolio", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  }

  // Update availability — backend expects { isAvailable: boolean }
  async updateAvailability(isAvailable) {
    const response = await api.put("/workers/availability", { isAvailable });
    return response.data;
  }
}

export default new WorkerService();
