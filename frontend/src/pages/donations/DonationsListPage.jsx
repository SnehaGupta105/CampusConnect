import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus, Gift, Sparkles } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Select from '@/components/ui/Select'
import Button from '@/components/ui/Button'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import { donationService, DONATION_CATEGORIES, DONATION_STATUS_LABELS, DONATION_STATUS_TONE } from '@/services/donationService'
import { unwrapList } from '@/services/campusService'

export default function DonationsListPage() {
  const [itemsByCategory, setItemsByCategory] = useState({})
  const [searchParams] = useSearchParams()
  const [category, setCategory] = useState(() => {
    const c = searchParams.get('category')
    return DONATION_CATEGORIES.some(([v]) => v === c) ? c : ''
  })
  const [stats, setStats] = useState(null)
  const items = itemsByCategory[category]

  useEffect(() => {
    donationService.stats().then((r) => setStats(r.data)).catch(() => {})
  }, [])

  useEffect(() => {
    let cancelled = false
    const params = { status: 'available' }
    if (category) params.category = category
    donationService.list(params)
      .then((r) => !cancelled && setItemsByCategory((prev) => ({ ...prev, [category]: unwrapList(r.data) })))
      .catch(() => !cancelled && setItemsByCategory((prev) => ({ ...prev, [category]: [] })))
    return () => { cancelled = true }
  }, [category])

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-primary">Donation Hub</h1>
          <p className="mt-1 text-sm text-muted-token">Share and find books, clothes, electronics and more.</p>
        </div>
        <Button as={Link} to="/donations/new" icon={Plus}>Donate an item</Button>
      </div>

      {stats && (
        <Card className="flex items-center gap-3">
          <Sparkles className="h-5 w-5 shrink-0 text-brand-500" />
          <p className="text-sm text-secondary">
            <span className="font-semibold text-primary">{stats.items_reused_this_month}</span> items reused this month ·{' '}
            <span className="font-semibold text-primary">{stats.items_currently_available}</span> available now ·{' '}
            <span className="font-semibold text-primary">{stats.total_donors}</span> donors
          </p>
        </Card>
      )}

      <Select value={category} onChange={(e) => setCategory(e.target.value)} className="max-w-[220px]">
        <option value="">All categories</option>
        {DONATION_CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </Select>

      {items === undefined && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-40 w-full" />)}
        </div>
      )}

      {items?.length === 0 && (
        <Card><EmptyState icon={Gift} title="Nothing available right now" description="Be the first to donate something useful." /></Card>
      )}

      {items && items.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <Link key={item.id} to={`/donations/${item.id}`}>
              <Card className="flex h-full flex-col transition-transform duration-150 hover:-translate-y-0.5">
                {item.image ? (
                  <img src={item.image} alt="" className="mb-3 h-32 w-full rounded-lg object-cover" />
                ) : (
                  <div className="mb-3 flex h-32 w-full items-center justify-center rounded-lg bg-[var(--bg-muted)]">
                    <Gift className="h-6 w-6 text-muted-token" />
                  </div>
                )}
                <p className="text-sm font-semibold text-primary">{item.title}</p>
                <p className="mt-1 text-xs text-muted-token">Qty {item.quantity} · {item.condition.replace('_', ' ')}</p>
                <p className="mt-1 flex-1 text-xs text-muted-token">{item.pickup_location}</p>
                <div className="mt-3 flex items-center justify-between">
                  <Badge tone="neutral">{item.category}</Badge>
                  <Badge tone={DONATION_STATUS_TONE[item.status]}>{DONATION_STATUS_LABELS[item.status]}</Badge>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
