import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { Siren } from 'lucide-react'
import { announcementService } from '@/services/announcementService'
import { usePolling } from '@/hooks/usePolling'

/** Unread emergency announcements, shown above every page until they're read. */
export default function AnnouncementBanner() {
  const [items, setItems] = useState([])

  const load = useCallback(() => {
    announcementService.banner().then((r) => setItems(r.data)).catch(() => {})
  }, [])
  usePolling(load, 60000)

  if (items.length === 0) return null

  async function dismiss(a) {
    setItems((prev) => prev.filter((x) => x.id !== a.id))
    try { await announcementService.markRead(a.id) } catch { load() }
  }

  return (
    <div role="alert" className="space-y-2 border-b border-red-200 bg-red-50 px-4 py-3 dark:border-red-900/50 dark:bg-red-900/20 sm:px-6">
      {items.map((a) => (
        <div key={a.id} className="flex flex-wrap items-start gap-3 text-sm text-red-900 dark:text-red-200">
          <Siren className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{a.title}</p>
            <p className="line-clamp-2 text-xs opacity-90">{a.body}</p>
          </div>
          <Link to="/announcements?type=emergency" className="text-xs font-medium underline" onClick={() => dismiss(a)}>View</Link>
          <button className="text-xs font-medium underline" onClick={() => dismiss(a)}>Dismiss</button>
        </div>
      ))}
    </div>
  )
}
