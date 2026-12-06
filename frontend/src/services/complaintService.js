import { api } from './api'

export const COMPLAINT_CATEGORIES = [
  ['electricity', 'Electricity'], ['water', 'Water'], ['wifi', 'Wi-Fi'],
  ['classroom', 'Classroom'], ['washroom', 'Washroom'], ['furniture', 'Furniture'],
  ['hostel_maintenance', 'Hostel Maintenance'], ['cleanliness', 'Cleanliness'],
  ['security', 'Security'], ['other', 'Other'],
]

export const COMPLAINT_PRIORITIES = [
  ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['urgent', 'Urgent'],
]

export const COMPLAINT_STATUS_LABELS = {
  reported: 'Reported', assigned: 'Assigned', in_progress: 'In Progress',
  resolved: 'Resolved', user_verified: 'User Verified', closed: 'Closed',
}

export const COMPLAINT_STATUS_TONE = {
  reported: 'neutral', assigned: 'brand', in_progress: 'warning',
  resolved: 'success', user_verified: 'success', closed: 'neutral',
}

export const complaintService = {
  list: (params) => api.get('/complaints/', { params }),
  retrieve: (id) => api.get(`/complaints/${id}/`),
  create: (data) => {
    const hasFile = data.image instanceof File
    if (!hasFile) {
      const { image: _image, ...rest } = data
      return api.post('/complaints/', rest)
    }
    const form = new FormData()
    Object.entries(data).forEach(([k, v]) => {
      if (v !== null && v !== undefined && v !== '') form.append(k, v)
    })
    return api.post('/complaints/', form, { headers: { 'Content-Type': 'multipart/form-data' } })
  },
  assign: (id, assignedTo) => api.post(`/complaints/${id}/assign/`, assignedTo ? { assigned_to: assignedTo } : {}),
  start: (id) => api.post(`/complaints/${id}/start/`, {}),
  resolve: (id, note) => api.post(`/complaints/${id}/resolve/`, { note }),
  verify: (id) => api.post(`/complaints/${id}/verify/`, {}),
  reopen: (id, note) => api.post(`/complaints/${id}/reopen/`, { note }),
  close: (id, note) => api.post(`/complaints/${id}/close/`, { note }),
}
