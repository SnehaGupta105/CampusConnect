import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { ArrowLeft, Sparkles, Search, HandHelping } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import MatchReasons from '@/components/dashboard/MatchReasons'
import { matchLabel } from '@/utils/match'
import Button from '@/components/ui/Button'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import { lostFoundService, LOST_STATUS_LABELS, FOUND_STATUS_LABELS, STATUS_TONE } from '@/services/lostFoundService'
import { parseApiError } from '@/services/api'
import { useToast } from '@/hooks/useToast'

export default function FoundItemDetailPage() {
  const { id } = useParams()
  const [item, setItem] = useState(null)
  const [matches, setMatches] = useState(null)
  const [notFound, setNotFound] = useState(false)
  const [claiming, setClaiming] = useState(false)
  const [claimSubmitted, setClaimSubmitted] = useState(false)
  const toast = useToast()

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { verification_answer: '' } })

  useEffect(() => {
    lostFoundService.retrieveFound(id).then((r) => setItem(r.data)).catch(() => setNotFound(true))
    lostFoundService.matchesForFound(id).then((r) => setMatches(r.data)).catch(() => setMatches([]))
  }, [id])

  async function onSubmitClaim(values) {
    try {
      await lostFoundService.createClaim({ found_item: Number(id), verification_answer: values.verification_answer })
      setClaimSubmitted(true)
      setClaiming(false)
      toast.success('Claim submitted. The finder will review it.')
    } catch (error) {
      toast.error(parseApiError(error).message)
    }
  }

  if (notFound) {
    return (
      <div className="mx-auto max-w-2xl">
        <Card><p className="text-sm text-secondary">This item doesn't exist or you don't have access to it.</p></Card>
      </div>
    )
  }
  if (!item) {
    return <div className="mx-auto max-w-2xl space-y-4"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-40 w-full" /></div>
  }

  const canClaim = item.status === 'open' || item.status === 'matched'

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link to="/lost-found" className="inline-flex items-center gap-1.5 text-sm text-muted-token hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> Back to ReConnect
      </Link>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-token">Found Item</p>
            <h1 className="font-display text-lg font-bold text-primary">{item.item_name}</h1>
            <p className="mt-1 text-xs text-muted-token">Found at {item.location} · {new Date(item.found_at).toLocaleString()}</p>
            {item.holding_location && <p className="mt-1 text-xs text-muted-token">Currently held at: {item.holding_location}</p>}
          </div>
          <div className="flex gap-2">
            <Badge tone="neutral">{item.category}</Badge>
            <Badge tone={STATUS_TONE[item.status]}>{FOUND_STATUS_LABELS[item.status]}</Badge>
          </div>
        </div>
        {item.description && <p className="mt-4 text-sm text-secondary">{item.description}</p>}
        {item.image && <img src={item.image} alt="" className="mt-4 max-h-64 w-full rounded-lg object-cover" />}

        {canClaim && !claimSubmitted && (
          <div className="mt-5 border-t border-[var(--border-subtle)] pt-5">
            {!claiming ? (
              <Button icon={HandHelping} onClick={() => setClaiming(true)}>This is mine — claim it</Button>
            ) : (
              <form onSubmit={handleSubmit(onSubmitClaim)} className="space-y-3">
                <div>
                  <label className="text-sm font-medium text-primary">Prove it's yours</label>
                  <textarea
                    rows={3}
                    placeholder="Describe a detail that proves ownership (e.g. what's inside, a mark, a scratch)."
                    className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-primary placeholder:text-muted-token outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                    {...register('verification_answer', { required: 'Please describe how you can verify this is yours', minLength: { value: 10, message: 'Please give a bit more detail' } })}
                  />
                  {errors.verification_answer && <p className="mt-1 text-xs text-red-500">{errors.verification_answer.message}</p>}
                </div>
                <div className="flex gap-2">
                  <Button type="button" variant="secondary" onClick={() => setClaiming(false)} className="flex-1">Cancel</Button>
                  <Button type="submit" loading={isSubmitting} className="flex-1">Submit claim</Button>
                </div>
              </form>
            )}
          </div>
        )}
        {claimSubmitted && (
          <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-900/20 dark:text-emerald-300">
            Your claim has been submitted. Check "My claims" for updates.
          </div>
        )}
      </Card>

      <Card>
        <div className="mb-4 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-brand-500" />
          <h2 className="text-sm font-semibold text-primary">Possible matches</h2>
        </div>

        {matches === null && <Skeleton className="h-20 w-full" />}
        {matches?.length === 0 && (
          <EmptyState icon={Search} title="No matches yet" description="We'll keep checking new lost-item reports automatically." />
        )}
        {matches && matches.length > 0 && (
          <div className="space-y-3">
            {matches.map((m) => (
              <Link key={m.id} to={`/lost-found/lost/${m.lost_item.id}`}>
                <div className="flex items-center gap-3 rounded-lg border border-[var(--border-subtle)] p-3.5 transition-colors hover:bg-[var(--bg-surface-hover)]">
                  {m.lost_item.image ? (
                    <img src={m.lost_item.image} alt="" className="h-12 w-12 shrink-0 rounded-md object-cover" />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-[var(--bg-muted)]"><Search className="h-5 w-5 text-muted-token" /></div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-primary">{m.lost_item.item_name}</p>
                    <p className="text-xs text-muted-token">{m.lost_item.location} · {matchLabel(m.score)}</p>
                    <MatchReasons breakdown={m.breakdown} />
                  </div>
                  <Badge tone={STATUS_TONE[m.lost_item.status]}>{LOST_STATUS_LABELS[m.lost_item.status]}</Badge>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
