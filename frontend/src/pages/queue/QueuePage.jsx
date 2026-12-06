import { useCallback, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Ticket, Clock, Users, MapPin, Settings2, X, Star, PartyPopper, BellRing } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Textarea from '@/components/ui/Textarea'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import { queueService, SERVICE_STATUS_LABELS, TOKEN_STATUS_LABELS, TOKEN_STATUS_TONE } from '@/services/queueService'
import { parseApiError } from '@/services/api'
import { usePolling } from '@/hooks/usePolling'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/utils/cn'

const REFRESH_MS = 8000

export default function QueuePage() {
  const [services, setServices] = useState(null)
  const [mine, setMine] = useState(null)
  const [busy, setBusy] = useState(null)
  const previous = useRef({})
  const toast = useToast()

  const refresh = useCallback(async () => {
    try {
      const [s, m] = await Promise.all([queueService.listServices(), queueService.mine()])
      // In-app alerts when a token's state changes (real push notifications arrive in Phase 8).
      m.data.active.forEach((t) => {
        const before = previous.current[t.id]
        if (!before) return
        if (before.status !== 'serving' && t.status === 'serving') {
          toast.success(`It's your turn! ${t.label} — please go to ${t.service_name}.`)
        } else if (!before.turn_soon && t.turn_soon && t.status === 'waiting') {
          toast.info(`Almost your turn at ${t.service_name} — ${t.people_ahead} ahead of ${t.label}.`)
        }
      })
      previous.current = Object.fromEntries(m.data.active.map((t) => [t.id, { status: t.status, turn_soon: t.turn_soon }]))
      setServices(s.data)
      setMine(m.data)
    } catch {
      setServices((prev) => prev ?? [])
      setMine((prev) => prev ?? { active: [], history: [] })
    }
  }, [toast])

  usePolling(refresh, REFRESH_MS)

  async function run(key, fn, okMsg) {
    setBusy(key)
    try {
      await fn()
      if (okMsg) toast.success(okMsg)
      await refresh()
    } catch (e) {
      toast.error(parseApiError(e).message)
    } finally {
      setBusy(null)
    }
  }

  const needsFeedback = mine?.history.find((t) => t.status === 'served' && t.feedback_rating == null)

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="font-display text-xl font-bold text-primary">Digital Queue</h1>
        <p className="mt-1 text-sm text-muted-token">Take a token, go about your day, and come when it's nearly your turn. Updates every few seconds while this page is open.</p>
      </div>

      {mine === null && <Skeleton className="h-28 w-full" />}

      {mine?.active.map((t) => (
        <ActiveToken key={t.id} t={t} busy={busy === `c${t.id}`}
          onCancel={() => run(`c${t.id}`, () => queueService.cancel(t.id), 'Token cancelled.')} />
      ))}

      {needsFeedback && <FeedbackPrompt key={needsFeedback.id} token={needsFeedback} onDone={refresh} />}

      <div>
        <h2 className="mb-3 text-sm font-semibold text-primary">Campus offices</h2>
        {services === null && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-44" />)}</div>}
        {services?.length === 0 && <Card><EmptyState icon={Ticket} title="No queues set up" description="Your college hasn't enabled any virtual queues yet." /></Card>}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services?.map((s) => (
            <ServiceCard key={s.id} s={s} busy={busy === `j${s.id}`}
              onJoin={() => run(`j${s.id}`, () => queueService.join(s.id), `You're in the queue for ${s.name}.`)} />
          ))}
        </div>
      </div>

      {mine?.history.length > 0 && (
        <div>
          <h2 className="mb-3 text-sm font-semibold text-primary">Recent visits</h2>
          <Card className="divide-y divide-[var(--border-subtle)] p-0">
            {mine.history.map((t) => (
              <div key={t.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <span className="text-secondary"><span className="font-semibold text-primary">{t.label}</span> · {t.service_name} · {new Date(t.queue_date).toLocaleDateString()}</span>
                <span className="flex items-center gap-2">
                  {t.feedback_rating && <span className="flex items-center gap-1 text-xs text-amber-600"><Star className="h-3 w-3 fill-current" />{t.feedback_rating}</span>}
                  <Badge tone={TOKEN_STATUS_TONE[t.status]}>{TOKEN_STATUS_LABELS[t.status]}</Badge>
                </span>
              </div>
            ))}
          </Card>
        </div>
      )}
    </div>
  )
}

function ActiveToken({ t, onCancel, busy }) {
  const serving = t.status === 'serving'
  return (
    <Card className={cn('border-2', serving ? 'border-emerald-500/60 bg-emerald-50/60 dark:bg-emerald-900/10' : t.turn_soon ? 'border-amber-400/60' : 'border-transparent')}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-24 items-center justify-center rounded-xl bg-brand-600 font-display text-3xl font-bold text-white">{t.label}</div>
          <div>
            <p className="text-sm font-semibold text-primary">{t.service_name}</p>
            <Badge tone={TOKEN_STATUS_TONE[t.status]} className="mt-1">{TOKEN_STATUS_LABELS[t.status]}</Badge>
          </div>
        </div>

        {serving ? (
          <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300"><PartyPopper className="h-5 w-5" /> It's your turn — please go to the counter now.</p>
        ) : (
          <div className="flex flex-wrap items-center gap-6 text-sm">
            <Stat label="Now serving" value={t.now_serving ?? '—'} />
            <Stat label="People ahead" value={t.people_ahead} />
            <Stat label="Est. wait" value={`${t.estimated_wait_minutes} min`} />
          </div>
        )}
        {t.status === 'waiting' && <Button size="sm" variant="secondary" icon={X} loading={busy} onClick={onCancel}>Cancel token</Button>}
      </div>
      {t.status === 'waiting' && t.turn_soon && (
        <p className="mt-4 flex items-center gap-2 rounded-lg bg-amber-50 px-3.5 py-2 text-sm text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
          <BellRing className="h-4 w-4" /> You're almost up — start heading to {t.service_name}.
        </p>
      )}
    </Card>
  )
}

function Stat({ label, value }) {
  return (
    <div>
      <p className="font-display text-lg font-bold text-primary">{value}</p>
      <p className="text-xs text-muted-token">{label}</p>
    </div>
  )
}

function ServiceCard({ s, onJoin, busy }) {
  const unavailable = s.status !== 'open'
  return (
    <Card className="flex flex-col">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-primary">{s.name}</p>
          {s.description && <p className="mt-0.5 text-xs text-muted-token">{s.description}</p>}
          {s.location && <p className="mt-1 flex items-center gap-1 text-xs text-muted-token"><MapPin className="h-3 w-3" />{s.location}</p>}
        </div>
        {unavailable && <Badge tone="warning">{SERVICE_STATUS_LABELS[s.status]}</Badge>}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        <Mini icon={Ticket} label="Serving" value={s.now_serving ?? '—'} />
        <Mini icon={Users} label="Waiting" value={s.waiting_count} />
        <Mini icon={Clock} label="Wait" value={`${s.estimated_wait_minutes}m`} />
      </div>

      <div className="mt-4 flex flex-1 items-end gap-2">
        {s.my_token ? (
          <Badge tone="brand" className="py-1.5">You hold {s.my_token.label}</Badge>
        ) : (
          <Button size="sm" className="flex-1" icon={Ticket} loading={busy} disabled={unavailable} onClick={onJoin}>Take token</Button>
        )}
        {s.can_operate && (
          <Button as={Link} to={`/queue/manage/${s.id}`} size="sm" variant="secondary" icon={Settings2}>Manage</Button>
        )}
      </div>
    </Card>
  )
}

function Mini({ icon: Icon, label, value }) {
  return (
    <div className="rounded-lg bg-[var(--bg-muted)] px-2 py-2">
      <Icon className="mx-auto h-3.5 w-3.5 text-muted-token" />
      <p className="mt-1 text-sm font-semibold text-primary">{value}</p>
      <p className="text-[11px] text-muted-token">{label}</p>
    </div>
  )
}

function FeedbackPrompt({ token, onDone }) {
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const toast = useToast()

  async function submit() {
    setBusy(true)
    try {
      await queueService.feedback(token.id, rating, comment)
      toast.success('Thanks for the feedback!')
      onDone()
    } catch (e) {
      toast.error(parseApiError(e).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <p className="text-sm font-semibold text-primary">How was your visit to {token.service_name}?</p>
      <p className="text-xs text-muted-token">Token {token.label}</p>
      <div className="mt-3 flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setRating(n)}>
            <Star className={cn('h-7 w-7 transition-colors', n <= rating ? 'fill-amber-400 text-amber-400' : 'text-[var(--border-strong)]')} />
          </button>
        ))}
      </div>
      {rating > 0 && (
        <div className="mt-3 space-y-3">
          <Textarea rows={2} placeholder="Anything we should know? (optional)" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={300} />
          <Button size="sm" loading={busy} onClick={submit}>Submit feedback</Button>
        </div>
      )}
    </Card>
  )
}
