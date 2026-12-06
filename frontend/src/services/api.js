import axios from 'axios'
import { useAuthStore } from '@/store/authStore'

export const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

export const api = axios.create({
  baseURL: `${BASE_URL}/api`,
})

// Separate plain instance for the refresh call itself, so it never gets
// caught in its own interceptor loop.
const refreshClient = axios.create({ baseURL: `${BASE_URL}/api` })

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

let isRefreshing = false
let pendingQueue = [] // { resolve, reject, config }

function flushQueue(error, newToken) {
  pendingQueue.forEach(({ resolve, reject, config }) => {
    if (error) {
      reject(error)
    } else {
      config.headers.Authorization = `Bearer ${newToken}`
      resolve(api(config))
    }
  })
  pendingQueue = []
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { response, config } = error
    const isAuthEndpoint = config?.url?.includes('/auth/login') || config?.url?.includes('/auth/refresh')

    if (response?.status === 401 && !config._retry && !isAuthEndpoint) {
      const { refreshToken, clearSession, setAccessToken } = useAuthStore.getState()

      if (!refreshToken) {
        clearSession()
        return Promise.reject(error)
      }

      config._retry = true

      if (isRefreshing) {
        // Queue this request until the in-flight refresh resolves.
        return new Promise((resolve, reject) => {
          pendingQueue.push({ resolve, reject, config })
        })
      }

      isRefreshing = true
      try {
        const { data } = await refreshClient.post('/auth/refresh/', { refresh: refreshToken })
        setAccessToken(data.access)
        flushQueue(null, data.access)
        config.headers.Authorization = `Bearer ${data.access}`
        return api(config)
      } catch (refreshError) {
        flushQueue(refreshError, null)
        clearSession()
        return Promise.reject(refreshError)
      } finally {
        isRefreshing = false
      }
    }

    return Promise.reject(error)
  }
)

/**
 * Normalizes DRF's varied error shapes (field errors, non_field_errors,
 * detail, or a flat string) into a single readable message plus the raw
 * field-error map for forms to consume.
 */
export function parseApiError(error) {
  const data = error?.response?.data
  if (!data) return { message: error?.message || 'Something went wrong. Please try again.', fields: {} }

  if (typeof data === 'string') return { message: data, fields: {} }

  if (data.detail) return { message: data.detail, fields: {} }

  if (data.non_field_errors) {
    return { message: data.non_field_errors.join(' '), fields: {} }
  }

  // Field-level errors, e.g. { email: ["already exists"], password: [...] }
  const fields = {}
  const messages = []
  Object.entries(data).forEach(([key, value]) => {
    const msg = Array.isArray(value) ? value.join(' ') : String(value)
    fields[key] = msg
    messages.push(msg)
  })

  return {
    message: messages[0] || 'Please check the highlighted fields.',
    fields,
  }
}
