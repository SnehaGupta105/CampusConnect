import { api } from './api'

/**
 * Every call here maps 1:1 to a real endpoint verified in Phase 1
 * (apps/accounts/urls.py). Nothing here is mocked.
 */
export const authService = {
  register: (payload) => {
    // profile_photo (if present) needs multipart/form-data; everything
    // else is fine as JSON, so we branch based on whether a File was given.
    if (payload.profile_photo instanceof File) {
      const form = new FormData()
      Object.entries(payload).forEach(([key, value]) => {
        if (value === null || value === undefined || value === '') return
        form.append(key, value)
      })
      return api.post('/auth/register/', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    }
    return api.post('/auth/register/', payload)
  },

  login: (email, password) => api.post('/auth/login/', { email, password }),

  logout: (refresh) => api.post('/auth/logout/', { refresh }),

  refresh: (refresh) => api.post('/auth/refresh/', { refresh }),

  verifyEmail: (uidb64, token) => api.get(`/auth/verify-email/${uidb64}/${token}/`),

  resendVerification: (email) => api.post('/auth/resend-verification/', { email }),

  forgotPassword: (email) => api.post('/auth/forgot-password/', { email }),

  resetPassword: ({ uid, token, new_password, confirm_password }) =>
    api.post('/auth/reset-password/', { uid, token, new_password, confirm_password }),

  me: () => api.get('/profile/me/'),

  updateProfile: (payload) => {
    if (payload.profile_photo instanceof File) {
      const form = new FormData()
      Object.entries(payload).forEach(([key, value]) => {
        if (value === null || value === undefined) return
        form.append(key, value)
      })
      return api.patch('/profile/me/', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    }
    return api.patch('/profile/me/', payload)
  },
}
