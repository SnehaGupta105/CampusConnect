import { useCallback, useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import DecisionPanel from '@/components/dashboard/DecisionPanel'
import { adminService } from '@/services/adminService'
import { unwrapList } from '@/services/campusService'
import { parseApiError } from '@/services/api'
import { useToast } from '@/hooks/useToast'

export default function VerificationsPage() {
  const [rows, setRows] = useState(null)
  const toast = useToast()
  const load = useCallback(() => { adminService.pendingVerifications().then((r) => setRows(unwrapList(r.data))).catch(() => setRows([])) }, [])
  useEffect(load, [load])

  async function decide(row, key, note) {
    try {
      await adminService.decideVerification(row.id, key, note)
      toast.success(key === 'approve' ? `${row.full_name} approved.` : `${row.full_name} rejected.`)
      setRows((prev) => prev.filter((r) => r.id !== row.id))
    } catch (e) { toast.error(parseApiError(e).message) }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-token">Faculty and staff accounts can't sign in until you approve them. Applicants see an in-app notification with the outcome.</p>
      {rows === null && <Skeleton className="h-24" />}
      {rows?.length === 0 && <Card><EmptyState icon={ShieldCheck} title="All caught up" description="No accounts are waiting for verification." /></Card>}
      {rows?.map((r) => (
        <Card key={r.id}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-primary">{r.full_name}</p>
              <p className="mt-0.5 text-xs text-muted-token">{r.email} · {r.phone} · ID {r.id_number}</p>
              <p className="mt-0.5 text-xs text-muted-token">Applied {new Date(r.created_at).toLocaleDateString()}</p>
            </div>
            <Badge tone="warning">{r.role_display}</Badge>
          </div>
          <DecisionPanel placeholder="Reason (required when rejecting)"
            actions={[{ key: 'reject', label: 'Reject', requireNote: true }, { key: 'approve', label: 'Approve', variant: 'primary' }]}
            onDecide={(key, note) => decide(r, key, note)} />
        </Card>
      ))}
    </div>
  )
}
