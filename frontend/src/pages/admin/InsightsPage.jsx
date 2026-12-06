import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Info, Lightbulb } from 'lucide-react'
import Card from '@/components/ui/Card'
import Select from '@/components/ui/Select'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import { aiService } from '@/services/aiService'
import { parseApiError } from '@/services/api'
import { cn } from '@/utils/cn'

const SEVERITY = {
  warn: { icon: AlertTriangle, cls: 'border-amber-300 bg-amber-50/70 text-amber-900 dark:border-amber-900/50 dark:bg-amber-900/10 dark:text-amber-200', label: 'Needs attention' },
  good: { icon: CheckCircle2, cls: 'border-emerald-300 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-900/10 dark:text-emerald-200', label: 'Going well' },
  info: { icon: Info, cls: 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-primary', label: 'Good to know' },
}
const SECTION_LABELS = { complaints: 'Campus Fix', lost_found: 'ReConnect', donations: 'Donation Hub', food: 'Food & Mess', queues: 'Digital Queue', blood: 'Blood Connect', events: 'Events', general: 'General' }

function Bars({ rows, labelKey, valueKey, suffix = '' }) {
  const max = Math.max(1, ...rows.map((r) => r[valueKey]))
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r[labelKey]} className="flex items-center gap-3 text-xs">
          <span className="w-32 shrink-0 truncate text-secondary">{r[labelKey]}</span>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-muted)]"><div className="h-full rounded-full bg-brand-500" style={{ width: `${(r[valueKey] / max) * 100}%` }} /></div>
          <span className="w-12 shrink-0 text-right text-muted-token">{r[valueKey]}{suffix}</span>
        </li>
      ))}
    </ul>
  )
}

export default function InsightsPage() {
  const [days, setDays] = useState(30)
  const [state, setState] = useState({ days: null, data: null, error: '' })

  useEffect(() => {
    let cancelled = false
    aiService.insights(days)
      .then((r) => !cancelled && setState({ days, data: r.data, error: '' }))
      .catch((e) => !cancelled && setState({ days, data: null, error: parseApiError(e).message }))
    return () => { cancelled = true }
  }, [days])

  const cur = state.days === days ? state : null
  const d = cur?.data
  const sec = d?.sections

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-xl font-bold text-primary"><Lightbulb className="h-5 w-5 text-brand-500" /> Campus insights</h1>
          <p className="mt-1 text-sm text-muted-token">Plain-language findings generated from your own data. The numbers are exact; the wording is templated.</p>
        </div>
        <Select aria-label="Period" value={days} onChange={(e) => setDays(Number(e.target.value))} className="w-44">
          <option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option>
        </Select>
      </div>

      {!cur && <div className="space-y-3"><Skeleton className="h-16" /><Skeleton className="h-16" /><Skeleton className="h-16" /></div>}
      {cur?.error && <Card><p className="text-sm text-red-600">{cur.error}</p></Card>}

      {d && (
        <>
          <div className="space-y-3">
            {d.insights.map((i, idx) => {
              const S = SEVERITY[i.severity] || SEVERITY.info
              return (
                <div key={idx} className={cn('flex items-start gap-3 rounded-xl border p-4', S.cls)}>
                  <S.icon className="mt-0.5 h-5 w-5 shrink-0" aria-label={S.label} />
                  <div>
                    <p className="text-sm font-medium">{i.text}</p>
                    <p className="mt-0.5 text-[11px] uppercase tracking-wide opacity-60">{SECTION_LABELS[i.section] || i.section}</p>
                  </div>
                </div>
              )
            })}
          </div>

          {sec && (sec.complaints.total > 0 || sec.queues.length > 0 || sec.food.by_meal.length > 0) && (
            <div className="grid gap-6 md:grid-cols-2">
              {sec.complaints.by_category.length > 0 && (
                <Card><h2 className="mb-3 text-sm font-semibold text-primary">Complaints by category</h2><Bars rows={sec.complaints.by_category} labelKey="label" valueKey="count" /></Card>
              )}
              {sec.complaints.top_locations.length > 0 && (
                <Card><h2 className="mb-3 text-sm font-semibold text-primary">Where complaints come from</h2><Bars rows={sec.complaints.top_locations} labelKey="place" valueKey="count" /></Card>
              )}
              {sec.queues.length > 0 && (
                <Card><h2 className="mb-3 text-sm font-semibold text-primary">Queues this week</h2>
                  <table className="w-full text-xs"><thead><tr className="text-left text-muted-token"><th className="pb-2 font-medium">Office</th><th className="pb-2 font-medium">Tokens</th><th className="pb-2 font-medium">Peak</th><th className="pb-2 font-medium">Avg wait</th></tr></thead>
                    <tbody>{sec.queues.map((q) => <tr key={q.service} className="border-t border-[var(--border-subtle)]"><td className="py-2 text-secondary">{q.service}</td><td>{q.tokens}</td><td>{q.peak_label}</td><td>{q.avg_wait_minutes != null ? `${q.avg_wait_minutes} min` : '—'}</td></tr>)}</tbody></table>
                </Card>
              )}
              {sec.food.by_meal.length > 0 && (
                <Card><h2 className="mb-3 text-sm font-semibold text-primary">Mess food waste by meal</h2><Bars rows={sec.food.by_meal.map((m) => ({ ...m, label: m.meal }))} labelKey="label" valueKey="waste_percent" suffix="%" /></Card>
              )}
            </div>
          )}
          {d.insights.length === 1 && d.insights[0].section === 'general' && (
            <Card><EmptyState icon={Lightbulb} title="Not enough activity yet" description="Insights appear as people use Campus Fix, queues, donations and the other modules." /></Card>
          )}
        </>
      )}
    </div>
  )
}
