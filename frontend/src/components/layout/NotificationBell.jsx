import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bell, CheckCheck } from 'lucide-react'
import { notificationService } from '@/services/notificationService'
import { useNotificationStore } from '@/store/notificationStore'
import { timeAgo } from '@/utils/datetime'
import { cn } from '@/utils/cn'

export default function NotificationBell() {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState(null)
  const ref = useRef(null)
  const navigate = useNavigate()
  const { unread, urgent, setCounts, decrement } = useNotificationStore()

  useEffect(() => {
    function onDown(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [])

  function toggle() {
    const next = !open
    setOpen(next)
    if (next) notificationService.list().then((r) => setItems((r.data.results ?? []).slice(0, 6))).catch(() => setItems([]))
  }

  async function openItem(n) {
    setOpen(false)
    if (!n.is_read) {
      decrement()
      notificationService.markRead(n.id).catch(() => {})
    }
    if (n.link) navigate(n.link)
  }

  async function readAll() {
    await notificationService.readAll().catch(() => {})
    setItems((prev) => prev?.map((n) => ({ ...n, is_read: true })) ?? prev)
    setCounts({ unread: 0, urgent: 0 })
  }

  return (
    <div className="relative" ref={ref}>
      <button onClick={toggle} aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} aria-expanded={open}
        className="relative rounded-lg p-2 text-secondary hover:bg-[var(--bg-surface-hover)] hover:text-primary">
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span data-testid="bell-badge" className={cn('absolute -right-0.5 -top-0.5 flex h-4 min-w-[1rem] items-center justify-center rounded-full px-1 text-[10px] font-semibold text-white', urgent > 0 ? 'bg-red-500' : 'bg-brand-600')}>
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="surface-card absolute right-0 top-full z-40 mt-2 w-[22rem] max-w-[90vw] animate-fade-in-up p-0" role="dialog" aria-label="Notifications">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
            <p className="text-sm font-semibold text-primary">Notifications</p>
            {unread > 0 && <button onClick={readAll} className="flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"><CheckCheck className="h-3.5 w-3.5" />Mark all read</button>}
          </div>
          <div className="max-h-96 overflow-y-auto thin-scrollbar">
            {items === null && <p className="px-4 py-6 text-center text-sm text-muted-token">Loading…</p>}
            {items?.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted-token">You're all caught up.</p>}
            {items?.map((n) => (
              <button key={n.id} onClick={() => openItem(n)} className="flex w-full items-start gap-3 border-b border-[var(--border-subtle)] px-4 py-3 text-left last:border-0 hover:bg-[var(--bg-surface-hover)]">
                <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.is_read ? 'bg-transparent' : n.priority === 'urgent' ? 'bg-red-500' : 'bg-brand-500')} aria-label={n.is_read ? undefined : 'Unread'} />
                <span className="min-w-0 flex-1">
                  <span className={cn('block text-sm text-primary', !n.is_read && 'font-semibold')}>{n.title}</span>
                  {n.body && <span className="mt-0.5 line-clamp-2 block text-xs text-muted-token">{n.body}</span>}
                  <span className="mt-1 block text-[11px] text-muted-token">{timeAgo(n.created_at)}</span>
                </span>
              </button>
            ))}
          </div>
          <Link to="/notifications" onClick={() => setOpen(false)} className="block border-t border-[var(--border-subtle)] px-4 py-2.5 text-center text-xs font-medium text-brand-600 hover:underline">See all notifications</Link>
        </div>
      )}
    </div>
  )
}
