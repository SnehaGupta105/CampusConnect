import { api } from './api'

export const ITEM_CATEGORIES = [
  ['electronics', 'Electronics'], ['documents', 'Documents & ID Cards'], ['bags', 'Bags'],
  ['clothing', 'Clothing'], ['accessories', 'Accessories'], ['books', 'Books & Stationery'],
  ['other', 'Other'],
]

export const LOST_STATUS_LABELS = { open: 'Open', matched: 'Possible Match Found', claimed: 'Claimed', closed: 'Closed' }
export const FOUND_STATUS_LABELS = { open: 'Open', matched: 'Possible Match Found', claimed: 'Claimed', handed_over: 'Handed Over' }
export const CLAIM_STATUS_LABELS = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected', completed: 'Handed Over' }

export const STATUS_TONE = {
  open: 'neutral', matched: 'brand', claimed: 'warning', closed: 'success', handed_over: 'success',
  pending: 'warning', approved: 'brand', rejected: 'danger', completed: 'success',
}

function toFormOrJson(data) {
  const hasFile = data.image instanceof File
  if (!hasFile) {
    const { image: _image, ...rest } = data
    return rest
  }
  const form = new FormData()
  Object.entries(data).forEach(([k, v]) => {
    if (v !== null && v !== undefined && v !== '') form.append(k, v)
  })
  return form
}

export const lostFoundService = {
  listLost: (params) => api.get('/lost-found/lost/', { params }),
  retrieveLost: (id) => api.get(`/lost-found/lost/${id}/`),
  createLost: (data) => {
    const payload = toFormOrJson(data)
    return api.post('/lost-found/lost/', payload, payload instanceof FormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined)
  },
  matchesForLost: (id) => api.get(`/lost-found/lost/${id}/matches/`),

  listFound: (params) => api.get('/lost-found/found/', { params }),
  retrieveFound: (id) => api.get(`/lost-found/found/${id}/`),
  createFound: (data) => {
    const payload = toFormOrJson(data)
    return api.post('/lost-found/found/', payload, payload instanceof FormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined)
  },
  matchesForFound: (id) => api.get(`/lost-found/found/${id}/matches/`),

  listClaims: (params) => api.get('/lost-found/claims/', { params }),
  createClaim: (data) => api.post('/lost-found/claims/', data),
  decideClaim: (id, approve, note) => api.post(`/lost-found/claims/${id}/decide/`, { approve, note }),
  completeClaim: (id) => api.post(`/lost-found/claims/${id}/complete/`, {}),
}
