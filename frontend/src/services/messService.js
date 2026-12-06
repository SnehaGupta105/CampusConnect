import { api } from './api'

export const MEALS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['snacks', 'Snacks'], ['dinner', 'Dinner']]
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
export const COMPLAINT_CATEGORIES = [['quality', 'Food quality'], ['hygiene', 'Hygiene'], ['quantity', 'Quantity'], ['other', 'Other']]
export const COMPLAINT_STATUS_LABELS = { open: 'Open', acknowledged: 'Acknowledged', resolved: 'Resolved' }
export const COMPLAINT_STATUS_TONE = { open: 'warning', acknowledged: 'brand', resolved: 'success' }

export const messService = {
  menu: () => api.get('/mess/menu/'),
  getEditor: (hostel) => api.get('/mess/menu/editor/', { params: { hostel: hostel || 'all' } }),
  saveEditor: (data) => api.put('/mess/menu/editor/', data),
  listFeedback: (params) => api.get('/mess/feedback/', { params }),
  createFeedback: (data) => api.post('/mess/feedback/', data),
  respond: (id, status, response) => api.post(`/mess/feedback/${id}/respond/`, { status, response }),
  feedbackSummary: () => api.get('/mess/feedback/summary/'),
  waste: () => api.get('/mess/waste/'),
  logWaste: (data) => api.post('/mess/waste/', data),
}
