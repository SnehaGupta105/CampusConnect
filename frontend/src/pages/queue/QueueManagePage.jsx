import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, PhoneCall, CheckCircle2, SkipForward, RotateCcw, Pause, Play, Users } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import { queueService, SERVICE_STATUS_LABELS } from '@/services/queueService'
import { parseApiError } from '@/services/api'
import { usePolling } from '@/hooks/usePolling'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/utils/cn'

export default function QueueManagePage() {
  const { id } = useParams()
  const [board, setBoard] = useState(null)
  const [stats, setStats] = useState(null)
  const [denied, setDenied] = useState(false)
  const [busy, setBusy] = useState(null)
  const toast = useToast()

  const loadBoard = useCallback(async () => {
    try {
      setBoard((await queueService.board(id)).data)
    } catch (e) {
      if (e.response?.status === 403 || e.response?.status === 404) setDenied(true)
    }
  }, [id])

  const loadStats = useCallback(async () => {
    try {
      setStats((await queueService.stats(id)).data)
    } catch {
      /* the board request already handles access errors */
    }
  }, [id])

  usePolling(loadBoard, 5000)
  usePolling(loadStats, 30000)

  async function run(key, fn, okMsg) {
    setBusy(key)
    try {
      await fn()
      if (okMsg) toast.success(okMsg)
      await Promise.all([loadBoard(), loadStats()])
    } catch (e) {
      toast.error(parseApiError(e).message)
    } finally {
      setBusy(null)
    }
  }

  if (denied) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <Card><p className="text-sm text-secondary">You don't have permission to operate this queue.</p></Card>
        <Button as={Link} to="/queue" variant="secondary">Back to queues</Button>
      </div>
    )
  }
  if (!board) return <div className="mx-auto max-w-4xl space-y-4"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-48 w-full" /></div>

  const { service, serving, waiting, skipped, recently_served: recent } = board
  const paused = service.status === 'paused'

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link to="/queue" className="inline-flex items-center gap-1.5 text-sm text-muted-token hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> Back to queues
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="font-display text-xl font-bold text-primary">{service.name}</h1>
          <Badge tone={paused ? 'warning' : 'success'}>{SERVICE_STATUS_LABELS[service.status]}</Badge>
        </div>
        <Button variant="secondary" icon={paused ? Play : Pause} loading={busy === 'pause'}
          onClick={() => run('pause', () => (paused ? queueService.resume(id) : queueService.pause(id)), paused ? 'Queue resumed.' : 'Queue paused — nobody can join until you resume.')}>
          {paused ? 'Resume queue' : 'Pause queue'}
        </Button>
      </div>

      <Card className={cn('border-2', serving ? 'border-emerald-500/60' : 'border-transparent')}>
        <p className="text-xs font-medium uppercase tracking-wide text-muted-token">Now serving</p>
        {serving ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-24 items-center justify-center rounded-xl bg-emerald-600 font-display text-3xl font-bold text-white">{serving.label}</div>
              <div>
                <p className="text-sm font-semibold text-primary">{serving.user_name}</p>
                {serving.purpose && <p className="text-xs text-muted-token">{serving.purpose}</p>}
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" icon={SkipForward} loading={busy === 'skip'} onClick={() => run('skip', () => queueService.skip(serving.id), `${serving.label} skipped.`)}>Skip</Button>
              <Button icon={CheckCircle2} loading={busy === 'done'} onClick={() => run('done', () => queueService.complete(serving.id), `${serving.label} completed.`)}>Complete</Button>
            </div>
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-token">{waiting.length ? 'Counter is free.' : 'Nobody is waiting.'}</p>
            <Button icon={PhoneCall} loading={busy === 'next'} disabled={paused || waiting.length === 0}
              onClick={() => run('next', () => queueService.callNext(id))}>
              Call next{waiting[0] ? ` (${waiting[0].label})` : ''}
            </Button>
          </div>
        )}
        {paused && <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">Queue is paused — resume it to call the next person.</p>}
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-primary"><Users className="h-4 w-4" /> Waiting ({waiting.length})</h2>
          {waiting.length === 0 ? <div className="mt-3"><EmptyState icon={Users} title="No one waiting" description="New tokens appear here automatically." /></div> : (
            <ol className="mt-3 divide-y divide-[var(--border-subtle)]">
              {waiting.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span><span className="font-semibold text-primary">{t.label}</span> <span className="text-secondary">{t.user_name}</span></span>
                  <span className="text-xs text-muted-token">{t.waited_minutes}m</span>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <div className="space-y-6">
          <Card>
            <h2 className="text-sm font-semibold text-primary">Skipped ({skipped.length})</h2>
            {skipped.length === 0 ? <p className="mt-2 text-sm text-muted-token">No skipped tokens.</p> : (
              <ul className="mt-3 divide-y divide-[var(--border-subtle)]">
                {skipped.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span><span className="font-semibold text-primary">{t.label}</span> <span className="text-secondary">{t.user_name}</span></span>
                    <Button size="sm" variant="secondary" icon={RotateCcw} loading={busy === `r${t.id}`}
                      onClick={() => run(`r${t.id}`, () => queueService.recall(t.id), `${t.label} recalled.`)}>Recall</Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <h2 className="text-sm font-semibold text-primary">Recently served</h2>
            {recent.length === 0 ? <p className="mt-2 text-sm text-muted-token">Nobody served yet today.</p> : (
              <ul className="mt-3 space-y-1.5 text-sm text-secondary">
                {recent.map((t) => <li key={t.id}><span className="font-semibold text-primary">{t.label}</span> {t.user_name}</li>)}
              </ul>
            )}
          </Card>
        </div>
      </div>

      {stats && <StatsPanel stats={stats} />}
    </div>
  )
}

function StatsPanel({ stats }) {
  const t = stats.today
  const hours = stats.peak_hours_last_7_days
  const max = Math.max(1, ...hours.map((h) => h.tokens))
  const cards = [
    ['Issued today', t.issued], ['Served', t.served], ['Skipped', t.skipped], ['Cancelled', t.cancelled],
    ['Avg wait', stats.avg_wait_minutes != null ? `${stats.avg_wait_minutes}m` : '—'],
    ['Avg service', stats.avg_service_minutes != null ? `${stats.avg_service_minutes}m` : '—'],
    ['Rating (30d)', stats.avg_rating_last_30_days != null ? `${stats.avg_rating_last_30_days} ★` : '—'],
  ]
  return (
    <Card>
      <h2 className="text-sm font-semibold text-primary">Statistics</h2>
      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {cards.map(([label, value]) => (
          <div key={label}>
            <p className="font-display text-xl font-bold text-primary">{value}</p>
            <p className="text-xs text-muted-token">{label}</p>
          </div>
        ))}
      </div>
      <p className="mt-6 text-xs font-medium text-muted-token">Busiest hours — tokens issued, last 7 days</p>
      <div className="mt-2 flex h-24 items-end gap-1" role="img" aria-label="Tokens issued per hour of the day">
        {hours.map((h) => (
          <div key={h.hour} className="group relative flex-1">
            <div className={cn('w-full rounded-t', h.tokens === max && h.tokens > 0 ? 'bg-brand-600' : 'bg-brand-300 dark:bg-brand-800')}
              style={{ height: `${Math.max(2, (h.tokens / max) * 100)}%` }} title={`${h.hour}:00 — ${h.tokens} tokens`} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-muted-token"><span>12am</span><span>6am</span><span>12pm</span><span>6pm</span><span>11pm</span></div>
    </Card>
  )
}
