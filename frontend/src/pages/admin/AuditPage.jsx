import { useEffect, useState } from 'react'
import { ScrollText } from 'lucide-react'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import { adminService } from '@/services/adminService'

const pretty = (a) => a.replace(/_/g, ' ')

export default function AuditPage() {
  const [f, setF] = useState({ action: '', q: '', from: '', to: '' })
  const [debounced, setDebounced] = useState(f)
  const [page, setPage] = useState(1)
  const [state, setState] = useState({ key: '', data: null })

  useEffect(() => { const t = setTimeout(() => { setDebounced(f); setPage(1) }, 300); return () => clearTimeout(t) }, [f])
  const params = { page, ...Object.fromEntries(Object.entries(debounced).filter(([, v]) => v)) }
  const key = JSON.stringify(params)
  useEffect(() => {
    let cancelled = false
    adminService.auditLogs(params).then((r) => !cancelled && setState({ key, data: r.data })).catch(() => !cancelled && setState({ key, data: { count: 0, results: [] } }))
    return () => { cancelled = true }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  const data = state.key === key ? state.data : null

  return (
    <div className="space-y-5">
      <Card className="grid gap-4 sm:grid-cols-4">
        <Input label="Action" placeholder="e.g. deactivated" value={f.action} onChange={(e) => setF({ ...f, action: e.target.value })} />
        <Input label="Person or target" placeholder="name or email" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <Input label="From" type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
        <Input label="To" type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
      </Card>
      {data === null && <Skeleton className="h-48" />}
      {data?.results.length === 0 && <Card><EmptyState icon={ScrollText} title="No matching entries" description="Admin actions, verifications and exports are recorded here." /></Card>}
      {data && data.results.length > 0 && (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead><tr className="border-b border-[var(--border-subtle)] text-xs uppercase tracking-wide text-muted-token"><th className="px-4 py-3 font-medium">When</th><th className="px-4 py-3 font-medium">Who</th><th className="px-4 py-3 font-medium">Action</th><th className="px-4 py-3 font-medium">Target</th><th className="px-4 py-3 font-medium">Details</th></tr></thead>
            <tbody>
              {data.results.map((a) => (
                <tr key={a.id} className="border-b border-[var(--border-subtle)] align-top last:border-0">
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-token">{new Date(a.created_at).toLocaleString()}</td>
                  <td className="px-4 py-3 text-secondary">{a.actor_name || a.actor_email || '—'}</td>
                  <td className="px-4 py-3 font-medium capitalize text-primary">{pretty(a.action)}</td>
                  <td className="px-4 py-3 text-secondary">{a.target_description || '—'}</td>
                  <td className="max-w-xs truncate px-4 py-3 text-xs text-muted-token" title={JSON.stringify(a.metadata)}>{Object.entries(a.metadata || {}).filter(([, v]) => v !== null && v !== '').map(([k, v]) => `${k}: ${v}`).join(' · ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {data && data.count > 20 && (
        <div className="flex items-center justify-between text-sm text-muted-token"><span>{data.count} entries</span>
          <div className="flex gap-2"><Button size="sm" variant="secondary" disabled={!data.previous} onClick={() => setPage((p) => p - 1)}>Previous</Button><Button size="sm" variant="secondary" disabled={!data.next} onClick={() => setPage((p) => p + 1)}>Next</Button></div>
        </div>
      )}
    </div>
  )
}
