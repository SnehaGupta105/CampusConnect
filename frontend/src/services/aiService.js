import { api } from './api'

export const aiService = {
  classifyComplaint: (text) => api.post('/ai/complaints/classify/', { text }),
  search: (q) => api.get('/ai/search/', { params: { q } }),
  insights: (days = 30) => api.get('/ai/insights/', { params: { days } }),
}
