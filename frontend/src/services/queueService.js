import { api } from './api'

export const SERVICE_STATUS_LABELS = { open: 'Open', paused: 'Paused', closed: 'Closed' }
export const TOKEN_STATUS_LABELS = {
  waiting: 'Waiting', serving: 'Now serving', served: 'Served', skipped: 'Skipped', cancelled: 'Cancelled', expired: 'Expired',
}
export const TOKEN_STATUS_TONE = {
  waiting: 'warning', serving: 'success', served: 'neutral', skipped: 'danger', cancelled: 'neutral', expired: 'neutral',
}

export const queueService = {
  listServices: () => api.get('/queues/services/'),
  join: (id, purpose) => api.post(`/queues/services/${id}/join/`, purpose ? { purpose } : {}),
  board: (id) => api.get(`/queues/services/${id}/board/`),
  stats: (id) => api.get(`/queues/services/${id}/stats/`),
  callNext: (id) => api.post(`/queues/services/${id}/call-next/`, {}),
  pause: (id) => api.post(`/queues/services/${id}/pause/`, {}),
  resume: (id) => api.post(`/queues/services/${id}/resume/`, {}),
  mine: () => api.get('/queues/tokens/mine/'),
  cancel: (tokenId) => api.post(`/queues/tokens/${tokenId}/cancel/`, {}),
  feedback: (tokenId, rating, comment) => api.post(`/queues/tokens/${tokenId}/feedback/`, { rating, comment }),
  complete: (tokenId) => api.post(`/queues/tokens/${tokenId}/complete/`, {}),
  skip: (tokenId) => api.post(`/queues/tokens/${tokenId}/skip/`, {}),
  recall: (tokenId) => api.post(`/queues/tokens/${tokenId}/recall/`, {}),
}
