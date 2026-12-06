import { useEffect, useState } from 'react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import AnnouncementCard from '@/components/dashboard/AnnouncementCard'
import { MEALS } from '@/services/messService'
import { announcementService } from '@/services/announcementService'
import { unwrapList } from '@/services/campusService'

const STATUS = { serving: ['Serving now', 'success'], upcoming: ['Upcoming', 'neutral'], over: ['Finished', 'neutral'] }
const fmt = (t) => new Date(`1970-01-01T${t}`).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })

export default function MessTodayTab({ menu }) {
  const today = menu.days.find((d) => d.is_today)
  const [notices, setNotices] = useState([])
  useEffect(() => { announcementService.list({ type: 'mess' }).then((r) => setNotices(unwrapList(r.data).slice(0, 3))).catch(() => {}) }, [])
  const anyMenu = MEALS.some(([m]) => today.meals[m].items.length)

  return (
    <div className="space-y-6">
      <p className="text-sm font-medium text-primary">{today.name}</p>
      {!anyMenu && <Card><p className="text-sm text-muted-token">Today's menu hasn't been added yet. Mess staff can add it from the “Edit menu” tab.</p></Card>}
      <div className="grid gap-4 sm:grid-cols-2">
        {MEALS.map(([key, label]) => {
          const m = today.meals[key]
          const st = m.status && STATUS[m.status]
          return (
            <Card key={key} className={m.status === 'serving' ? 'border-emerald-500/50' : ''}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-primary">{label}</p>
                  <p className="text-xs text-muted-token">{m.start ? `${fmt(m.start)} – ${fmt(m.end)}` : 'Timing not set'}</p>
                </div>
                {st && <Badge tone={st[1]}>{st[0]}</Badge>}
              </div>
              {m.items.length ? <ul className="mt-3 list-inside list-disc space-y-0.5 text-sm text-secondary">{m.items.map((i) => <li key={i}>{i}</li>)}</ul>
                : <p className="mt-3 text-sm text-muted-token">No menu added.</p>}
            </Card>
          )
        })}
      </div>
      {notices.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-primary">Mess announcements</h2>
          {notices.map((a) => <AnnouncementCard key={a.id} a={a} onRead={(x) => announcementService.markRead(x.id).catch(() => {})} />)}
        </div>
      )}
    </div>
  )
}
