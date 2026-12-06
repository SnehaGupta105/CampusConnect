import { api } from './api'

export const DONATION_CATEGORIES = [
  ['food', 'Food'], ['clothes', 'Clothes'], ['books', 'Books'], ['stationery', 'Stationery'],
  ['electronics', 'Electronics'], ['furniture', 'Furniture'], ['other', 'Other'],
]
export const DONATION_CONDITIONS = [['new', 'New'], ['like_new', 'Like New'], ['good', 'Good'], ['fair', 'Fair'], ['poor', 'Poor']]
export const DONATION_STATUS_LABELS = { available: 'Available', reserved: 'Reserved', collected: 'Collected', removed: 'Removed' }
export const REQUEST_STATUS_LABELS = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected', completed: 'Collected' }
export const DONATION_STATUS_TONE = {
  available: 'success', reserved: 'warning', collected: 'neutral', removed: 'neutral',
  pending: 'warning', approved: 'brand', rejected: 'danger', completed: 'success',
}

function toPayload(data) {
  if (!(data.image instanceof File)) {
    const { image: _image, ...rest } = data
    return rest
  }
  const form = new FormData()
  Object.entries(data).forEach(([k, v]) => { if (v !== null && v !== undefined && v !== '') form.append(k, v) })
  return form
}

export const donationService = {
  list: (params) => api.get('/donations/', { params }),
  retrieve: (id) => api.get(`/donations/${id}/`),
  create: (data) => {
    const payload = toPayload(data)
    return api.post('/donations/', payload, payload instanceof FormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined)
  },
  stats: () => api.get('/donations/stats/'),
  listRequests: (params) => api.get('/donations/requests/', { params }),
  createRequest: (donation, message) => api.post('/donations/requests/', { donation, message }),
  approveRequest: (id) => api.post(`/donations/requests/${id}/approve/`, {}),
  rejectRequest: (id) => api.post(`/donations/requests/${id}/reject/`, {}),
  completeRequest: (id) => api.post(`/donations/requests/${id}/complete/`, {}),
}
