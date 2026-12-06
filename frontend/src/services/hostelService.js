import { api } from './api'

export const LEAVE_TYPES = [['outing', 'Day outing'], ['overnight', 'Overnight stay out'], ['home_leave', 'Home leave']]
export const ROOM_REQUEST_TYPES = [['room_change', 'Room change'], ['key', 'Key issue / replacement'], ['furniture', 'Furniture'], ['other', 'Other']]
export const REQUEST_STATUS_LABELS = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected', cancelled: 'Cancelled', completed: 'Completed' }
export const REQUEST_STATUS_TONE = { pending: 'warning', approved: 'success', rejected: 'danger', cancelled: 'neutral', completed: 'success' }
export const INFO_KINDS = [['rule', 'Rules'], ['timing', 'Timings'], ['contact', 'Important contacts']]

export const hostelService = {
  overview: () => api.get('/hostel/overview/'),
  listInfo: () => api.get('/hostel/info/'),
  createInfo: (data) => api.post('/hostel/info/', data),
  deleteInfo: (id) => api.delete(`/hostel/info/${id}/`),
  listLeave: (params) => api.get('/hostel/leave/', { params }),
  createLeave: (data) => api.post('/hostel/leave/', data),
  decideLeave: (id, approve, note) => api.post(`/hostel/leave/${id}/decide/`, { approve, note }),
  cancelLeave: (id) => api.post(`/hostel/leave/${id}/cancel/`, {}),
  listRoomRequests: (params) => api.get('/hostel/room-requests/', { params }),
  createRoomRequest: (data) => api.post('/hostel/room-requests/', data),
  decideRoomRequest: (id, status, response) => api.post(`/hostel/room-requests/${id}/decide/`, { status, response }),
}
