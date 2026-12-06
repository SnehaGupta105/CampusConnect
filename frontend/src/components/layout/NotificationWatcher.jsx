import { useCallback, useRef } from 'react'
import { notificationService } from '@/services/notificationService'
import { useNotificationStore } from '@/store/notificationStore'
import { usePolling } from '@/hooks/usePolling'
import { useToast } from '@/hooks/useToast'

const POLL_MS = 20000

/** Invisible. Polls the unread count and pops a toast for each NEW high/urgent notification while the app is open.
 * (Near-real-time via polling; true push over WebSockets is Phase 9.) */
export default function NotificationWatcher() {
  const setCounts = useNotificationStore((s) => s.setCounts)
  const seen = useRef(null) // Set of notification ids we've already shown; null until the first poll
  const toast = useToast()

  const poll = useCallback(async () => {
    try {
      // Compare with the LIVE count in the store (the bell and the notification page lower it when you read things),
      // not with the previous poll — otherwise "read everything, then one new one arrives" would look like no change.
      const before = useNotificationStore.getState().unread
      const { data } = await notificationService.unreadCount()
      setCounts(data)
      if (seen.current && data.unread <= before) return
      const { data: page } = await notificationService.list({ unread: 1 })
      const items = page.results ?? []
      if (seen.current === null) {        // first load: remember what's already there, don't toast the backlog
        seen.current = new Set(items.map((n) => n.id))
        return
      }
      items.filter((n) => !seen.current.has(n.id)).reverse().forEach((n) => {
        seen.current.add(n.id)
        if (n.priority === 'high' || n.priority === 'urgent') toast.info(`${n.title}${n.body ? ` — ${n.body}` : ''}`)
      })
    } catch { /* offline or logged out: try again next tick */ }
  }, [setCounts, toast])

  usePolling(poll, POLL_MS)
  return null
}
