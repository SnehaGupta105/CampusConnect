import { useCallback, useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Send, CalendarClock } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import ErrorBanner from '@/components/ui/ErrorBanner'
import EmptyState from '@/components/ui/EmptyState'
import Skeleton from '@/components/ui/Skeleton'
import DecisionPanel from '@/components/dashboard/DecisionPanel'
import { hostelService, LEAVE_TYPES, REQUEST_STATUS_LABELS, REQUEST_STATUS_TONE } from '@/services/hostelService'
import { unwrapList } from '@/services/campusService'
import { parseApiError } from '@/services/api'
import { useToast } from '@/hooks/useToast'
import { formatRange, toLocalInputValue } from '@/utils/datetime'

export default function HostelLeaveTab({ staff }) {
  const [rows, setRows] = useState(null)
  const [filter, setFilter] = useState(staff ? 'pending' : '')
  const [error, setError] = useState('')
  const toast = useToast()
  // Defaults computed once on mount (not every render): leaving in 1h, back in 6h.
  const [defaults] = useState(() => ({
    leave_type: 'outing', from_at: toLocalInputValue(new Date(Date.now() + 3600e3)), to_at: toLocalInputValue(new Date(Date.now() + 6 * 3600e3)), destination: '', reason: '',
  }))
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({ defaultValues: defaults })

  const load = useCallback(() => {
    hostelService.listLeave(filter ? { status: filter } : {}).then((r) => setRows(unwrapList(r.data))).catch(() => setRows([]))
  }, [filter])
  useEffect(load, [load])

  async function onSubmit(v) {
    setError('')
    try {
      await hostelService.createLeave({ ...v, from_at: new Date(v.from_at).toISOString(), to_at: new Date(v.to_at).toISOString() })
      toast.success('Request sent to the warden.')
      reset({ ...v, destination: '', reason: '' })
      load()
    } catch (e) { setError(parseApiError(e).message) }
  }

  async function act(fn, ok) {
    try { await fn(); toast.success(ok); load() } catch (e) { toast.error(parseApiError(e).message) }
  }

  return (
    <div className="space-y-6">
      {!staff && (
        <Card>
          <h2 className="text-sm font-semibold text-primary">Request leave or an outing</h2>
          <div className="mt-4 space-y-4">
            <ErrorBanner>{error}</ErrorBanner>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <Select label="Type" {...register('leave_type')}>{LEAVE_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
                <Input label="Leaving" type="datetime-local" required {...register('from_at', { required: true })} />
                <Input label="Returning" type="datetime-local" required {...register('to_at', { required: true })} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Destination" required error={errors.destination?.message} {...register('destination', { required: 'Where are you going?' })} />
                <Input label="Reason" required error={errors.reason?.message} {...register('reason', { required: 'Add a reason' })} />
              </div>
              <Button type="submit" icon={Send} loading={isSubmitting}>Send request</Button>
            </form>
          </div>
        </Card>
      )}

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-primary">{staff ? 'Leave requests' : 'My requests'}</h2>
          <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="w-40" aria-label="Filter by status">
            <option value="">All</option>
            {['pending', 'approved', 'rejected', 'cancelled'].map((s) => <option key={s} value={s}>{REQUEST_STATUS_LABELS[s]}</option>)}
          </Select>
        </div>
        {rows === null && <Skeleton className="h-20" />}
        {rows?.length === 0 && <Card><EmptyState icon={CalendarClock} title="No requests" description={staff ? 'Nothing matches this filter.' : "Leave requests you send will show up here."} /></Card>}
        {rows?.map((l) => (
          <Card key={l.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-primary">{staff && !l.mine ? `${l.student_name}${l.room_number ? ` · Room ${l.room_number}` : ''} — ` : ''}{l.type_label}</p>
                <p className="mt-0.5 text-xs text-muted-token">{formatRange(l.from_at, l.to_at)}</p>
                <p className="mt-1 text-sm text-secondary">{l.destination} — {l.reason}</p>
                {l.decision_note && <p className="mt-1 text-xs text-muted-token">Warden{l.decided_by_name ? ` (${l.decided_by_name})` : ''}: “{l.decision_note}”</p>}
              </div>
              <Badge tone={REQUEST_STATUS_TONE[l.status]}>{REQUEST_STATUS_LABELS[l.status]}</Badge>
            </div>
            {!staff && l.mine && ['pending', 'approved'].includes(l.status) && new Date(l.from_at) > new Date() && (
              <Button size="sm" variant="secondary" className="mt-3" onClick={() => act(() => hostelService.cancelLeave(l.id), 'Request cancelled.')}>Cancel request</Button>
            )}
            {staff && l.status === 'pending' && (
              <DecisionPanel placeholder="Note to the student (required when rejecting)"
                actions={[{ key: 'reject', label: 'Reject', requireNote: true }, { key: 'approve', label: 'Approve', variant: 'primary' }]}
                onDecide={(key, note) => act(() => hostelService.decideLeave(l.id, key === 'approve', note), key === 'approve' ? 'Approved.' : 'Rejected.')} />
            )}
          </Card>
        ))}
      </div>
    </div>
  )
}
