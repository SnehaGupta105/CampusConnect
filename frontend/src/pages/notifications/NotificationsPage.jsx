import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, CheckCheck, X } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Select from '@/components/ui/Select'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import NotificationPreferences from '@/components/forms/NotificationPreferences'
import { notificationService, CATEGORIES, PRIORITY_TONE } from '@/services/notificationService'
import { useNotificationStore } from '@/store/notificationStore'
import { parseApiError } from '@/services/api'
import { useToast } from '@/hooks/useToast'
import { timeAgo } from '@/utils/datetime'
import { cn } from '@/utils/cn'

export default function NotificationsPage() {
  const [category, setCategory] = useState('')
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [state, setState] = useState({ key: '', rows: null, next: null })
  const [loadingMore, setLoadingMore] = useState(false)
  const navigate = useNavigate()
  const toast = useToast()
  const { setCounts, decrement } = useNotificationStore()
  const key = `${category}|${unreadOnly}`

  const load = useCallback(() => {
    const params = {}
    if (category) params.category = category
    if (unreadOnly) params.unread = 1
    notificationService.list(params)
      .then((r) => setState({ key, rows: r.data.results ?? [], next: r.data.next }))
      .catch(() => setState({ key, rows: [], next: null }))
  }, [category, unreadOnly, key])
  useEffect(load, [load])

  const rows = state.key === key ? state.rows : null

  async function more() {
    setLoadingMore(true)
    try {
      const page = Math.floor(state.rows.length / 20) + 1
      const params = { page: page + 1 }
      if (category) params.category = category
      if (unreadOnly) params.unread = 1
      const r = await notificationService.list(params)
      setState((s) => ({ ...s, rows: [...s.rows, ...(r.data.results ?? [])], next: r.data.next }))
    } catch (e) { toast.error(parseApiError(e).message) } finally { setLoadingMore(false) }
  }

  async function open(n) {
    if (!n.is_read) {
      setState((s) => ({ ...s, rows: s.rows.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)) }))
      decrement()
      notificationService.markRead(n.id).catch(() => {})
    }
    if (n.link) navigate(n.link)
  }

  async function dismiss(n) {
    setState((s) => ({ ...s, rows: s.rows.filter((x) => x.id !== n.id) }))
    if (!n.is_read) decrement()
    notificationService.dismiss(n.id).catch(() => load())
  }

  async function readAll() {
    try {
      await notificationService.readAll()
      setCounts({ unread: 0, urgent: 0 })
      toast.success('All caught up.')
      load()
    } catch (e) { toast.error(parseApiError(e).message) }
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-bold text-primary">Notifications</h1>
            <p className="mt-1 text-sm text-muted-token">Updates on your requests, campus news and alerts.</p>
          </div>
          <Button variant="secondary" size="sm" icon={CheckCheck} onClick={readAll}>Mark all read</Button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)} className="w-44">
            {CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
          <label className="flex items-center gap-1.5 text-xs text-secondary"><input type="checkbox" checked={unreadOnly} onChange={(e) => setUnreadOnly(e.target.checked)} /> Unread only</label>
        </div>

        {rows === null && <div className="space-y-3"><Skeleton className="h-16" /><Skeleton className="h-16" /><Skeleton className="h-16" /></div>}
        {rows?.length === 0 && <Card><EmptyState icon={Bell} title={unreadOnly ? "You're all caught up" : 'No notifications yet'} description="Updates about your requests and campus alerts will appear here." /></Card>}

        <div className="space-y-2" data-testid="notification-list">
          {rows?.map((n) => (
            <Card key={n.id} className={cn('p-0', !n.is_read && 'border-brand-500/40')}>
              <div className="flex items-start gap-3 px-4 py-3.5">
                <button onClick={() => open(n)} className="flex min-w-0 flex-1 items-start gap-3 text-left">
                  <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.is_read ? 'bg-transparent' : n.priority === 'urgent' ? 'bg-red-500' : 'bg-brand-500')} aria-label={n.is_read ? undefined : 'Unread'} />
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className={cn('text-sm text-primary', !n.is_read && 'font-semibold')}>{n.title}</span>
                      {(n.priority === 'high' || n.priority === 'urgent') && <Badge tone={PRIORITY_TONE[n.priority]}>{n.priority}</Badge>}
                    </span>
                    {n.body && <span className="mt-0.5 block text-sm text-secondary">{n.body}</span>}
                    <span className="mt-1 block text-xs text-muted-token">{n.type_label} · {timeAgo(n.created_at)}</span>
                  </span>
                </button>
                <button aria-label={`Dismiss ${n.title}`} onClick={() => dismiss(n)} className="rounded p-1 text-muted-token hover:text-red-600"><X className="h-4 w-4" /></button>
              </div>
            </Card>
          ))}
        </div>
        {state.next && rows && <Button variant="secondary" loading={loadingMore} onClick={more} className="w-full">Load more</Button>}
      </div>

      <aside>
        <Card>
          <h2 className="mb-3 text-sm font-semibold text-primary">Preferences</h2>
          <NotificationPreferences />
        </Card>
      </aside>
    </div>
  )
}
