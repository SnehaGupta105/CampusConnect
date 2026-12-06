import { create } from 'zustand'
import { persist } from 'zustand/middleware'

let toastId = 0

export const useUiStore = create(
  persist(
    (set, get) => ({
      // 'light' | 'dark' | 'system'
      theme: 'system',
      sidebarCollapsed: false,
      sidebarMobileOpen: false,
      toasts: [],

      setTheme: (theme) => {
        set({ theme })
        applyTheme(theme)
      },

      toggleSidebar: () => set({ sidebarCollapsed: !get().sidebarCollapsed }),
      setSidebarMobileOpen: (open) => set({ sidebarMobileOpen: open }),

      pushToast: (toast) => {
        const id = ++toastId
        set({ toasts: [...get().toasts, { id, type: 'info', duration: 4000, ...toast }] })
        if (toast.duration !== 0) {
          setTimeout(() => get().dismissToast(id), toast.duration ?? 4000)
        }
        return id
      },
      dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
    }),
    {
      name: 'campusconnect-ui',
      partialize: (state) => ({ theme: state.theme, sidebarCollapsed: state.sidebarCollapsed }),
    }
  )
)

export function applyTheme(theme) {
  const root = document.documentElement
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
  const shouldBeDark = theme === 'dark' || (theme === 'system' && prefersDark)
  root.classList.toggle('dark', shouldBeDark)
}
