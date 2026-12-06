import { api } from './api'

export const SUPPORT_CATEGORIES = [
  ['fees', 'Fees & Scholarships'], ['placement', 'Placement & Careers'], ['hostel', 'Hostel'],
  ['mess', 'Mess & Food'], ['academic', 'Academic'], ['wellbeing', 'Wellbeing & Safety'], ['other', 'Other'],
]
export const SUPPORT_STATUS_LABELS = { open: 'Open', in_progress: 'In progress', resolved: 'Resolved' }
export const SUPPORT_STATUS_TONE = { open: 'warning', in_progress: 'brand', resolved: 'success' }

export const accessbridgeService = {
  suggest: (query) => api.post('/accessbridge/suggest/', { query }),
  directory: (params) => api.get('/accessbridge/directory/', { params }),
  faqs: (params) => api.get('/accessbridge/faqs/', { params }),
  listSupport: (params) => api.get('/accessbridge/support/', { params }),
  createSupport: (data) => api.post('/accessbridge/support/', data),
  respond: (id, response, status) => api.post(`/accessbridge/support/${id}/respond/`, { response, status }),
}
