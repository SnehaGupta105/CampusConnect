import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, PlayCircle, CheckCircle2, XCircle, RotateCcw, ThumbsUp, UserPlus } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Skeleton from '@/components/ui/Skeleton'
import { complaintService, COMPLAINT_STATUS_LABELS, COMPLAINT_STATUS_TONE } from '@/services/complaintService'
import { parseApiError } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import { useToast } from '@/hooks/useToast'
import { STAFF_ROLES } from '@/utils/roles'

export default function ComplaintDetailPage() {
  const { id } = useParams()
  const [complaint, setComplaint] = useState(null)
  const [notFound, setNotFound] = useState(false)
  const [actingKey, setActingKey] = useState(null)
  const profile = useAuthStore((s) => s.user?.profile)
  const userEmail = useAuthStore((s) => s.user?.email)
  const isStaff = STAFF_ROLES.includes(profile?.role)
  const toast = useToast()

  function load() {
    complaintService.retrieve(id)
      .then((r) => setComplaint(r.data))
      .catch(() => setNotFound(true))
  }

  useEffect(load, [id])

  async function act(key, fn) {
    setActingKey(key)
    try {
      const { data } = await fn()
      setComplaint(data)
      toast.success('Updated successfully.')
    } catch (error) {
      toast.error(parseApiError(error).message)
    } finally {
      setActingKey(null)
    }
  }

  if (notFound) {
    return (
      <div className="mx-auto max-w-2xl">
        <Card>
          <p className="text-sm text-secondary">This complaint doesn't exist or you don't have access to it.</p>
          <Button as={Link} to="/campus-fix" variant="secondary" className="mt-4">Back to Campus Fix</Button>
        </Card>
      </div>
    )
  }

  if (!complaint) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  const isReporter = complaint.reporter_email === userEmail

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link to="/campus-fix" className="inline-flex items-center gap-1.5 text-sm text-muted-token hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> Back to Campus Fix
      </Link>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-bold text-primary">{complaint.title}</h1>
            <p className="mt-1 text-xs text-muted-token">
              {complaint.location || complaint.building || '—'} · Reported by {complaint.reporter_name}
            </p>
          </div>
          <div className="flex gap-2">
            <Badge tone="neutral">{complaint.category.replace('_', ' ')}</Badge>
            <Badge tone={COMPLAINT_STATUS_TONE[complaint.status]}>{COMPLAINT_STATUS_LABELS[complaint.status]}</Badge>
          </div>
        </div>

        <p className="mt-4 text-sm text-secondary">{complaint.description}</p>

        {complaint.image && (
          <img src={complaint.image} alt="" className="mt-4 max-h-64 w-full rounded-lg object-cover" />
        )}

        {complaint.assigned_to_name && (
          <p className="mt-4 text-xs text-muted-token">Assigned to <span className="font-medium text-secondary">{complaint.assigned_to_name}</span></p>
        )}

        <div className="mt-5 flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-5">
          {isStaff && complaint.status === 'reported' && (
            <Button size="sm" icon={UserPlus} loading={actingKey === 'assign'} onClick={() => act('assign', () => complaintService.assign(id))}>
              Assign to me
            </Button>
          )}
          {isStaff && complaint.status === 'assigned' && (
            <Button size="sm" icon={PlayCircle} loading={actingKey === 'start'} onClick={() => act('start', () => complaintService.start(id))}>
              Start work
            </Button>
          )}
          {isStaff && complaint.status === 'in_progress' && (
            <Button size="sm" icon={CheckCircle2} loading={actingKey === 'resolve'} onClick={() => act('resolve', () => complaintService.resolve(id, 'Marked resolved.'))}>
              Mark resolved
            </Button>
          )}
          {isStaff && ['reported', 'assigned', 'in_progress', 'resolved', 'user_verified'].includes(complaint.status) && (
            <Button size="sm" variant="secondary" icon={XCircle} loading={actingKey === 'close'} onClick={() => act('close', () => complaintService.close(id, 'Closed by staff.'))}>
              Close
            </Button>
          )}
          {isReporter && complaint.status === 'resolved' && (
            <>
              <Button size="sm" icon={ThumbsUp} loading={actingKey === 'verify'} onClick={() => act('verify', () => complaintService.verify(id))}>
                Confirm it's fixed
              </Button>
              <Button size="sm" variant="secondary" icon={RotateCcw} loading={actingKey === 'reopen'} onClick={() => act('reopen', () => complaintService.reopen(id, 'Not actually fixed.'))}>
                Not fixed — reopen
              </Button>
            </>
          )}
        </div>
      </Card>

      <Card>
        <h2 className="text-sm font-semibold text-primary">Timeline</h2>
        {complaint.updates.length === 0 ? (
          <p className="mt-3 text-sm text-muted-token">No updates yet.</p>
        ) : (
          <ol className="mt-4 space-y-4">
            {complaint.updates.map((u) => (
              <li key={u.id} className="flex gap-3">
                <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand-500" />
                <div>
                  <p className="text-sm text-secondary">
                    <span className="font-medium text-primary">{u.actor_name || 'System'}</span>{' '}
                    moved this from <Badge tone="neutral">{COMPLAINT_STATUS_LABELS[u.old_status] || u.old_status}</Badge>{' '}
                    to <Badge tone={COMPLAINT_STATUS_TONE[u.new_status]}>{COMPLAINT_STATUS_LABELS[u.new_status] || u.new_status}</Badge>
                  </p>
                  {u.note && <p className="mt-1 text-xs text-muted-token">"{u.note}"</p>}
                  <p className="mt-1 text-xs text-muted-token">{new Date(u.created_at).toLocaleString()}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  )
}
