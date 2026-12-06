import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Sparkles, Search } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import MatchReasons from '@/components/dashboard/MatchReasons'
import { matchLabel } from '@/utils/match'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import { lostFoundService, LOST_STATUS_LABELS, FOUND_STATUS_LABELS, STATUS_TONE } from '@/services/lostFoundService'

export default function LostItemDetailPage() {
  const { id } = useParams()
  const [item, setItem] = useState(null)
  const [matches, setMatches] = useState(null)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    lostFoundService.retrieveLost(id).then((r) => setItem(r.data)).catch(() => setNotFound(true))
    lostFoundService.matchesForLost(id).then((r) => setMatches(r.data)).catch(() => setMatches([]))
  }, [id])

  if (notFound) {
    return (
      <div className="mx-auto max-w-2xl">
        <Card><p className="text-sm text-secondary">This item doesn't exist or you don't have access to it.</p></Card>
      </div>
    )
  }
  if (!item) {
    return <div className="mx-auto max-w-2xl space-y-4"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-40 w-full" /></div>
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link to="/lost-found" className="inline-flex items-center gap-1.5 text-sm text-muted-token hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> Back to ReConnect
      </Link>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-token">Lost Item</p>
            <h1 className="font-display text-lg font-bold text-primary">{item.item_name}</h1>
            <p className="mt-1 text-xs text-muted-token">Lost at {item.location} · {new Date(item.lost_at).toLocaleString()}</p>
          </div>
          <div className="flex gap-2">
            <Badge tone="neutral">{item.category}</Badge>
            <Badge tone={STATUS_TONE[item.status]}>{LOST_STATUS_LABELS[item.status]}</Badge>
          </div>
        </div>
        {item.description && <p className="mt-4 text-sm text-secondary">{item.description}</p>}
        {item.image && <img src={item.image} alt="" className="mt-4 max-h-64 w-full rounded-lg object-cover" />}
      </Card>

      <Card>
        <div className="mb-4 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-brand-500" />
          <h2 className="text-sm font-semibold text-primary">Possible matches</h2>
        </div>

        {matches === null && <Skeleton className="h-20 w-full" />}

        {matches?.length === 0 && (
          <EmptyState icon={Search} title="No matches yet" description="We'll keep checking new found-item reports automatically." />
        )}

        {matches && matches.length > 0 && (
          <div className="space-y-3">
            {matches.map((m) => (
              <Link key={m.id} to={`/lost-found/found/${m.found_item.id}`}>
                <div className="flex items-center gap-3 rounded-lg border border-[var(--border-subtle)] p-3.5 transition-colors hover:bg-[var(--bg-surface-hover)]">
                  {m.found_item.image ? (
                    <img src={m.found_item.image} alt="" className="h-12 w-12 shrink-0 rounded-md object-cover" />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-[var(--bg-muted)]"><Search className="h-5 w-5 text-muted-token" /></div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-primary">{m.found_item.item_name}</p>
                    <p className="text-xs text-muted-token">{m.found_item.location} · {matchLabel(m.score)}</p>
                    <MatchReasons breakdown={m.breakdown} />
                  </div>
                  <Badge tone={STATUS_TONE[m.found_item.status]}>{FOUND_STATUS_LABELS[m.found_item.status]}</Badge>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
