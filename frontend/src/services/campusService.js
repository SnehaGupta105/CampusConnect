import { api } from './api'

/** Public read-only lookup endpoints used by the registration wizard. */
export const campusService = {
  listColleges: () => api.get('/campuses/colleges/'),
  listDepartments: (collegeId) => api.get('/campuses/departments/', { params: { college: collegeId } }),
  listHostels: (collegeId) => api.get('/campuses/hostels/', { params: { college: collegeId } }),
  listRooms: (hostelId) => api.get('/campuses/rooms/', { params: { hostel: hostelId } }),
}

/**
 * DRF's DefaultRouter + pagination wraps list results as either a plain
 * array or { count, results }. This normalizes both so callers don't care.
 */
export function unwrapList(data) {
  if (Array.isArray(data)) return data
  if (data && Array.isArray(data.results)) return data.results
  return []
}
