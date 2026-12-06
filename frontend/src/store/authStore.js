import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

/**
 * Auth store — the single source of truth for the current session.
 * Only tokens + the user/profile payload the backend returns are
 * persisted. Never store the password here or anywhere else.
 */
export const useAuthStore = create(
  persist(
    (set, get) => ({
      accessToken: null,
      refreshToken: null,
      user: null, // shape: { id, email, is_email_verified, date_joined, profile: {...} }
      isAuthenticated: false,
      isLoading: true, // true until the initial session check (see useInitAuth) finishes

      setSession: ({ access, refresh, user }) =>
        set({
          accessToken: access ?? get().accessToken,
          refreshToken: refresh ?? get().refreshToken,
          user: user ?? get().user,
          isAuthenticated: true,
        }),

      setUser: (user) => set({ user }),

      setAccessToken: (access) => set({ accessToken: access }),

      setLoading: (isLoading) => set({ isLoading }),

      clearSession: () =>
        set({
          accessToken: null,
          refreshToken: null,
          user: null,
          isAuthenticated: false,
        }),

      // Convenience selectors
      role: () => get().user?.profile?.role ?? null,
      isApproved: () => {
        const status = get().user?.profile?.verification_status
        return status === 'approved' || status === 'not_required'
      },
    }),
    {
      name: 'campusconnect-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
)
