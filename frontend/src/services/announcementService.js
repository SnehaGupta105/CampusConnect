import { api } from './api'

export const ANNOUNCEMENT_TYPES = [
  ['general', 'General'], ['academic', 'Academic'], ['placement', 'Placement'], ['emergency', 'Emergency'],
  ['hostel', 'Hostel'], ['mess', 'Mess'], ['events', 'Events'], ['department', 'Department'],
]
export const TYPE_TONE = {
  general: 'neutral', academic: 'brand', placement: 'success', emergency: 'danger',
  hostel: 'warning', mess: 'warning', events: 'brand', department: 'neutral',
}
export const HOSTEL_SCOPES = [['any', 'Everyone'], ['residents', 'Hostel residents only'], ['non_residents', 'Non-residents only']]
export const TARGET_ROLES = [
  ['student', 'Students'], ['faculty', 'Faculty'], ['tp_cell', 'T&P Cell'], ['account_office', 'Account Office'],
  ['hostel_staff', 'Hostel Staff'], ['mess_staff', 'Mess Staff'], ['maintenance_staff', 'Maintenance Staff'],
]

export const announcementService = {
  list: (params) => api.get('/announcements/', { params }),
  mine: () => api.get('/announcements/mine/'),
  postTypes: () => api.get('/announcements/post-types/'),
  create: (data) => api.post('/announcements/', data),
  audience: (data) => api.post('/announcements/audience/', data),
  markRead: (id) => api.post(`/announcements/${id}/read/`, {}),
  readAll: () => api.post('/announcements/read-all/', {}),
  deactivate: (id) => api.post(`/announcements/${id}/deactivate/`, {}),
  unreadCount: () => api.get('/announcements/unread-count/'),
  banner: () => api.get('/announcements/banner/'),
}
