import { useEffect, useState } from 'react'
import { Search, UserX, UserCheck } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import { adminService } from '@/services/adminService'
import { parseApiError } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import { useToast } from '@/hooks/useToast'

const ROLES = [['', 'All roles'], ['student', 'Student'], ['faculty', 'Faculty'], ['tp_cell', 'T&P Cell'], ['account_office', 'Account Office'], ['hostel_staff', 'Hostel Staff'], ['mess_staff', 'Mess Staff'], ['maintenance_staff', 'Maintenance Staff'], ['admin', 'Admin']]
const VERIFY_TONE = { approved: 'success', pending: 'warning', rejected: 'danger', not_required: 'neutral' }

export default function UsersPage() {
  const me = useAuthStore((s) => s.user?.email)
  const [f, setF] = useState({ search: '', role: '', status: '', active: '' })
  const [debounced, setDebounced] = useState(f)
  const [page, setPage] = useState(1)
  const [state, setState] = useState({ key: '', data: null })
  const [confirming, setConfirming] = useState(null) // user id
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(null)
  const toast = useToast()

  useEffect(() => { const t = setTimeout(() => { setDebounced(f); setPage(1) }, 300); return () => clearTimeout(t) }, [f])
  const params = { page, ...Object.fromEntries(Object.entries(debounced).filter(([, v]) => v)) }
  const key = JSON.stringify(params)

  function load() {
    adminService.users(params).then((r) => setState({ key, data: r.data })).catch(() => setState({ key, data: { count: 0, results: [] } }))
  }
  useEffect(load, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  const data = state.key === key ? state.data : null

  async function act(u, activate) {
    setBusy(u.user_id)
    try {
      await (activate ? adminService.reactivateUser(u.user_id) : adminService.deactivateUser(u.user_id, reason))
      toast.success(activate ? `${u.full_name} can sign in again.` : `${u.full_name} was deactivated and signed out.`)
      setConfirming(null); setReason(''); load()
    } catch (e) { toast.error(parseApiError(e).message) } finally { setBusy(null) }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-token" />
          <Input aria-label="Search users" className="pl-9" placeholder="Name, email or ID…" value={f.search} onChange={(e) => setF({ ...f, search: e.target.value })} />
        </div>
        <Select aria-label="Role" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} className="w-44">{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
        <Select aria-label="Verification" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} className="w-40">
          <option value="">Any verification</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="not_required">Not required</option>
        </Select>
        <Select aria-label="Account status" value={f.active} onChange={(e) => setF({ ...f, active: e.target.value })} className="w-36">
          <option value="">Any status</option><option value="1">Active</option><option value="0">Deactivated</option>
        </Select>
      </div>

      {data === null && <Skeleton className="h-64" />}
      {data?.results.length === 0 && <Card><EmptyState icon={Search} title="No users match" description="Try different filters." /></Card>}

      {data && data.results.length > 0 && (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead><tr className="border-b border-[var(--border-subtle)] text-xs uppercase tracking-wide text-muted-token">
              <th className="px-4 py-3 font-medium">Person</th><th className="px-4 py-3 font-medium">Role</th><th className="px-4 py-3 font-medium">Verification</th><th className="px-4 py-3 font-medium">Last sign-in</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3" />
            </tr></thead>
            <tbody>
              {data.results.map((u) => (
                <tr key={u.id} className="border-b border-[var(--border-subtle)] align-top last:border-0">
                  <td className="px-4 py-3"><p className="font-medium text-primary">{u.full_name}</p><p className="text-xs text-muted-token">{u.email} · {u.id_number}</p></td>
                  <td className="px-4 py-3 text-secondary">{u.role_display}{u.department_name ? <span className="block text-xs text-muted-token">{u.department_name}</span> : null}</td>
                  <td className="px-4 py-3"><Badge tone={VERIFY_TONE[u.verification_status]}>{u.verification_status.replace('_', ' ')}</Badge></td>
                  <td className="px-4 py-3 text-xs text-muted-token">{u.last_login ? new Date(u.last_login).toLocaleDateString() : 'Never'}</td>
                  <td className="px-4 py-3"><Badge tone={u.is_active ? 'success' : 'danger'}>{u.is_active ? 'Active' : 'Deactivated'}</Badge></td>
                  <td className="px-4 py-3 text-right">
                    {u.email === me ? <span className="text-xs text-muted-token">You</span> : confirming === u.user_id ? (
                      <div className="flex flex-col items-end gap-2">
                        <Input aria-label="Reason" placeholder="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} className="w-48" />
                        <div className="flex gap-2"><Button size="sm" variant="secondary" onClick={() => { setConfirming(null); setReason('') }}>Cancel</Button><Button size="sm" variant="danger" loading={busy === u.user_id} onClick={() => act(u, false)}>Confirm deactivate</Button></div>
                      </div>
                    ) : u.is_active
                      ? <Button size="sm" variant="secondary" icon={UserX} onClick={() => setConfirming(u.user_id)}>Deactivate</Button>
                      : <Button size="sm" variant="secondary" icon={UserCheck} loading={busy === u.user_id} onClick={() => act(u, true)}>Reactivate</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {data && data.count > 20 && (
        <div className="flex items-center justify-between text-sm text-muted-token">
          <span>{data.count} people</span>
          <div className="flex gap-2"><Button size="sm" variant="secondary" disabled={!data.previous} onClick={() => setPage((p) => p - 1)}>Previous</Button><Button size="sm" variant="secondary" disabled={!data.next} onClick={() => setPage((p) => p + 1)}>Next</Button></div>
        </div>
      )}
    </div>
  )
}
