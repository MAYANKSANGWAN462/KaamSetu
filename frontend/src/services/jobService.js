// Purpose: Provides job-related API methods with normalized response handling.
// frontend/src/services/jobService.js
// Job service with industry-standard patterns

import api from "./api";

class JobService {
  normalizeJobsPayload(responseData) {
    const root = responseData?.data || responseData || {};

    if (Array.isArray(root)) {
      return root;
    }

    if (Array.isArray(root.jobs)) {
      return root.jobs;
    }

    if (Array.isArray(responseData?.jobs)) {
      return responseData.jobs;
    }

    return [];
  }

  // Get all jobs with filters
  async getJobs(filters = {}) {
    try {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
          params.append(key, value);
        }
      });

      const queryString = params.toString();
      const endpoint = `/jobs${queryString ? `?${queryString}` : ""}`;
      const response = await api.get(endpoint);
      const jobs = this.normalizeJobsPayload(response.data);

      return {
        success: true,
        data: response.data,
        jobs,
      };
    } catch (error) {
      console.error("Error fetching jobs:", error);
      throw error;
    }
  }

  async getAllJobs() {
    return this.getJobs();
  }

  // Get job by ID
  async getJobById(id) {
    try {
      const response = await api.get(`/jobs/${id}`);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Create new job
  async createJob(jobData) {
    try {
      const response = await api.post("/jobs", jobData);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Update job
  async updateJob(id, jobData) {
    try {
      const response = await api.put(`/jobs/${id}`, jobData);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Move a job on: in_progress, completed, cancelled, or open again
  async setStatus(id, status) {
    try {
      const response = await api.patch(`/jobs/${id}/status`, { status });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Delete job
  async deleteJob(id) {
    try {
      const response = await api.delete(`/jobs/${id}`);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Get hirer's jobs
  async getMyJobs() {
    try {
      const response = await api.get("/jobs/my-jobs");
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Apply for job
  async applyForJob(jobId, applicationData) {
    try {
      const response = await api.post("/applications", {
        jobId,
        ...applicationData,
      });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Get applications submitted by current user
  async getMyApplications() {
    try {
      const response = await api.get("/applications/mine");
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Accept application
  async acceptApplication(jobId, applicationId) {
    try {
      const response = await api.put(`/applications/${applicationId}/status`, {
        status: "accepted",
      });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async rejectApplication(jobId, applicationId) {
    try {
      const response = await api.put(`/applications/${applicationId}/status`, {
        status: "rejected",
      });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Error handler
  handleError(error) {
    if (error.response) {
      return error.response.data?.message || "An error occurred";
    }
    return error.message || "Network error";
  }
}

export default new JobService();
