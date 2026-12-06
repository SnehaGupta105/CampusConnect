import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, HandHelping, Check, X, PackageCheck, Gift } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Textarea from '@/components/ui/Textarea'
import Skeleton from '@/components/ui/Skeleton'
import {
  donationService, DONATION_STATUS_LABELS, DONATION_STATUS_TONE, REQUEST_STATUS_LABELS,
} from '@/services/donationService'
import { unwrapList } from '@/services/campusService'
import { parseApiError } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import { useToast } from '@/hooks/useToast'

export default function DonationDetailPage() {
  const { id } = useParams()
  const [item, setItem] = useState(null)
  const [requests, setRequests] = useState([])
  const [notFound, setNotFound] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(null)
  const userEmail = useAuthStore((s) => s.user?.email)
  const toast = useToast()

  const load = useCallback(() => {
    donationService.retrieve(id).then((r) => setItem(r.data)).catch(() => setNotFound(true))
    donationService.listRequests({ donation: id }).then((r) => setRequests(unwrapList(r.data))).catch(() => setRequests([]))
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
    return <div className="mx-auto max-w-2xl"><Card><p className="text-sm text-secondary">This item doesn't exist or you don't have access to it.</p></Card></div>
  }
  if (!item) {
    return <div className="mx-auto max-w-2xl space-y-4"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-40 w-full" /></div>
  }

  const isDonor = item.donor_email === userEmail
  const myPending = requests.find((r) => r.status === 'pending' && !isDonor)

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link to="/donations" className="inline-flex items-center gap-1.5 text-sm text-muted-token hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> Back to Donation Hub
      </Link>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-bold text-primary">{item.title}</h1>
            <p className="mt-1 text-xs text-muted-token">Shared by {item.donor_name} · Qty {item.quantity} · {item.condition.replace('_', ' ')}</p>
            <p className="mt-1 text-xs text-muted-token">Pickup: {item.pickup_location}</p>
          </div>
          <div className="flex gap-2">
            <Badge tone="neutral">{item.category}</Badge>
            <Badge tone={DONATION_STATUS_TONE[item.status]}>{DONATION_STATUS_LABELS[item.status]}</Badge>
          </div>
        </div>
        {item.description && <p className="mt-4 text-sm text-secondary">{item.description}</p>}
        {item.image && <img src={item.image} alt="" className="mt-4 max-h-64 w-full rounded-lg object-cover" />}

        {!isDonor && item.status === 'available' && !myPending && (
          <div className="mt-5 space-y-3 border-t border-[var(--border-subtle)] pt-5">
            <Textarea rows={2} label="Message to the donor (optional)" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Why would this help you?" />
            <Button icon={HandHelping} loading={busy === 'request'}
              onClick={() => run('request', () => donationService.createRequest(item.id, message), 'Request sent to the donor.')}>
              Request this item
            </Button>
          </div>
        )}
        {myPending && (
          <p className="mt-5 rounded-lg bg-[var(--bg-muted)] px-3.5 py-2.5 text-sm text-secondary">You've requested this item — waiting for the donor to respond.</p>
        )}
      </Card>

      {requests.length > 0 && (
        <Card>
          <h2 className="text-sm font-semibold text-primary">{isDonor ? 'Requests for this item' : 'Your request'}</h2>
          <ul className="mt-4 space-y-3">
            {requests.map((r) => (
              <li key={r.id} className="rounded-lg border border-[var(--border-subtle)] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-primary">{r.requester_name}</p>
                    {r.message && <p className="mt-0.5 text-xs text-muted-token">"{r.message}"</p>}
                  </div>
                  <Badge tone={DONATION_STATUS_TONE[r.status]}>{REQUEST_STATUS_LABELS[r.status]}</Badge>
                </div>
                {isDonor && r.status === 'pending' && (
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" variant="secondary" icon={X} loading={busy === `rej${r.id}`}
                      onClick={() => run(`rej${r.id}`, () => donationService.rejectRequest(r.id), 'Request declined.')}>Decline</Button>
                    <Button size="sm" icon={Check} loading={busy === `app${r.id}`}
                      onClick={() => run(`app${r.id}`, () => donationService.approveRequest(r.id), 'Approved — item reserved.')}>Approve</Button>
                  </div>
                )}
                {isDonor && r.status === 'approved' && (
                  <div className="mt-3">
                    <Button size="sm" icon={PackageCheck} loading={busy === `cmp${r.id}`}
                      onClick={() => run(`cmp${r.id}`, () => donationService.completeRequest(r.id), 'Marked as collected.')}>Mark as collected</Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {isDonor && requests.length === 0 && (
        <Card><div className="flex items-center gap-2 text-sm text-muted-token"><Gift className="h-4 w-4" /> No requests yet — you'll see them here.</div></Card>
      )}
    </div>
  )
}
