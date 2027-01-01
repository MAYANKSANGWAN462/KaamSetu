// frontend/src/services/applicationService.js
import api from "./api";

class ApplicationService {
  async getJobApplications(jobId) {
    const response = await api.get(`/applications/job/${jobId}`);
    return response.data;
  }

  async getMyApplications() {
    const response = await api.get("/applications/mine");
    return response.data;
  }

  async applyForJob(jobId, data = {}) {
    const response = await api.post("/applications", { jobId, ...data });
    return response.data;
  }

  async updateApplication(applicationId, status) {
    const response = await api.put(`/applications/${applicationId}/status`, {
      status,
    });
    return response.data;
  }

  // Fails when the answer does not come. "No application" would be wrong then.
  async checkInteraction(params) {
    const response = await api.get("/applications/check", { params });
    return response.data;
  }

  async contactWorker(data) {
    const response = await api.post("/applications/contact", data);
    return response.data;
  }

  async withdrawApplication(applicationId) {
    const response = await api.patch(`/applications/${applicationId}/withdraw`);
    return response.data;
  }
}

export default new ApplicationService();
