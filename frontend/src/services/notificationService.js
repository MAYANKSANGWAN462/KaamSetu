// Purpose: News for the signed-in person. Saved on the server, so it is the same on every device.
import api from './api'

const notificationService = {
  /** before: the `next` of the page before */
  async getNews(before) {
    const response = await api.get('/notifications', { params: { before } })
    return response.data.data
  },
  async markRead(id) {
    await api.patch(`/notifications/${id}/read`)
  },
  async markAllRead() {
    await api.patch('/notifications/read-all')
  },
}

export default notificationService
