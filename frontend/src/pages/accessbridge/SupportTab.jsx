import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { Send, EyeOff, Inbox, MessageSquare } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import ErrorBanner from '@/components/ui/ErrorBanner'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import SafetyNotice from './SafetyNotice'
import { accessbridgeService, SUPPORT_CATEGORIES, SUPPORT_STATUS_LABELS, SUPPORT_STATUS_TONE } from '@/services/accessbridgeService'
import { unwrapList } from '@/services/campusService'
import { parseApiError } from '@/services/api'
import { useToast } from '@/hooks/useToast'

export default function SupportTab() {
  const [params] = useSearchParams()
  const [rows, setRows] = useState(null)
  const [notice, setNotice] = useState(null)
  const [serverError, setServerError] = useState('')
  const toast = useToast()

  const initialCategory = SUPPORT_CATEGORIES.some(([v]) => v === params.get('category')) ? params.get('category') : 'other'
  const { register, handleSubmit, reset, watch, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { category: initialCategory, subject: '', message: '', is_anonymous: params.get('anonymous') === '1' },
  })
  const anonymous = watch('is_anonymous')

  const load = useCallback(() => {
    accessbridgeService.listSupport().then((r) => setRows(unwrapList(r.data))).catch(() => setRows([]))
  }, [])
  useEffect(load, [load])

  async function onSubmit(values) {
    setServerError('')
    try {
      const { data } = await accessbridgeService.createSupport(values)
      setNotice(data.safety_notice)
      toast.success(values.is_anonymous ? 'Sent anonymously. You can read the reply here.' : 'Request sent.')
      reset({ category: values.category, subject: '', message: '', is_anonymous: values.is_anonymous })
      load()
    } catch (e) {
      setServerError(parseApiError(e).message)
    }
  }

  const mine = rows?.filter((r) => r.mine) ?? []
  const inbox = rows?.filter((r) => !r.mine) ?? []

  return (
    <div className="space-y-6">
      <Card>
        <h2 className="text-sm font-semibold text-primary">Send a support request</h2>
        <p className="mt-1 text-xs text-muted-token">It goes to the office responsible for the topic you choose.</p>
        <div className="mt-4 space-y-4">
          <SafetyNotice>{notice}</SafetyNotice>
          <ErrorBanner>{serverError}</ErrorBanner>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select label="Topic" required {...register('category')}>
                {SUPPORT_CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </Select>
              <Input label="Subject" required placeholder="A short summary" error={errors.subject?.message}
                {...register('subject', { required: 'Add a short subject', minLength: { value: 4, message: 'A bit longer, please' } })} />
            </div>
            <Textarea label="What's going on?" required rows={4} error={errors.message?.message}
              placeholder="Share as much or as little as you're comfortable with."
              {...register('message', { required: 'Please describe your situation', minLength: { value: 10, message: 'Please add a little more detail' } })} />

            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[var(--border-subtle)] p-3.5">
              <input type="checkbox" className="mt-1" {...register('is_anonymous')} />
              <span>
                <span className="flex items-center gap-1.5 text-sm font-medium text-primary"><EyeOff className="h-4 w-4" /> Send anonymously</span>
                <span className="mt-0.5 block text-xs text-muted-token">
                  The staff who answer won't see your name. You'll still see their reply below.
                  {anonymous && ' Note: a platform administrator with direct database access could still trace a request, so for anything urgent please also speak to someone you trust.'}
                </span>
              </span>
            </label>
            <Button type="submit" icon={Send} loading={isSubmitting}>Send request</Button>
          </form>
        </div>
      </Card>

      {rows === null && <Skeleton className="h-24 w-full" />}

      {rows && (
        <div className="space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-primary"><MessageSquare className="h-4 w-4" /> My requests</h2>
          {mine.length === 0 && <Card><EmptyState icon={MessageSquare} title="Nothing sent yet" description="Requests you send will appear here with replies." /></Card>}
          {mine.map((r) => <RequestCard key={r.id} r={r} onChanged={load} />)}
        </div>
      )}

      {inbox.length > 0 && (
        <div className="space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-primary"><Inbox className="h-4 w-4" /> Requests for your office</h2>
          {inbox.map((r) => <RequestCard key={r.id} r={r} onChanged={load} />)}
        </div>
      )}
    </div>
  )
}

function RequestCard({ r, onChanged }) {
  const [reply, setReply] = useState('')
  const [status, setStatus] = useState('resolved')
  const [busy, setBusy] = useState(false)
  const toast = useToast()

  async function send() {
    setBusy(true)
    try {
      await accessbridgeService.respond(r.id, reply, status)
      toast.success('Reply sent.')
      setReply('')
      onChanged()
    } catch (e) {
      toast.error(parseApiError(e).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-primary">{r.subject}</p>
          <p className="mt-0.5 text-xs text-muted-token">
            {r.category_label} · {r.mine ? 'You' : r.requester_name}{r.is_anonymous && r.mine ? ' (sent anonymously)' : ''} · {new Date(r.created_at).toLocaleDateString()}
          </p>
        </div>
        <Badge tone={SUPPORT_STATUS_TONE[r.status]}>{SUPPORT_STATUS_LABELS[r.status]}</Badge>
      </div>
      <p className="mt-3 whitespace-pre-line text-sm text-secondary">{r.message}</p>

      {r.response && (
        <div className="mt-4 rounded-lg bg-[var(--bg-muted)] p-3.5">
          <p className="text-xs font-medium text-muted-token">Reply{r.responded_by_name ? ` from ${r.responded_by_name}` : ''}</p>
          <p className="mt-1 whitespace-pre-line text-sm text-primary">{r.response}</p>
        </div>
      )}

      {r.can_respond && !r.mine && (
        <div className="mt-4 space-y-3 border-t border-[var(--border-subtle)] pt-4">
          <Textarea rows={3} placeholder="Write a reply…" value={reply} onChange={(e) => setReply(e.target.value)} />
          <div className="flex flex-wrap items-center gap-3">
            <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-44">
              <option value="resolved">Mark resolved</option>
              <option value="in_progress">Keep in progress</option>
            </Select>
            <Button size="sm" icon={Send} loading={busy} disabled={reply.trim().length < 2} onClick={send}>Send reply</Button>
          </div>
        </div>
      )}
    </Card>
  )
}
