import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, HeartPulse, Phone, Check, CheckCircle2, XCircle } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Skeleton from '@/components/ui/Skeleton'
import {
  bloodService, URGENCY_TONE, BLOOD_STATUS_LABELS, BLOOD_STATUS_TONE, RESPONSE_STATUS_LABELS,
} from '@/services/bloodService'
import { parseApiError } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import { useToast } from '@/hooks/useToast'

export default function BloodRequestDetailPage() {
  const { id } = useParams()
  const [req, setReq] = useState(null)
  const [responses, setResponses] = useState([])
  const [notFound, setNotFound] = useState(false)
  const [busy, setBusy] = useState(null)
  const userEmail = useAuthStore((s) => s.user?.email)
  const toast = useToast()

  const load = useCallback(async () => {
    try {
      const { data } = await bloodService.retrieveRequest(id)
      setReq(data)
      if (data.requester_email === userEmail) {
        const res = await bloodService.listResponses(id)
        setResponses(res.data)
      }
    } catch {
      setNotFound(true)
    }
  }, [id, userEmail])

  useEffect(() => { load() }, [load])

  async function run(key, fn, successMsg) {
    setBusy(key)
    try {
      await fn()
      toast.success(successMsg)
      await load()
    } catch (error) {
      toast.error(parseApiError(error).message)
    } finally {
      setBusy(null)
    }
  }

  if (notFound) {
    return <div className="mx-auto max-w-2xl"><Card><p className="text-sm text-secondary">This request doesn't exist or you don't have access to it.</p></Card></div>
  }
  if (!req) {
    return <div className="mx-auto max-w-2xl space-y-4"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-40 w-full" /></div>
  }

  const isRequester = req.requester_email === userEmail
  const open = req.status === 'open'

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link to="/blood" className="inline-flex items-center gap-1.5 text-sm text-muted-token hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> Back to Blood Connect
      </Link>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-red-50 font-display text-lg font-bold text-red-600 dark:bg-red-900/30 dark:text-red-300">
              {req.blood_group_needed}
            </div>
            <div>
              <h1 className="font-display text-lg font-bold text-primary">{req.units_needed} unit{req.units_needed > 1 ? 's' : ''} needed</h1>
              <p className="text-xs text-muted-token">Requested by {req.requester_name}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Badge tone={URGENCY_TONE[req.urgency]}>{req.urgency}</Badge>
            <Badge tone={BLOOD_STATUS_TONE[req.status]}>{BLOOD_STATUS_LABELS[req.status]}</Badge>
          </div>
        </div>

        <dl className="mt-4 space-y-1.5 text-sm">
          {req.patient_name && <div className="flex gap-2"><dt className="text-muted-token">Patient:</dt><dd className="text-secondary">{req.patient_name}</dd></div>}
          {req.hospital && <div className="flex gap-2"><dt className="text-muted-token">Location:</dt><dd className="text-secondary">{req.hospital}</dd></div>}
          {req.contact_note && <div className="flex gap-2"><dt className="text-muted-token">Note:</dt><dd className="text-secondary">{req.contact_note}</dd></div>}
        </dl>

        {!isRequester && open && (
          <div className="mt-5 border-t border-[var(--border-subtle)] pt-5">
            <p className="mb-3 text-xs text-muted-token">By responding you agree to share your name and phone number with the requester.</p>
            <Button icon={HeartPulse} loading={busy === 'respond'}
              onClick={() => run('respond', () => bloodService.respondToRequest(id), 'Thank you! The requester can now contact you.')}>
              I can donate
            </Button>
          </div>
        )}

        {isRequester && open && (
          <div className="mt-5 flex gap-2 border-t border-[var(--border-subtle)] pt-5">
            <Button size="sm" variant="secondary" icon={XCircle} loading={busy === 'close'}
              onClick={() => run('close', () => bloodService.closeRequest(id, false), 'Request closed.')}>Close request</Button>
            <Button size="sm" icon={CheckCircle2} loading={busy === 'fulfil'}
              onClick={() => run('fulfil', () => bloodService.closeRequest(id, true), 'Marked as fulfilled.')}>Mark fulfilled</Button>
          </div>
        )}
      </Card>

      {isRequester && (
        <Card>
          <h2 className="text-sm font-semibold text-primary">Donor responses ({responses.length})</h2>
          {responses.length === 0 ? (
            <p className="mt-3 text-sm text-muted-token">No responses yet. Donors who volunteer will appear here with their contact details.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {responses.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] p-3.5">
                  <div>
                    <p className="text-sm font-medium text-primary">{r.donor_name} · {r.donor_blood_group}</p>
                    <a href={`tel:${r.donor_phone}`} className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-brand-600 hover:underline">
                      <Phone className="h-3 w-3" /> {r.donor_phone}
                    </a>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={r.status === 'confirmed' ? 'success' : 'neutral'}>{RESPONSE_STATUS_LABELS[r.status]}</Badge>
                    {r.status === 'offered' && open && (
                      <Button size="sm" icon={Check} loading={busy === `c${r.id}`}
                        onClick={() => run(`c${r.id}`, () => bloodService.confirmResponse(id, r.id), 'Donor confirmed.')}>Confirm</Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  )
}
