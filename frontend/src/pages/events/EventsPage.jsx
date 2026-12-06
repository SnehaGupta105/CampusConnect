import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, CalendarDays, List, MapPin, Users } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Select from '@/components/ui/Select'
import Tabs from '@/components/ui/Tabs'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import MonthCalendar from '@/components/dashboard/MonthCalendar'
import { eventService, EVENT_TYPES, EVENT_TYPE_TONE } from '@/services/eventService'
import { unwrapList } from '@/services/campusService'
import { formatRange, toLocalDate } from '@/utils/datetime'

export default function EventsPage() {
  const [view, setView] = useState('list')
  const [scope, setScope] = useState('upcoming')
  const [type, setType] = useState('')
  const [canOrganise, setCanOrganise] = useState(false)
  const now = new Date()
  const [cursor, setCursor] = useState({ y: now.getFullYear(), m: now.getMonth() })
  const [day, setDay] = useState(null)
  const [data, setData] = useState({ key: '', rows: null })

  useEffect(() => { eventService.organiserTypes().then((r) => setCanOrganise(r.data.length > 0)).catch(() => {}) }, [])

  const params = useMemo(() => {
    const p = {}
    if (type) p.type = type
    if (view === 'calendar') {
      p.scope = 'all'
      p.from = toLocalDate(new Date(cursor.y, cursor.m, 1))
      p.to = toLocalDate(new Date(cursor.y, cursor.m + 1, 0))
    } else if (scope === 'mine') {
      p.registered = 1
    } else {
      p.scope = scope
    }
    return p
  }, [view, scope, type, cursor])
  const key = JSON.stringify(params)

  useEffect(() => {
    let cancelled = false
    eventService.list(params)
      .then((r) => !cancelled && setData({ key, rows: unwrapList(r.data) }))
      .catch(() => !cancelled && setData({ key, rows: [] }))
    return () => { cancelled = true }
  }, [params, key])

  const rows = data.key === key ? data.rows : null
  const dayEvents = useMemo(() => {
    if (!rows || day == null) return rows
    const s = new Date(cursor.y, cursor.m, day, 0, 0, 0), e = new Date(cursor.y, cursor.m, day, 23, 59, 59)
    return rows.filter((ev) => new Date(ev.starts_at) <= e && new Date(ev.ends_at) >= s)
  }, [rows, day, cursor])

  function navigate(delta) {
    setDay(null)
    setCursor(({ y, m }) => { const d = new Date(y, m + delta, 1); return { y: d.getFullYear(), m: d.getMonth() } })
  }

  const list = view === 'calendar' ? dayEvents : rows

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-primary">Events</h1>
          <p className="mt-1 text-sm text-muted-token">Workshops, seminars, hackathons, placement drives and club activities.</p>
        </div>
        {canOrganise && <Button as={Link} to="/events/new" icon={Plus}>Organise an event</Button>}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-1 rounded-lg bg-[var(--bg-muted)] p-1" role="group" aria-label="View">
          {[['list', List, 'List'], ['calendar', CalendarDays, 'Calendar']].map(([k, Icon, l]) => (
            <button key={k} onClick={() => { setView(k); setDay(null) }} aria-pressed={view === k}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${view === k ? 'bg-[var(--bg-surface)] text-primary shadow-sm' : 'text-muted-token'}`}>
              <Icon className="h-4 w-4" />{l}
            </button>
          ))}
        </div>
        <Select value={type} onChange={(e) => setType(e.target.value)} className="w-48">
          <option value="">All types</option>
          {EVENT_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
      </div>

      {view === 'list' && (
        <Tabs tabs={[{ key: 'upcoming', label: 'Upcoming' }, { key: 'mine', label: "I'm going" }, { key: 'past', label: 'Past' }]} value={scope} onChange={setScope} />
      )}
      {view === 'calendar' && <MonthCalendar year={cursor.y} month={cursor.m} events={rows ?? []} selected={day} onSelect={setDay} onNavigate={navigate} />}

      {list === null && <div className="space-y-3"><Skeleton className="h-24" /><Skeleton className="h-24" /></div>}
      {list?.length === 0 && (
        <Card><EmptyState icon={CalendarDays} title={view === 'calendar' ? (day ? 'No events on this day' : 'No events this month') : 'No events found'} description="Check another filter or come back later." /></Card>
      )}

      <div className="space-y-3">
        {list?.map((e) => (
          <Link key={e.id} to={`/events/${e.id}`}>
            <Card className="transition-transform duration-150 hover:-translate-y-0.5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={EVENT_TYPE_TONE[e.type]}>{e.type_label}</Badge>
                    {e.status === 'cancelled' && <Badge tone="danger">Cancelled</Badge>}
                    {e.my_registration && <Badge tone={e.my_registration === 'registered' ? 'success' : 'warning'}>{e.my_registration === 'registered' ? "You're going" : 'Waitlisted'}</Badge>}
                  </div>
                  <p className="mt-2 text-sm font-semibold text-primary">{e.title}</p>
                  <p className="mt-1 text-xs text-muted-token">{formatRange(e.starts_at, e.ends_at)}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-token"><MapPin className="h-3 w-3" />{e.venue}{e.club ? ` · ${e.club}` : ''}</p>
                </div>
                {e.registration_required && (
                  <p className="flex items-center gap-1 text-xs text-muted-token"><Users className="h-3.5 w-3.5" />{e.registered_count}{e.capacity ? ` / ${e.capacity}` : ''} registered</p>
                )}
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}
