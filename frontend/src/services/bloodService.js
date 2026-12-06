import { api } from './api'

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
export const URGENCY_LEVELS = [['normal', 'Normal'], ['urgent', 'Urgent'], ['emergency', 'Emergency']]
export const URGENCY_TONE = { normal: 'neutral', urgent: 'warning', emergency: 'danger' }
export const BLOOD_STATUS_LABELS = { open: 'Open', fulfilled: 'Fulfilled', closed: 'Closed' }
export const BLOOD_STATUS_TONE = { open: 'brand', fulfilled: 'success', closed: 'neutral' }
export const RESPONSE_STATUS_LABELS = { offered: 'Offered', confirmed: 'Confirmed', declined: 'Declined' }

export const bloodService = {
  getMyDonorProfile: () => api.get('/blood/donors/me/'),
  registerAsDonor: (data) => api.post('/blood/donors/me/', data),
  updateMyDonorProfile: (data) => api.patch('/blood/donors/me/', data),
  searchCompatibleDonors: (bloodGroup) => api.get('/blood/donors/compatible/', { params: { blood_group: bloodGroup } }),
  listRequests: (params) => api.get('/blood/requests/', { params }),
  retrieveRequest: (id) => api.get(`/blood/requests/${id}/`),
  createRequest: (data) => api.post('/blood/requests/', data),
  respondToRequest: (id) => api.post(`/blood/requests/${id}/respond/`, {}),
  listResponses: (id) => api.get(`/blood/requests/${id}/responses/`),
  confirmResponse: (id, responseId) => api.post(`/blood/requests/${id}/confirm_response/`, { response_id: responseId }),
  closeRequest: (id, fulfilled) => api.post(`/blood/requests/${id}/close/`, { fulfilled }),
}
