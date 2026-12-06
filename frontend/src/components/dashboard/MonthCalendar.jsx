import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/utils/cn'

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Month grid (weeks start Monday). `events` need starts_at/ends_at/title; multi-day events show on every day. */
export default function MonthCalendar({ year, month, events, selected, onSelect, onNavigate }) {
  const first = new Date(year, month, 1)
  const lead = (first.getDay() + 6) % 7
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)]
  while (cells.length % 7) cells.push(null)
  const today = new Date()

  const onDay = (d) => {
    const start = new Date(year, month, d, 0, 0, 0), end = new Date(year, month, d, 23, 59, 59)
    return events.filter((e) => new Date(e.starts_at) <= end && new Date(e.ends_at) >= start)
  }

  return (
    <div className="surface-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <button className="rounded-lg p-1.5 text-secondary hover:bg-[var(--bg-surface-hover)]" onClick={() => onNavigate(-1)} aria-label="Previous month"><ChevronLeft className="h-4 w-4" /></button>
        <p className="text-sm font-semibold text-primary">{first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</p>
        <button className="rounded-lg p-1.5 text-secondary hover:bg-[var(--bg-surface-hover)]" onClick={() => onNavigate(1)} aria-label="Next month"><ChevronRight className="h-4 w-4" /></button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-muted-token">{DOW.map((d) => <div key={d}>{d}</div>)}</div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (!d) return <div key={`b${i}`} />
          const evs = onDay(d)
          const isToday = today.getFullYear() === year && today.getMonth() === month && today.getDate() === d
          const isSel = selected === d
          return (
            <button
              key={d}
              onClick={() => onSelect(isSel ? null : d)}
              aria-label={`${d} ${first.toLocaleDateString(undefined, { month: 'long' })}, ${evs.length} event${evs.length === 1 ? '' : 's'}`}
              aria-pressed={isSel}
              className={cn('flex min-h-[3.5rem] flex-col items-center rounded-lg border p-1 text-xs transition-colors',
                isSel ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/30' : 'border-transparent hover:bg-[var(--bg-surface-hover)]',
                isToday && 'ring-1 ring-brand-500/60')}
            >
              <span className={cn('font-medium', isToday ? 'text-brand-600' : 'text-secondary')}>{d}</span>
              {evs.length > 0 && (
                <span className="mt-1 flex flex-wrap justify-center gap-0.5">
                  {evs.slice(0, 3).map((e) => <span key={e.id} className={cn('h-1.5 w-1.5 rounded-full', e.status === 'cancelled' ? 'bg-red-400' : 'bg-brand-500')} />)}
                  {evs.length > 3 && <span className="text-[9px] text-muted-token">+{evs.length - 3}</span>}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
