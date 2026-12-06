import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ClipboardList, Check, X, PackageCheck } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import { lostFoundService, CLAIM_STATUS_LABELS, STATUS_TONE } from '@/services/lostFoundService'
import { unwrapList } from '@/services/campusService'
import { parseApiError } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import { useToast } from '@/hooks/useToast'

export default function ClaimsPage() {
  const [claims, setClaims] = useState(null)
  const [actingId, setActingId] = useState(null)
  const userEmail = useAuthStore((s) => s.user?.email)
  const profile = useAuthStore((s) => s.user?.profile)
  const toast = useToast()

  function load() {
    lostFoundService.listClaims().then((r) => setClaims(unwrapList(r.data))).catch(() => setClaims([]))
  }

  useEffect(load, [])

  async function decide(id, approve) {
    setActingId(id)
    try {
      await lostFoundService.decideClaim(id, approve, approve ? 'Details match.' : 'Details do not match.')
      toast.success(approve ? 'Claim approved.' : 'Claim rejected.')
      load()
    } catch (error) {
      toast.error(parseApiError(error).message)
    } finally {
      setActingId(null)
    }
  }

  async function complete(id) {
    setActingId(id)
    try {
      await lostFoundService.completeClaim(id)
      toast.success('Handover confirmed.')
      load()
    } catch (error) {
      toast.error(parseApiError(error).message)
    } finally {
      setActingId(null)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to="/lost-found" className="inline-flex items-center gap-1.5 text-sm text-muted-token hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> Back to ReConnect
      </Link>

      <div>
        <h1 className="font-display text-xl font-bold text-primary">My claims</h1>
        <p className="mt-1 text-sm text-muted-token">Claims you've filed, and claims on items you found.</p>
      </div>

      {claims === null && <div className="space-y-3"><Skeleton className="h-20 w-full" /><Skeleton className="h-20 w-full" /></div>}

      {claims?.length === 0 && (
        <Card><EmptyState icon={ClipboardList} title="No claims yet" description="Claims you file or receive will show up here." /></Card>
      )}

      {claims && claims.length > 0 && (
        <div className="space-y-3">
          {claims.map((c) => {
            const isFinder = c.found_item_finder_email
              ? c.found_item_finder_email === userEmail
              : profile?.role === 'admin'
            const isReviewer = isFinder && c.status === 'pending'
            return (
              <Card key={c.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-primary">{c.found_item_name}</p>
                    <p className="mt-1 text-xs text-muted-token">Claimed by {c.claimant_name}</p>
                    <p className="mt-2 text-sm text-secondary">"{c.verification_answer}"</p>
                    {c.review_note && <p className="mt-1 text-xs text-muted-token">Review note: {c.review_note}</p>}
                  </div>
                  <Badge tone={STATUS_TONE[c.status]}>{CLAIM_STATUS_LABELS[c.status]}</Badge>
                </div>

                {isReviewer && (
                  <div className="mt-4 flex gap-2 border-t border-[var(--border-subtle)] pt-4">
                    <Button size="sm" variant="secondary" icon={X} loading={actingId === c.id} onClick={() => decide(c.id, false)}>Reject</Button>
                    <Button size="sm" icon={Check} loading={actingId === c.id} onClick={() => decide(c.id, true)}>Approve</Button>
                  </div>
                )}
                {isFinder && c.status === 'approved' && (
                  <div className="mt-4 border-t border-[var(--border-subtle)] pt-4">
                    <Button size="sm" icon={PackageCheck} loading={actingId === c.id} onClick={() => complete(c.id)}>Confirm handover</Button>
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
