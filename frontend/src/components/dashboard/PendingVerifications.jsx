import { useEffect, useState } from 'react'
import { ShieldCheck, Check, X } from 'lucide-react'
import SectionCard from './SectionCard'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import Button from '@/components/ui/Button'
import { api, parseApiError } from '@/services/api'
import { unwrapList } from '@/services/campusService'
import { useToast } from '@/hooks/useToast'

/**
 * Unlike the rest of the Phase 2 dashboard, this widget is real — it calls
 * the actual Phase 1 endpoints (GET /accounts/pending-verifications/,
 * POST /accounts/verify/<id>/) since that RBAC workflow already exists
 * and works end to end.
 */
export default function PendingVerifications() {
  const [rows, setRows] = useState(null)
  const [actingId, setActingId] = useState(null)
  const toast = useToast()

  async function load() {
    try {
      const { data } = await api.get('/accounts/pending-verifications/')
      setRows(unwrapList(data))
    } catch (error) {
      toast.error(parseApiError(error).message)
      setRows([])
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function decide(id, action) {
    setActingId(id)
    try {
      await api.post(`/accounts/verify/${id}/`, { action })
      toast.success(`Account ${action === 'approve' ? 'approved' : 'rejected'}.`)
      setRows((prev) => prev.filter((r) => r.id !== id))
    } catch (error) {
      toast.error(parseApiError(error).message)
    } finally {
      setActingId(null)
    }
  }

  return (
    <SectionCard title="Pending Verifications">
      {rows === null && (
        <div className="space-y-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      )}

      {rows?.length === 0 && (
        <EmptyState icon={ShieldCheck} title="All caught up" description="No staff accounts are waiting for verification." />
      )}

      {rows && rows.length > 0 && (
        <ul className="divide-y divide-[var(--border-subtle)]">
          {rows.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div>
                <p className="text-sm font-medium text-primary">{row.full_name}</p>
                <p className="text-xs text-muted-token">{row.email} · {row.role_display} · {row.college_name}</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" icon={X} loading={actingId === row.id} onClick={() => decide(row.id, 'reject')}>
                  Reject
                </Button>
                <Button size="sm" icon={Check} loading={actingId === row.id} onClick={() => decide(row.id, 'approve')}>
                  Approve
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  )
}
