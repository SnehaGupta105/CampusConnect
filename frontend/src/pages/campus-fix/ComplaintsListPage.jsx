import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Wrench } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Select from '@/components/ui/Select'
import Button from '@/components/ui/Button'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import { complaintService, COMPLAINT_CATEGORIES, COMPLAINT_STATUS_LABELS, COMPLAINT_STATUS_TONE } from '@/services/complaintService'
import { unwrapList } from '@/services/campusService'
import { useToast } from '@/hooks/useToast'
import { parseApiError } from '@/services/api'

export default function ComplaintsListPage() {
  const [complaints, setComplaints] = useState(null)
  const [status, setStatus] = useState('')
  const [category, setCategory] = useState('')
  const toast = useToast()

  useEffect(() => {
    let cancelled = false
    setComplaints(null)
    const params = {}
    if (status) params.status = status
    if (category) params.category = category
    complaintService.list(params)
      .then((r) => !cancelled && setComplaints(unwrapList(r.data)))
      .catch((e) => !cancelled && (toast.error(parseApiError(e).message), setComplaints([])))
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, category])

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-primary">Campus Fix</h1>
          <p className="mt-1 text-sm text-muted-token">Report and track campus maintenance issues.</p>
        </div>
        <Button as={Link} to="/campus-fix/new" icon={Plus}>Report an issue</Button>
      </div>

      <div className="flex flex-wrap gap-3">
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="max-w-[200px]">
          <option value="">All statuses</option>
          {Object.entries(COMPLAINT_STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
        <Select value={category} onChange={(e) => setCategory(e.target.value)} className="max-w-[200px]">
          <option value="">All categories</option>
          {COMPLAINT_CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
      </div>

      {complaints === null && (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      )}

      {complaints?.length === 0 && (
        <Card>
          <EmptyState icon={Wrench} title="No complaints found" description="Nothing matches these filters yet, or you haven't reported anything." />
        </Card>
      )}

      {complaints && complaints.length > 0 && (
        <div className="space-y-3">
          {complaints.map((c) => (
            <Link key={c.id} to={`/campus-fix/${c.id}`}>
              <Card className="transition-transform duration-150 hover:-translate-y-0.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-primary">{c.title}</p>
                    <p className="mt-1 text-xs text-muted-token">
                      {c.location || c.building || '—'} · Reported by {c.reporter_name}
                      {c.assigned_to_name ? ` · Assigned to ${c.assigned_to_name}` : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Badge tone="neutral">{c.category.replace('_', ' ')}</Badge>
                    <Badge tone={COMPLAINT_STATUS_TONE[c.status]}>{COMPLAINT_STATUS_LABELS[c.status]}</Badge>
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
