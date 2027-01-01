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
        // A list becomes ?city=Delhi&city=..., see citySpellings
        for (const one of Array.isArray(value) ? value : [value]) {
          if (one !== undefined && one !== null && one !== "") params.append(key, one);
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
    const response = await api.get(`/jobs/${id}`);
    return response.data;
  }

  // Create new job
  async createJob(jobData) {
    const response = await api.post("/jobs", jobData);
    return response.data;
  }

  // Update job
  async updateJob(id, jobData) {
    const response = await api.put(`/jobs/${id}`, jobData);
    return response.data;
  }

  // Move a job on: in_progress, completed, cancelled, or open again
  async setStatus(id, status) {
    const response = await api.patch(`/jobs/${id}/status`, { status });
    return response.data;
  }

  // Delete job
  async deleteJob(id) {
    const response = await api.delete(`/jobs/${id}`);
    return response.data;
  }

  // Get hirer's jobs
  async getMyJobs() {
    const response = await api.get("/jobs/my-jobs");
    return response.data;
  }

  // Apply for job
  async applyForJob(jobId, applicationData) {
    const response = await api.post("/applications", {
      jobId,
      ...applicationData,
    });
    return response.data;
  }

  // Get applications submitted by current user
  async getMyApplications() {
    const response = await api.get("/applications/mine");
    return response.data;
  }

  // Accept application
  async acceptApplication(jobId, applicationId) {
    const response = await api.put(`/applications/${applicationId}/status`, {
      status: "accepted",
    });
    return response.data;
  }

  async rejectApplication(jobId, applicationId) {
    const response = await api.put(`/applications/${applicationId}/status`, {
      status: "rejected",
    });
    return response.data;
  }
}

export default new JobService();
