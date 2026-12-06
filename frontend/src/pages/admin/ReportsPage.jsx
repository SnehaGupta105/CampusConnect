import { useState } from 'react'
import { Download, FileSpreadsheet } from 'lucide-react'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import { adminService, REPORTS } from '@/services/adminService'
import { parseApiError } from '@/services/api'
import { useToast } from '@/hooks/useToast'

export default function ReportsPage() {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [busy, setBusy] = useState(null)
  const toast = useToast()

  async function download(kind) {
    setBusy(kind)
    try {
      const params = {}
      if (from) params.from = from
      if (to) params.to = to
      const name = await adminService.downloadReport(kind, params)
      toast.success(`Downloaded ${name}`)
    } catch (e) { toast.error(parseApiError(e).message) } finally { setBusy(null) }
  }

  return (
    <div className="space-y-6">
      <Card className="flex flex-wrap items-end gap-4">
        <Input label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} min={from || undefined} />
        <p className="max-w-md text-xs text-muted-token">Leave blank for everything. Dates filter by when each record was created. Every export is recorded in the audit log. Cells that start with <code>= + - @</code> are prefixed with an apostrophe so spreadsheets can't run them as formulas.</p>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        {REPORTS.map(([kind, title, desc]) => (
          <Card key={kind} className="flex items-start justify-between gap-4">
            <div className="flex gap-3">
              <FileSpreadsheet className="mt-0.5 h-5 w-5 shrink-0 text-brand-500" />
              <div><p className="text-sm font-semibold text-primary">{title}</p><p className="mt-0.5 text-xs text-muted-token">{desc}</p></div>
            </div>
            <Button size="sm" variant="secondary" icon={Download} loading={busy === kind} onClick={() => download(kind)}>CSV</Button>
          </Card>
        ))}
      </div>
    </div>
  )
}
