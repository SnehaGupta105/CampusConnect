import { useCallback, useEffect, useState } from 'react'
import { MessageSquareWarning, Star } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import StarRating from '@/components/ui/StarRating'
import ErrorBanner from '@/components/ui/ErrorBanner'
import EmptyState from '@/components/ui/EmptyState'
import Skeleton from '@/components/ui/Skeleton'
import DecisionPanel from '@/components/dashboard/DecisionPanel'
import { messService, MEALS, COMPLAINT_CATEGORIES, COMPLAINT_STATUS_LABELS, COMPLAINT_STATUS_TONE } from '@/services/messService'
import { unwrapList } from '@/services/campusService'
import { parseApiError } from '@/services/api'
import { useToast } from '@/hooks/useToast'

export default function MessFeedbackTab({ staff }) {
  const [rows, setRows] = useState(null)
  const [summary, setSummary] = useState(null)
  const toast = useToast()

  const load = useCallback(() => {
    messService.listFeedback().then((r) => setRows(unwrapList(r.data))).catch(() => setRows([]))
    if (staff) messService.feedbackSummary().then((r) => setSummary(r.data)).catch(() => {})
  }, [staff])
  useEffect(load, [load])

  async function respond(id, status, note) {
    try { await messService.respond(id, status, note); toast.success('Response saved.'); load() } catch (e) { toast.error(parseApiError(e).message) }
  }

  const complaints = rows?.filter((r) => r.kind === 'complaint') ?? []
  const ratings = rows?.filter((r) => r.kind === 'feedback') ?? []

  return (
    <div className="space-y-6">
      {!staff && (
        <div className="grid gap-4 md:grid-cols-2">
          <RateForm onDone={load} />
          <ComplaintForm onDone={load} />
        </div>
      )}

      {staff && summary && (
        <Card>
          <h2 className="text-sm font-semibold text-primary">Last 7 days</h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {summary.per_meal.map((m) => (
              <div key={m.meal} className="rounded-lg bg-[var(--bg-muted)] p-3">
                <p className="font-display text-xl font-bold text-primary">{m.average ?? '—'}{m.average && <Star className="ml-1 inline h-3.5 w-3.5 fill-amber-400 text-amber-400" />}</p>
                <p className="text-xs capitalize text-muted-token">{m.meal} · {m.count} rating{m.count === 1 ? '' : 's'}</p>
              </div>
            ))}
            <div className="rounded-lg bg-[var(--bg-muted)] p-3"><p className="font-display text-xl font-bold text-primary">{summary.open_complaints}</p><p className="text-xs text-muted-token">open complaints</p></div>
          </div>
        </Card>
      )}

      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-primary">{staff ? 'Food complaints' : 'My complaints'}</h2>
        {rows === null && <Skeleton className="h-20" />}
        {rows && complaints.length === 0 && <Card><EmptyState icon={MessageSquareWarning} title="No complaints" description={staff ? 'Nothing to action right now.' : 'Complaints you file will appear here with the mess response.'} /></Card>}
        {complaints.map((c) => (
          <Card key={c.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-primary">{COMPLAINT_CATEGORIES.find(([v]) => v === c.category)?.[1]}{staff && !c.mine ? ` — ${c.student_name}` : ''}</p>
                <p className="mt-1 text-sm text-secondary">{c.comment}</p>
                <p className="mt-1 text-xs text-muted-token">{new Date(c.created_at).toLocaleString()}{c.hostel_name ? ` · ${c.hostel_name}` : ''}</p>
                {c.response && <p className="mt-2 rounded-lg bg-[var(--bg-muted)] px-3 py-2 text-sm text-primary">Mess response: {c.response}</p>}
              </div>
              <Badge tone={COMPLAINT_STATUS_TONE[c.status]}>{COMPLAINT_STATUS_LABELS[c.status]}</Badge>
            </div>
            {staff && c.status !== 'resolved' && (
              <DecisionPanel placeholder="Your response (required)"
                actions={[{ key: 'acknowledged', label: 'Acknowledge', requireNote: true }, { key: 'resolved', label: 'Mark resolved', variant: 'primary', requireNote: true }]}
                onDecide={(key, note) => respond(c.id, key, note)} />
            )}
          </Card>
        ))}
      </div>

      {!staff && ratings.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-primary">My ratings</h2>
          <Card className="divide-y divide-[var(--border-subtle)] p-0">
            {ratings.slice(0, 8).map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <span className="capitalize text-secondary">{r.meal} · {new Date(r.date).toLocaleDateString()}</span>
                <span className="flex items-center gap-1 text-amber-600"><Star className="h-3.5 w-3.5 fill-current" />{r.rating}</span>
              </div>
            ))}
          </Card>
        </div>
      )}
    </div>
  )
}

function RateForm({ onDone }) {
  const [meal, setMeal] = useState('lunch')
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const toast = useToast()

  async function submit() {
    setError('')
    if (!rating) return setError('Pick a star rating.')
    setBusy(true)
    try { await messService.createFeedback({ kind: 'feedback', meal, rating, comment }); toast.success('Thanks for rating!'); setRating(0); setComment(''); onDone() }
    catch (e) { setError(parseApiError(e).message) } finally { setBusy(false) }
  }

  return (
    <Card className="space-y-3">
      <h2 className="text-sm font-semibold text-primary">Rate today's meal</h2>
      <ErrorBanner>{error}</ErrorBanner>
      <Select label="Meal" value={meal} onChange={(e) => setMeal(e.target.value)}>{MEALS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
      <StarRating value={rating} onChange={setRating} />
      <Textarea rows={2} placeholder="Comment (optional)" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} />
      <Button size="sm" loading={busy} onClick={submit}>Submit rating</Button>
    </Card>
  )
}

function ComplaintForm({ onDone }) {
  const [category, setCategory] = useState('quality')
  const [meal, setMeal] = useState('')
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const toast = useToast()

  async function submit() {
    setError('')
    setBusy(true)
    try { await messService.createFeedback({ kind: 'complaint', category, meal, comment }); toast.success('Complaint sent to the mess office.'); setComment(''); onDone() }
    catch (e) { setError(parseApiError(e).message) } finally { setBusy(false) }
  }

  return (
    <Card className="space-y-3">
      <h2 className="text-sm font-semibold text-primary">Report a food problem</h2>
      <ErrorBanner>{error}</ErrorBanner>
      <div className="grid grid-cols-2 gap-3">
        <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>{COMPLAINT_CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
        <Select label="Meal (optional)" value={meal} onChange={(e) => setMeal(e.target.value)}><option value="">—</option>{MEALS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
      </div>
      <Textarea rows={2} placeholder="What went wrong?" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} />
      <Button size="sm" variant="secondary" loading={busy} onClick={submit}>Send complaint</Button>
    </Card>
  )
}
