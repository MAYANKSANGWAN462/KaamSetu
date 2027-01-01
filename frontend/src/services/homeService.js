// Purpose: What the home screen shows first. `as` is "worker" or "hirer".
import api from './api'

const homeService = {
  async getHome(as) {
    const response = await api.get('/home', { params: { as } })
    return response.data.data
  },
}

export default homeService
