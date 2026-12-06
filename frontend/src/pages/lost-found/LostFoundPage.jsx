import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search, ClipboardList } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import { lostFoundService, LOST_STATUS_LABELS, FOUND_STATUS_LABELS, STATUS_TONE } from '@/services/lostFoundService'
import { unwrapList } from '@/services/campusService'
import { cn } from '@/utils/cn'

const TABS = [
  { key: 'lost', label: 'Lost Items' },
  { key: 'found', label: 'Found Items' },
]

export default function LostFoundPage() {
  const [tab, setTab] = useState('lost')
  const [itemsByTab, setItemsByTab] = useState({ lost: null, found: null })
  const items = itemsByTab[tab]

  useEffect(() => {
    let cancelled = false
    const fetcher = tab === 'lost' ? lostFoundService.listLost : lostFoundService.listFound
    fetcher()
      .then((r) => !cancelled && setItemsByTab((prev) => ({ ...prev, [tab]: unwrapList(r.data) })))
      .catch(() => !cancelled && setItemsByTab((prev) => ({ ...prev, [tab]: [] })))
    return () => { cancelled = true }
  }, [tab])

  const statusLabels = tab === 'lost' ? LOST_STATUS_LABELS : FOUND_STATUS_LABELS

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-primary">ReConnect</h1>
          <p className="mt-1 text-sm text-muted-token">Lost & found with smart matching and verified handover.</p>
        </div>
        <div className="flex gap-2">
          <Button as={Link} to="/lost-found/claims" variant="secondary" icon={ClipboardList}>My claims</Button>
          <Button as={Link} to={tab === 'lost' ? '/lost-found/report-lost' : '/lost-found/report-found'} icon={Plus}>
            {tab === 'lost' ? 'Report lost item' : 'Report found item'}
          </Button>
        </div>
      </div>

      <div className="flex gap-1 rounded-lg bg-[var(--bg-muted)] p-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              'flex-1 rounded-md py-2 text-sm font-medium transition-colors',
              tab === t.key ? 'bg-[var(--bg-surface)] text-primary shadow-sm' : 'text-muted-token hover:text-secondary'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {items === null && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-40 w-full" />)}
        </div>
      )}

      {items?.length === 0 && (
        <Card>
          <EmptyState icon={Search} title={`No ${tab} items yet`} description="Be the first to report one." />
        </Card>
      )}

      {items && items.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <Link key={item.id} to={`/lost-found/${tab}/${item.id}`}>
              <Card className="flex h-full flex-col transition-transform duration-150 hover:-translate-y-0.5">
                {item.image ? (
                  <img src={item.image} alt="" className="mb-3 h-32 w-full rounded-lg object-cover" />
                ) : (
                  <div className="mb-3 flex h-32 w-full items-center justify-center rounded-lg bg-[var(--bg-muted)]">
                    <Search className="h-6 w-6 text-muted-token" />
                  </div>
                )}
                <p className="text-sm font-semibold text-primary">{item.item_name}</p>
                <p className="mt-1 flex-1 text-xs text-muted-token">{item.location}</p>
                <div className="mt-3 flex items-center justify-between">
                  <Badge tone="neutral">{item.category}</Badge>
                  <Badge tone={STATUS_TONE[item.status]}>{statusLabels[item.status]}</Badge>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
