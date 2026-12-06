import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, HandHelping, Check, X, PackageCheck, Clock, ShieldAlert } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Textarea from '@/components/ui/Textarea'
import Skeleton from '@/components/ui/Skeleton'
import { mealshareService, FOOD_STATUS_LABELS, FOOD_STATUS_TONE, REQUEST_STATUS_LABELS } from '@/services/mealshareService'
import { unwrapList } from '@/services/campusService'
import { parseApiError } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import { useToast } from '@/hooks/useToast'
import { timeLeft } from '@/utils/datetime'

export default function FoodShareDetailPage() {
  const { id } = useParams()
  const [item, setItem] = useState(null)
  const [requests, setRequests] = useState([])
  const [notFound, setNotFound] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(null)
  const userEmail = useAuthStore((s) => s.user?.email)
  const toast = useToast()

  const load = useCallback(() => {
    mealshareService.retrieve(id).then((r) => setItem(r.data)).catch(() => setNotFound(true))
    mealshareService.listRequests({ food_share: id }).then((r) => setRequests(unwrapList(r.data))).catch(() => setRequests([]))
  }, [id])

  useEffect(load, [load])

  async function run(key, fn, successMsg) {
    setBusy(key)
    try {
      await fn()
      toast.success(successMsg)
      load()
    } catch (error) {
      toast.error(parseApiError(error).message)
    } finally {
      setBusy(null)
    }
  }

  if (notFound) {
    return <div className="mx-auto max-w-2xl"><Card><p className="text-sm text-secondary">This listing doesn't exist or you don't have access to it.</p></Card></div>
  }
  if (!item) {
    return <div className="mx-auto max-w-2xl space-y-4"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-40 w-full" /></div>
  }

  const isSharer = item.sharer_email === userEmail
  const myPending = requests.find((r) => r.status === 'pending' && !isSharer)
  const expired = item.status === 'expired'

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link to="/mealshare" className="inline-flex items-center gap-1.5 text-sm text-muted-token hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> Back to MealShare
      </Link>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-bold text-primary">{item.title}</h1>
            <p className="mt-1 text-xs text-muted-token">Shared by {item.sharer_name} · {item.quantity_servings} servings</p>
            <p className="mt-1 text-xs text-muted-token">Pickup: {item.pickup_location}</p>
          </div>
          <div className="flex gap-2">
            <Badge tone={item.food_type === 'veg' ? 'success' : 'danger'}>{item.food_type === 'veg' ? 'Veg' : 'Non-veg'}</Badge>
            <Badge tone={FOOD_STATUS_TONE[item.status]}>{FOOD_STATUS_LABELS[item.status]}</Badge>
          </div>
        </div>
        {item.description && <p className="mt-4 text-sm text-secondary">{item.description}</p>}

        <p className={`mt-4 flex items-center gap-1.5 text-sm ${expired ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'}`}>
          <Clock className="h-4 w-4" /> Consume before {new Date(item.consume_before).toLocaleString()} · {timeLeft(item.consume_before)}
        </p>

        <div className="mt-4 flex items-start gap-2 rounded-lg bg-[var(--bg-muted)] px-3.5 py-2.5 text-xs text-muted-token">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          Check the food yourself before eating. If it looks, smells or tastes off, don't consume it.
        </div>

        {!isSharer && item.status === 'available' && !myPending && (
          <div className="mt-5 space-y-3 border-t border-[var(--border-subtle)] pt-5">
            <Textarea rows={2} label="Message (optional)" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="When can you pick it up?" />
            <Button icon={HandHelping} loading={busy === 'request'}
              onClick={() => run('request', () => mealshareService.createRequest(item.id, message), 'Request sent.')}>
              Request this food
            </Button>
          </div>
        )}
        {myPending && <p className="mt-5 rounded-lg bg-[var(--bg-muted)] px-3.5 py-2.5 text-sm text-secondary">Requested — waiting for {item.sharer_name} to respond.</p>}
        {expired && <p className="mt-5 text-sm text-muted-token">This listing has expired and can no longer be requested.</p>}
      </Card>

      {requests.length > 0 && (
        <Card>
          <h2 className="text-sm font-semibold text-primary">{isSharer ? 'Requests' : 'Your request'}</h2>
          <ul className="mt-4 space-y-3">
            {requests.map((r) => (
              <li key={r.id} className="rounded-lg border border-[var(--border-subtle)] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-primary">{r.requester_name}</p>
                    {r.message && <p className="mt-0.5 text-xs text-muted-token">"{r.message}"</p>}
                  </div>
                  <Badge tone={FOOD_STATUS_TONE[r.status]}>{REQUEST_STATUS_LABELS[r.status]}</Badge>
                </div>
                {isSharer && r.status === 'pending' && (
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" variant="secondary" icon={X} loading={busy === `rej${r.id}`}
                      onClick={() => run(`rej${r.id}`, () => mealshareService.rejectRequest(r.id), 'Request declined.')}>Decline</Button>
                    <Button size="sm" icon={Check} loading={busy === `app${r.id}`}
                      onClick={() => run(`app${r.id}`, () => mealshareService.approveRequest(r.id), 'Approved — food reserved.')}>Approve</Button>
                  </div>
                )}
                {isSharer && r.status === 'approved' && (
                  <div className="mt-3">
                    <Button size="sm" icon={PackageCheck} loading={busy === `cmp${r.id}`}
                      onClick={() => run(`cmp${r.id}`, () => mealshareService.completeRequest(r.id), 'Pickup confirmed.')}>Confirm pickup</Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
