import { useEffect } from 'react'
import { useAuthStore } from '@/store/authStore'
import { authService } from '@/services/authService'

/**
 * Runs once on app mount. If a token was persisted from a previous
 * session, confirm it's still valid (and refresh the profile snapshot)
 * by calling /profile/me/ — the axios interceptor transparently uses the
 * refresh token if the access token has expired. If both are invalid,
 * the session is cleared and the user lands as logged-out.
 */
export function useInitAuth() {
  const accessToken = useAuthStore((s) => s.accessToken)
  const setUser = useAuthStore((s) => s.setUser)
  const clearSession = useAuthStore((s) => s.clearSession)
  const setLoading = useAuthStore((s) => s.setLoading)

  useEffect(() => {
    let cancelled = false

    async function bootstrap() {
      if (!accessToken) {
        setLoading(false)
        return
      }
      try {
        const { data } = await authService.me()
        if (!cancelled) setUser(data)
      } catch {
        if (!cancelled) clearSession()
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    bootstrap()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}
