import { create } from 'zustand'

/** Shared unread counters so the bell, the page and the watcher agree without prop drilling. */
export const useNotificationStore = create((set) => ({
  unread: 0,
  urgent: 0,
  setCounts: ({ unread, urgent }) => set({ unread, urgent }),
  decrement: () => set((s) => ({ unread: Math.max(0, s.unread - 1) })),
  clear: () => set({ unread: 0, urgent: 0 }),
}))
