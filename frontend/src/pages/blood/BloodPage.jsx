import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Droplet, Search, HeartPulse } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Select from '@/components/ui/Select'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import {
  bloodService, BLOOD_GROUPS, URGENCY_TONE, BLOOD_STATUS_LABELS, BLOOD_STATUS_TONE,
} from '@/services/bloodService'
import { unwrapList } from '@/services/campusService'
import { parseApiError } from '@/services/api'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/utils/cn'

export default function BloodPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-primary">Blood Connect</h1>
          <p className="mt-1 text-sm text-muted-token">Campus blood donors and requests, with privacy built in.</p>
        </div>
        <Button as={Link} to="/blood/new" icon={Plus}>Request blood</Button>
      </div>
      <DonorCard />
      <OpenRequests />
      <DonorSearch />
    </div>
  )
}

function DonorCard() {
  const [donor, setDonor] = useState(null)
  const [group, setGroup] = useState('O+')
  const [busy, setBusy] = useState(false)
  const toast = useToast()

  useEffect(() => {
    bloodService.getMyDonorProfile().then((r) => setDonor(r.data)).catch(() => setDonor({ registered: false }))
  }, [])

  async function register() {
    setBusy(true)
    try {
      const { data } = await bloodService.registerAsDonor({ blood_group: group, is_available: true })
      setDonor(data)
      toast.success('You\'re registered as a donor. Your contact details are only shared when you respond to a request.')
    } catch (error) {
      toast.error(parseApiError(error).message)
    } finally {
      setBusy(false)
    }
  }

  async function toggle() {
    setBusy(true)
    try {
      const { data } = await bloodService.updateMyDonorProfile({ is_available: !donor.is_available })
      setDonor(data)
    } catch (error) {
      toast.error(parseApiError(error).message)
    } finally {
      setBusy(false)
    }
  }

  if (!donor) return <Skeleton className="h-24 w-full" />

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-50 dark:bg-red-900/30">
            <HeartPulse className="h-5 w-5 text-red-500" />
          </div>
          {donor.registered ? (
            <div>
              <p className="text-sm font-semibold text-primary">You're a registered donor · {donor.blood_group}</p>
              <p className="text-xs text-muted-token">
                {donor.is_available ? 'Visible as available to compatible requests.' : 'Currently hidden — you won\'t appear in searches.'}
              </p>
            </div>
          ) : (
            <div>
              <p className="text-sm font-semibold text-primary">Become a donor</p>
              <p className="text-xs text-muted-token">Opt in to help. Only your name and blood group are visible — contact details are shared only when you respond to a request.</p>
            </div>
          )}
        </div>
        {donor.registered ? (
          <Button size="sm" variant="secondary" loading={busy} onClick={toggle}>
            {donor.is_available ? 'Mark unavailable' : 'Mark available'}
          </Button>
        ) : (
          <div className="flex items-center gap-2">
            <Select value={group} onChange={(e) => setGroup(e.target.value)} className="w-24">
              {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
            </Select>
            <Button size="sm" loading={busy} onClick={register}>Register</Button>
          </div>
        )}
      </div>
    </Card>
  )
}

function OpenRequests() {
  const [rows, setRows] = useState(null)

  const load = useCallback(() => {
    bloodService.listRequests({ status: 'open' }).then((r) => setRows(unwrapList(r.data))).catch(() => setRows([]))
  }, [])
  useEffect(load, [load])

  return (
    <div className="space-y-3">
      <h2 className="text-sm font-semibold text-primary">Open requests</h2>
      {rows === null && <Skeleton className="h-20 w-full" />}
      {rows?.length === 0 && <Card><EmptyState icon={Droplet} title="No open requests" description="Everything's covered right now." /></Card>}
      {rows?.map((r) => (
        <Link key={r.id} to={`/blood/${r.id}`}>
          <Card className="transition-transform duration-150 hover:-translate-y-0.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-red-50 font-display text-sm font-bold text-red-600 dark:bg-red-900/30 dark:text-red-300">
                  {r.blood_group_needed}
                </div>
                <div>
                  <p className="text-sm font-semibold text-primary">{r.units_needed} unit{r.units_needed > 1 ? 's' : ''} needed{r.hospital ? ` · ${r.hospital}` : ''}</p>
                  <p className="text-xs text-muted-token">Requested by {r.requester_name} · {r.response_count} response{r.response_count === 1 ? '' : 's'}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <Badge tone={URGENCY_TONE[r.urgency]}>{r.urgency}</Badge>
                <Badge tone={BLOOD_STATUS_TONE[r.status]}>{BLOOD_STATUS_LABELS[r.status]}</Badge>
              </div>
            </div>
          </Card>
        </Link>
      ))}
    </div>
  )
}

function DonorSearch() {
  const [group, setGroup] = useState('')
  const [results, setResults] = useState(null)

  useEffect(() => {
    if (!group) return
    let cancelled = false
    bloodService.searchCompatibleDonors(group)
      .then((r) => !cancelled && setResults({ group, rows: unwrapList(r.data) }))
      .catch(() => !cancelled && setResults({ group, rows: [] }))
    return () => { cancelled = true }
  }, [group])

  const current = group && results?.group === group ? results.rows : null

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-primary">Find compatible donors</h2>
          <p className="text-xs text-muted-token">Shows name and blood group only. To reach a donor, post a request — they choose whether to respond.</p>
        </div>
        <Select value={group} onChange={(e) => setGroup(e.target.value)} className="w-40">
          <option value="">Needed group…</option>
          {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
        </Select>
      </div>

      {group && current === null && <Skeleton className="mt-4 h-12 w-full" />}
      {group && current?.length === 0 && <div className="mt-4"><EmptyState icon={Search} title="No available donors" description={`No one compatible with ${group} is available right now.`} /></div>}
      {current && current.length > 0 && (
        <ul className="mt-4 divide-y divide-[var(--border-subtle)]">
          {current.map((d) => (
            <li key={d.id} className="flex items-center justify-between py-2.5">
              <span className="text-sm text-secondary">{d.donor_name}</span>
              <span className={cn('rounded-md bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-600 dark:bg-red-900/30 dark:text-red-300')}>{d.blood_group}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
