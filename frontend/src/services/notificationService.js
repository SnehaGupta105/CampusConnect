import { api } from './api'

export const CATEGORIES = [['', 'All'], ['service', 'My requests'], ['campus', 'Campus'], ['safety', 'Emergencies'], ['account', 'Account']]
export const PRIORITY_TONE = { low: 'neutral', normal: 'neutral', high: 'warning', urgent: 'danger' }

export const notificationService = {
  list: (params) => api.get('/notifications/', { params }),
  unreadCount: () => api.get('/notifications/unread-count/'),
  markRead: (id) => api.post(`/notifications/${id}/read/`, {}),
  readAll: () => api.post('/notifications/read-all/', {}),
  dismiss: (id) => api.delete(`/notifications/${id}/`),
  getPreferences: () => api.get('/notifications/preferences/'),
  updatePreferences: (data) => api.put('/notifications/preferences/', data),
}
