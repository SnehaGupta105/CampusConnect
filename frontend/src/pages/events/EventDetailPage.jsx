import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarPlus, MapPin, Users, Clock, XCircle } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Skeleton from '@/components/ui/Skeleton'
import { eventService, EVENT_TYPE_TONE } from '@/services/eventService'
import { parseApiError } from '@/services/api'
import { useToast } from '@/hooks/useToast'
import { formatRange } from '@/utils/datetime'

export default function EventDetailPage() {
  const { id } = useParams()
  const [ev, setEv] = useState(null)
  const [registrants, setRegistrants] = useState([])
  const [notFound, setNotFound] = useState(false)
  const [busy, setBusy] = useState(null)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const toast = useToast()

  const load = useCallback(async () => {
    try {
      const { data } = await eventService.retrieve(id)
      setEv(data)
      if (data.can_manage) setRegistrants((await eventService.registrants(id)).data)
    } catch { setNotFound(true) }
  }, [id])
  useEffect(() => { load() }, [load])

  async function run(key, fn, ok) {
    setBusy(key)
    try { await fn(); if (ok) toast.success(ok); await load() } catch (e) { toast.error(parseApiError(e).message) } finally { setBusy(null) }
  }

  if (notFound) return <div className="mx-auto max-w-2xl"><Card><p className="text-sm text-secondary">This event doesn't exist or you don't have access to it.</p></Card></div>
  if (!ev) return <div className="mx-auto max-w-2xl space-y-4"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-40" /></div>

  const cancelled = ev.status === 'cancelled'
  const finished = new Date(ev.ends_at) < new Date()

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link to="/events" className="inline-flex items-center gap-1.5 text-sm text-muted-token hover:text-primary"><ArrowLeft className="h-4 w-4" /> Back to events</Link>

      <Card>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={EVENT_TYPE_TONE[ev.type]}>{ev.type_label}</Badge>
          {cancelled && <Badge tone="danger">Cancelled</Badge>}
          {ev.my_registration && <Badge tone={ev.my_registration === 'registered' ? 'success' : 'warning'}>{ev.my_registration === 'registered' ? "You're registered" : "You're on the waitlist"}</Badge>}
        </div>
        <h1 className="mt-3 font-display text-lg font-bold text-primary">{ev.title}</h1>
        <div className="mt-3 space-y-1.5 text-sm text-secondary">
          <p className="flex items-center gap-2"><Clock className="h-4 w-4 text-muted-token" />{formatRange(ev.starts_at, ev.ends_at)}</p>
          <p className="flex items-center gap-2"><MapPin className="h-4 w-4 text-muted-token" />{ev.venue}</p>
          {ev.registration_required && (
            <p className="flex items-center gap-2"><Users className="h-4 w-4 text-muted-token" />{ev.registered_count} registered{ev.capacity ? ` · ${ev.spots_left} of ${ev.capacity} seats left` : ''}</p>
          )}
          <p className="text-xs text-muted-token">Organised by {ev.organizer_name || 'the college'}{ev.club ? ` · ${ev.club}` : ''}</p>
        </div>
        {ev.description && <p className="mt-4 whitespace-pre-line text-sm text-secondary">{ev.description}</p>}

        <div className="mt-5 flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-5">
          {!cancelled && !finished && ev.registration_required && !ev.my_registration && (
            ev.registration_open
              ? <Button loading={busy === 'reg'} onClick={() => run('reg', () => eventService.register(id), ev.spots_left === 0 ? 'Event is full — you\'re on the waitlist.' : "You're registered!")}>
                  {ev.spots_left === 0 ? 'Join waitlist' : 'Register'}
                </Button>
              : <p className="text-sm text-muted-token">Registration is closed.</p>
          )}
          {ev.my_registration && !finished && (
            <Button variant="secondary" loading={busy === 'unreg'} onClick={() => run('unreg', () => eventService.unregister(id), 'Registration cancelled.')}>
              {ev.my_registration === 'waitlisted' ? 'Leave waitlist' : 'Cancel registration'}
            </Button>
          )}
          {!ev.registration_required && !cancelled && <p className="text-sm text-muted-token">No registration needed — just turn up.</p>}
          {!cancelled && (
            <Button variant="secondary" icon={CalendarPlus} loading={busy === 'ics'} onClick={() => run('ics', () => eventService.downloadIcs(id, ev.title))}>
              Add to calendar (30-min reminder)
            </Button>
          )}
        </div>
      </Card>

      {ev.can_manage && (
        <Card>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-primary">Registrations ({registrants.length})</h2>
            {!cancelled && !confirmCancel && <Button size="sm" variant="secondary" icon={XCircle} onClick={() => setConfirmCancel(true)}>Cancel event</Button>}
            {confirmCancel && (
              <span className="flex items-center gap-2 text-xs">
                Cancel this event for everyone?
                <Button size="sm" variant="danger" loading={busy === 'cancel'} onClick={() => run('cancel', () => eventService.cancel(id), 'Event cancelled.')}>Yes, cancel</Button>
                <Button size="sm" variant="secondary" onClick={() => setConfirmCancel(false)}>No</Button>
              </span>
            )}
          </div>
          {registrants.length === 0 ? <p className="mt-3 text-sm text-muted-token">Nobody has registered yet.</p> : (
            <ul className="mt-3 divide-y divide-[var(--border-subtle)]">
              {registrants.map((r) => (
                <li key={r.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="text-secondary">{r.name}{r.department ? <span className="text-muted-token"> · {r.department}</span> : ''}</span>
                  <Badge tone={r.status === 'registered' ? 'success' : 'warning'}>{r.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  )
}
