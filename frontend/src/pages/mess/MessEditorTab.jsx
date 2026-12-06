import { useCallback, useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Select from '@/components/ui/Select'
import Skeleton from '@/components/ui/Skeleton'
import { messService, MEALS, WEEKDAYS } from '@/services/messService'
import { campusService, unwrapList } from '@/services/campusService'
import { parseApiError } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import { useToast } from '@/hooks/useToast'

export default function MessEditorTab({ onSaved }) {
  const college = useAuthStore((s) => s.user?.profile?.college)
  const [hostels, setHostels] = useState([])
  const [scope, setScope] = useState('')
  const [cells, setCells] = useState(null)
  const [timings, setTimings] = useState({})
  const [busy, setBusy] = useState(false)
  const toast = useToast()

  useEffect(() => { if (college) campusService.listHostels(college).then((r) => setHostels(unwrapList(r.data))).catch(() => {}) }, [college])

  const load = useCallback(() => {
    messService.getEditor(scope).then((r) => {
      setCells(Object.fromEntries(r.data.menu.map((m) => [`${m.weekday}-${m.meal}`, m.items])))
      setTimings(Object.fromEntries(r.data.timings.map((t) => [t.meal, { start: t.start_time, end: t.end_time }])))
    }).catch(() => setCells({}))
  }, [scope])
  useEffect(load, [load])

  async function save() {
    setBusy(true)
    try {
      const menu = WEEKDAYS.flatMap((_, wd) => MEALS.map(([meal]) => ({ weekday: wd, meal, items: cells[`${wd}-${meal}`] || '' })))
      const times = MEALS.filter(([m]) => timings[m]?.start && timings[m]?.end).map(([m]) => ({ meal: m, start_time: timings[m].start, end_time: timings[m].end }))
      await messService.saveEditor({ hostel: scope ? Number(scope) : null, menu, timings: times })
      toast.success('Menu saved.')
      onSaved()
    } catch (e) { toast.error(parseApiError(e).message) } finally { setBusy(false) }
  }

  return (
    <div className="space-y-6">
      <Card className="flex flex-wrap items-end justify-between gap-4">
        <Select label="Editing menu for" value={scope} onChange={(e) => { setCells(null); setScope(e.target.value) }} className="w-64">
          <option value="">All hostels (default)</option>
          {hostels.map((h) => <option key={h.id} value={h.id}>{h.name} only</option>)}
        </Select>
        <p className="max-w-md text-xs text-muted-token">A hostel-specific entry overrides the default for that hostel. Clear a box to remove that entry.</p>
      </Card>

      {cells === null ? <Skeleton className="h-64" /> : (
        <>
          <Card>
            <h2 className="text-sm font-semibold text-primary">Meal timings</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {MEALS.map(([m, l]) => (
                <div key={m} className="space-y-1.5">
                  <p className="text-xs font-medium text-secondary">{l}</p>
                  <div className="flex items-center gap-1.5">
                    <input type="time" aria-label={`${l} start`} className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1.5 text-sm text-primary" value={timings[m]?.start || ''} onChange={(e) => setTimings({ ...timings, [m]: { ...timings[m], start: e.target.value } })} />
                    <span className="text-xs text-muted-token">to</span>
                    <input type="time" aria-label={`${l} end`} className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1.5 text-sm text-primary" value={timings[m]?.end || ''} onChange={(e) => setTimings({ ...timings, [m]: { ...timings[m], end: e.target.value } })} />
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="overflow-x-auto">
            <h2 className="text-sm font-semibold text-primary">Weekly menu</h2>
            <p className="mt-0.5 text-xs text-muted-token">One dish per line, or separate with commas.</p>
            <div className="mt-4 min-w-[720px] space-y-3">
              {WEEKDAYS.map((day, wd) => (
                <div key={day} className="grid grid-cols-[88px_repeat(4,minmax(0,1fr))] items-start gap-2">
                  <p className="pt-2 text-xs font-medium text-secondary">{day}</p>
                  {MEALS.map(([m, l]) => (
                    <textarea key={m} rows={2} aria-label={`${day} ${l}`} placeholder={l}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1.5 text-xs text-primary placeholder:text-muted-token"
                      value={cells[`${wd}-${m}`] || ''} onChange={(e) => setCells({ ...cells, [`${wd}-${m}`]: e.target.value })} />
                  ))}
                </div>
              ))}
            </div>
          </Card>
          <Button icon={Save} loading={busy} onClick={save}>Save menu</Button>
        </>
      )}
    </div>
  )
}
