import { useCallback, useEffect, useState } from 'react'
import { Leaf, Recycle } from 'lucide-react'
import { Link } from 'react-router-dom'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import ErrorBanner from '@/components/ui/ErrorBanner'
import Skeleton from '@/components/ui/Skeleton'
import { messService, MEALS } from '@/services/messService'
import { parseApiError } from '@/services/api'
import { toLocalDate, toLocalInputValue } from '@/utils/datetime'
import { useToast } from '@/hooks/useToast'

export default function MessWasteTab({ staff }) {
  const [data, setData] = useState(null)
  const load = useCallback(() => { messService.waste().then((r) => setData(r.data)).catch(() => setData({ summary: null, recent: [] })) }, [])
  useEffect(load, [load])

  if (!data) return <Skeleton className="h-40" />
  const s = data.summary
  const maxDay = Math.max(1, ...(s?.by_day.map((d) => d.prepared) ?? [1]))

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-token">Leftover food that goes to <Link to="/mealshare" className="text-brand-600 hover:underline">MealShare</Link> is counted as rescued, not wasted. Figures cover the last {s?.days ?? 7} days.</p>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          ['Servings prepared', s?.prepared ?? 0], ['Wasted', s?.wasted ?? 0],
          ['Waste rate', s?.waste_percent != null ? `${s.waste_percent}%` : '—'], ['Rescued via MealShare', s?.rescued_via_mealshare ?? 0],
        ].map(([l, v]) => <Card key={l} className="p-4 text-center"><p className="font-display text-2xl font-bold text-primary">{v}</p><p className="mt-0.5 text-xs text-muted-token">{l}</p></Card>)}
      </div>
      {(!s || s.prepared === 0) && <Card><p className="text-sm text-muted-token">No meals have been logged yet. {staff ? 'Log one below to start tracking.' : 'Mess staff log this after each meal.'}</p></Card>}

      {s?.by_day.length > 0 && (
        <Card>
          <h2 className="text-sm font-semibold text-primary">By day</h2>
          <ul className="mt-3 space-y-2">
            {s.by_day.map((d) => (
              <li key={d.date} className="flex items-center gap-3 text-xs">
                <span className="w-20 shrink-0 text-muted-token">{new Date(d.date).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                <div className="flex h-3 flex-1 overflow-hidden rounded-full bg-[var(--bg-muted)]" title={`${d.wasted} wasted, ${d.shared} shared of ${d.prepared} prepared`}>
                  <div className="bg-red-400" style={{ width: `${(d.wasted / maxDay) * 100}%` }} />
                  <div className="bg-emerald-500" style={{ width: `${(d.shared / maxDay) * 100}%` }} />
                </div>
                <span className="w-24 shrink-0 text-right text-secondary">{d.wasted} wasted · {d.shared} shared</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {staff && <LogForm onDone={load} />}
    </div>
  )
}

function LogForm({ onDone }) {
  const [today] = useState(() => toLocalDate(new Date()))
  const [f, setF] = useState({ date: today, meal: 'lunch', prepared: '', leftover: '', note: '' })
  const [share, setShare] = useState(false)
  const [s, setS] = useState(() => ({ title: '', quantity: '', food_type: 'veg', pickup: '', until: toLocalInputValue(new Date(Date.now() + 2 * 3600e3)) }))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const toast = useToast()

  async function submit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await messService.logWaste({
        date: f.date, meal: f.meal, prepared_servings: Number(f.prepared), leftover_servings: Number(f.leftover || 0), note: f.note,
        share: share ? { title: s.title || `Extra ${f.meal}`, quantity_servings: Number(s.quantity), food_type: s.food_type, pickup_location: s.pickup, consume_before: new Date(s.until).toISOString() } : null,
      })
      toast.success(share ? 'Logged — the leftovers are now on MealShare.' : 'Logged.')
      setF({ ...f, prepared: '', leftover: '', note: '' }); setShare(false); onDone()
    } catch (err) { setError(parseApiError(err).message) } finally { setBusy(false) }
  }

  return (
    <Card>
      <h2 className="text-sm font-semibold text-primary">Log a meal</h2>
      <form onSubmit={submit} className="mt-4 space-y-4">
        <ErrorBanner>{error}</ErrorBanner>
        <div className="grid gap-4 sm:grid-cols-4">
          <Input label="Date" type="date" required value={f.date} max={today} onChange={(e) => setF({ ...f, date: e.target.value })} />
          <Select label="Meal" value={f.meal} onChange={(e) => setF({ ...f, meal: e.target.value })}>{MEALS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
          <Input label="Prepared (servings)" type="number" min={1} required value={f.prepared} onChange={(e) => setF({ ...f, prepared: e.target.value })} />
          <Input label="Left over (servings)" type="number" min={0} required value={f.leftover} onChange={(e) => setF({ ...f, leftover: e.target.value })} />
        </div>
        <label className="flex items-center gap-2 text-sm text-secondary"><input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} /><Recycle className="h-4 w-4" /> Share leftovers on MealShare so students can collect them</label>
        {share && (
          <div className="space-y-4 rounded-lg border border-[var(--border-subtle)] p-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <Input label="Listing title" placeholder={`Extra ${f.meal}`} value={s.title} onChange={(e) => setS({ ...s, title: e.target.value })} />
              <Input label="Servings to share" type="number" min={1} max={f.leftover || undefined} required value={s.quantity} onChange={(e) => setS({ ...s, quantity: e.target.value })} />
              <Select label="Food type" value={s.food_type} onChange={(e) => setS({ ...s, food_type: e.target.value })}><option value="veg">Vegetarian</option><option value="non_veg">Non-vegetarian</option></Select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Pickup location" required value={s.pickup} onChange={(e) => setS({ ...s, pickup: e.target.value })} />
              <Input label="Consume before" type="datetime-local" required value={s.until} onChange={(e) => setS({ ...s, until: e.target.value })} />
            </div>
            <p className="flex items-start gap-2 text-xs text-muted-token"><Leaf className="mt-0.5 h-3.5 w-3.5" />Only share freshly served, properly held food, and set a realistic consume-before time.</p>
          </div>
        )}
        <Button type="submit" loading={busy}>Save log</Button>
      </form>
    </Card>
  )
}
