import { api } from './api'

export const adminService = {
  overview: (days = 30) => api.get('/analytics/overview/', { params: { days } }),
  users: (params) => api.get('/analytics/users/', { params }),
  deactivateUser: (userId, reason) => api.post(`/analytics/users/${userId}/deactivate/`, { reason }),
  reactivateUser: (userId) => api.post(`/analytics/users/${userId}/reactivate/`, {}),
  pendingVerifications: () => api.get('/accounts/pending-verifications/'),
  decideVerification: (profileId, action, reason) => api.post(`/accounts/verify/${profileId}/`, { action, reason }),
  auditLogs: (params) => api.get('/analytics/audit-logs/', { params }),

  // college management
  list: (kind) => api.get(`/analytics/manage/${kind}/`),
  create: (kind, data) => api.post(`/analytics/manage/${kind}/`, data),
  update: (kind, id, data) => api.patch(`/analytics/manage/${kind}/${id}/`, data),
  remove: (kind, id) => api.delete(`/analytics/manage/${kind}/${id}/`),
  addRooms: (hostelId, rooms) => api.post(`/analytics/manage/hostels/${hostelId}/rooms/`, { rooms }),
  getCollege: () => api.get('/analytics/manage/college/'),
  updateCollege: (data) => api.patch('/analytics/manage/college/', data),

  /** Authenticated CSV download (a plain link can't carry the JWT). Returns the filename the server chose. */
  async downloadReport(kind, params = {}) {
    const { data, headers } = await api.get(`/analytics/reports/${kind}/`, { params, responseType: 'blob' })
    const name = /filename="?([^";]+)"?/.exec(headers['content-disposition'] || '')?.[1] || `campusconnect-${kind}.csv`
    const url = URL.createObjectURL(new Blob([data], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = name
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    return name
  },
}

export const REPORTS = [
  ['complaints', 'Complaints', 'Every complaint with category, status, location, reporter and resolution time.'],
  ['users', 'Users', 'Everyone in your college: role, department, verification and last sign-in. No phone numbers or passwords.'],
  ['donations', 'Donations', 'Items listed in the Donation Hub and whether they were collected.'],
  ['food_waste', 'Mess food waste', 'Prepared, left over, shared to MealShare and wasted servings per meal.'],
  ['queue_tokens', 'Queue tokens', 'Every token with wait time and feedback rating, per office.'],
  ['lost_found', 'Lost & found', 'Lost and found reports with their current status.'],
]
