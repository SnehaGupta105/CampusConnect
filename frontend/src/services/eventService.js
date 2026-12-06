import { api } from './api'

export const EVENT_TYPES = [
  ['event', 'Event'], ['workshop', 'Workshop'], ['seminar', 'Seminar'], ['hackathon', 'Hackathon'],
  ['placement', 'Placement Event'], ['club', 'Club Activity'], ['other', 'Other'],
]
export const EVENT_TYPE_TONE = { event: 'neutral', workshop: 'brand', seminar: 'brand', hackathon: 'warning', placement: 'success', club: 'neutral', other: 'neutral' }

export const eventService = {
  list: (params) => api.get('/events/', { params }),
  retrieve: (id) => api.get(`/events/${id}/`),
  create: (data) => api.post('/events/', data),
  organiserTypes: () => api.get('/events/organiser-types/'),
  register: (id) => api.post(`/events/${id}/register/`, {}),
  unregister: (id) => api.post(`/events/${id}/unregister/`, {}),
  cancel: (id) => api.post(`/events/${id}/cancel/`, {}),
  registrants: (id) => api.get(`/events/${id}/registrants/`),
  /** Authenticated download of the .ics file (a plain link can't send the JWT). */
  async downloadIcs(id, title) {
    const { data } = await api.get(`/events/${id}/ics/`, { responseType: 'blob' })
    const url = URL.createObjectURL(new Blob([data], { type: 'text/calendar' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${title.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'event'}.ics`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  },
}
