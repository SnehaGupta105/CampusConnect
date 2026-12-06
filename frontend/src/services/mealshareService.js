import { api } from './api'

export const FOOD_SOURCES = [
  ['hostel_mess', 'Extra Hostel/Mess Food'], ['event_surplus', 'Event Surplus'],
  ['packed_meal', 'Packed Meal'], ['other', 'Other'],
]
export const FOOD_TYPES = [['veg', 'Vegetarian'], ['non_veg', 'Non-Vegetarian']]
export const FOOD_STATUS_LABELS = { available: 'Available', reserved: 'Reserved', collected: 'Collected', expired: 'Expired' }
export const REQUEST_STATUS_LABELS = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected', completed: 'Collected' }
export const FOOD_STATUS_TONE = {
  available: 'success', reserved: 'warning', collected: 'neutral', expired: 'danger',
  pending: 'warning', approved: 'brand', rejected: 'danger', completed: 'success',
}

export const mealshareService = {
  list: (params) => api.get('/mealshare/', { params }),
  retrieve: (id) => api.get(`/mealshare/${id}/`),
  create: (data) => api.post('/mealshare/', data),
  stats: () => api.get('/mealshare/stats/'),
  listRequests: (params) => api.get('/mealshare/requests/', { params }),
  createRequest: (food_share, message) => api.post('/mealshare/requests/', { food_share, message }),
  approveRequest: (id) => api.post(`/mealshare/requests/${id}/approve/`, {}),
  rejectRequest: (id) => api.post(`/mealshare/requests/${id}/reject/`, {}),
  completeRequest: (id) => api.post(`/mealshare/requests/${id}/complete/`, {}),
}
