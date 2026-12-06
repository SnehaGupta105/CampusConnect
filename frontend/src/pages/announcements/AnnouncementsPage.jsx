import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus, Megaphone, CheckCheck } from 'lucide-react'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Tabs from '@/components/ui/Tabs'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import AnnouncementCard from '@/components/dashboard/AnnouncementCard'
import { announcementService, ANNOUNCEMENT_TYPES } from '@/services/announcementService'
import { unwrapList } from '@/services/campusService'
import { parseApiError } from '@/services/api'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/utils/cn'

export default function AnnouncementsPage() {
  const [params, setParams] = useSearchParams()
  const type = ANNOUNCEMENT_TYPES.some(([v]) => v === params.get('type')) ? params.get('type') : ''
  const [tab, setTab] = useState('feed')
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [canPost, setCanPost] = useState(false)
  const [feed, setFeed] = useState(null)
  const [mine, setMine] = useState(null)
  const toast = useToast()
  const feedKey = `${type}|${unreadOnly}`

  useEffect(() => {
    announcementService.postTypes().then((r) => setCanPost(r.data.length > 0)).catch(() => {})
  }, [])

  const loadFeed = useCallback(() => {
    const q = {}
    if (type) q.type = type
    if (unreadOnly) q.unread = 1
    announcementService.list(q).then((r) => setFeed({ key: feedKey, rows: unwrapList(r.data) })).catch(() => setFeed({ key: feedKey, rows: [] }))
  }, [type, unreadOnly, feedKey])
  useEffect(loadFeed, [loadFeed])

  const loadMine = useCallback(() => {
    announcementService.mine().then((r) => setMine(r.data)).catch(() => setMine([]))
  }, [])
  useEffect(() => { if (tab === 'mine') loadMine() }, [tab, loadMine])

  async function markRead(a) {
    try {
      await announcementService.markRead(a.id)
      setFeed((f) => f && { ...f, rows: f.rows.map((x) => (x.id === a.id ? { ...x, is_read: true } : x)) })
    } catch { /* non-critical */ }
  }

  async function markAll() {
    try {
      await announcementService.readAll()
      toast.success('All caught up.')
      loadFeed()
    } catch (e) { toast.error(parseApiError(e).message) }
  }

  async function remove(a) {
    try {
      await announcementService.deactivate(a.id)
      toast.success('Announcement removed.')
      loadMine()
    } catch (e) { toast.error(parseApiError(e).message) }
  }

  const rows = feed?.key === feedKey ? feed.rows : null

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-primary">Announcements</h1>
          <p className="mt-1 text-sm text-muted-token">Only what's relevant to your college, department, role and hostel status.</p>
        </div>
        {canPost && <Button as={Link} to="/announcements/new" icon={Plus}>Post announcement</Button>}
      </div>

      {canPost && <Tabs tabs={[{ key: 'feed', label: 'Feed' }, { key: 'mine', label: 'My posts' }]} value={tab} onChange={setTab} />}

      {tab === 'feed' && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {[['', 'All'], ...ANNOUNCEMENT_TYPES].map(([v, l]) => (
              <button
                key={v || 'all'}
                onClick={() => setParams(v ? { type: v } : {})}
                className={cn('rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                  type === v ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-200' : 'border-[var(--border-subtle)] text-secondary hover:bg-[var(--bg-surface-hover)]')}
              >{l}</button>
            ))}
            <div className="ml-auto flex items-center gap-3">
              <label className="flex items-center gap-1.5 text-xs text-secondary"><input type="checkbox" checked={unreadOnly} onChange={(e) => setUnreadOnly(e.target.checked)} /> Unread only</label>
              <Button size="sm" variant="secondary" icon={CheckCheck} onClick={markAll}>Mark all read</Button>
            </div>
          </div>

          {rows === null && <div className="space-y-3"><Skeleton className="h-20" /><Skeleton className="h-20" /></div>}
          {rows?.length === 0 && <Card><EmptyState icon={Megaphone} title="Nothing here" description={unreadOnly ? "You're all caught up." : 'No announcements for you right now.'} /></Card>}
          <div className="space-y-3">{rows?.map((a) => <AnnouncementCard key={a.id} a={a} onRead={markRead} />)}</div>
        </>
      )}

      {tab === 'mine' && (
        <div className="space-y-3">
          {mine === null && <Skeleton className="h-20" />}
          {mine?.length === 0 && <Card><EmptyState icon={Megaphone} title="You haven't posted yet" description="Announcements you post will be listed here." /></Card>}
          {mine?.map((a) => <AnnouncementCard key={a.id} a={a} onRead={() => {}} onRemove={remove} />)}
        </div>
      )}
    </div>
  )
}
