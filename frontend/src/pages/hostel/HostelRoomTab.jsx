import { useCallback, useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Send, DoorOpen } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import ErrorBanner from '@/components/ui/ErrorBanner'
import EmptyState from '@/components/ui/EmptyState'
import Skeleton from '@/components/ui/Skeleton'
import DecisionPanel from '@/components/dashboard/DecisionPanel'
import { hostelService, ROOM_REQUEST_TYPES, REQUEST_STATUS_LABELS, REQUEST_STATUS_TONE } from '@/services/hostelService'
import { unwrapList } from '@/services/campusService'
import { parseApiError } from '@/services/api'
import { useToast } from '@/hooks/useToast'

export default function HostelRoomTab({ staff }) {
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const toast = useToast()
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({ defaultValues: { request_type: 'key', description: '' } })

  const load = useCallback(() => {
    hostelService.listRoomRequests().then((r) => setRows(unwrapList(r.data))).catch(() => setRows([]))
  }, [])
  useEffect(load, [load])

  async function onSubmit(v) {
    setError('')
    try { await hostelService.createRoomRequest(v); toast.success('Request sent.'); reset({ request_type: v.request_type, description: '' }); load() }
    catch (e) { setError(parseApiError(e).message) }
  }
  async function decide(id, status, note, ok) {
    try { await hostelService.decideRoomRequest(id, status, note); toast.success(ok); load() } catch (e) { toast.error(parseApiError(e).message) }
  }

  return (
    <div className="space-y-6">
      {!staff && (
        <Card>
          <h2 className="text-sm font-semibold text-primary">New room request</h2>
          <p className="mt-0.5 text-xs text-muted-token">For maintenance problems (leaks, power, Wi-Fi) use “Report a maintenance issue” on the Overview tab instead.</p>
          <div className="mt-4 space-y-4">
            <ErrorBanner>{error}</ErrorBanner>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <Select label="Request type" {...register('request_type')}>{ROOM_REQUEST_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
              <Textarea label="What do you need?" required rows={3} error={errors.description?.message}
                {...register('description', { required: 'Describe your request', minLength: { value: 10, message: 'Add a little more detail' } })} />
              <Button type="submit" icon={Send} loading={isSubmitting}>Send request</Button>
            </form>
          </div>
        </Card>
      )}

      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-primary">{staff ? 'Room requests' : 'My requests'}</h2>
        {rows === null && <Skeleton className="h-20" />}
        {rows?.length === 0 && <Card><EmptyState icon={DoorOpen} title="No room requests" description="Requests will appear here." /></Card>}
        {rows?.map((r) => (
          <Card key={r.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-primary">{staff && !r.mine ? `${r.student_name}${r.room_number ? ` · Room ${r.room_number}` : ''} — ` : ''}{r.type_label}</p>
                <p className="mt-1 text-sm text-secondary">{r.description}</p>
                {r.response && <p className="mt-1 text-xs text-muted-token">Response: “{r.response}”</p>}
              </div>
              <Badge tone={REQUEST_STATUS_TONE[r.status]}>{REQUEST_STATUS_LABELS[r.status]}</Badge>
            </div>
            {staff && r.status === 'pending' && (
              <DecisionPanel placeholder="Response (required when rejecting)"
                actions={[{ key: 'rejected', label: 'Reject', requireNote: true }, { key: 'approved', label: 'Approve', variant: 'primary' }]}
                onDecide={(key, note) => decide(r.id, key, note, key === 'approved' ? 'Approved.' : 'Rejected.')} />
            )}
            {staff && r.status === 'approved' && (
              <DecisionPanel placeholder="Completion note (optional)" actions={[{ key: 'completed', label: 'Mark completed', variant: 'primary' }]}
                onDecide={(key, note) => decide(r.id, key, note, 'Marked completed.')} />
            )}
          </Card>
        ))}
      </div>
    </div>
  )
}
