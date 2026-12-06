import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Building2, Phone, DoorOpen, Wrench, CalendarClock, ShieldAlert } from 'lucide-react'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Tabs from '@/components/ui/Tabs'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import AnnouncementCard from '@/components/dashboard/AnnouncementCard'
import HostelLeaveTab from './HostelLeaveTab'
import HostelRoomTab from './HostelRoomTab'
import HostelInfoTab from './HostelInfoTab'
import { hostelService } from '@/services/hostelService'
import { announcementService } from '@/services/announcementService'
import { unwrapList } from '@/services/campusService'
import { formatRange } from '@/utils/datetime'

export default function HostelPage() {
  const [params, setParams] = useSearchParams()
  const [overview, setOverview] = useState(null)
  const [denied, setDenied] = useState(false)
  const tab = ['overview', 'notices', 'leave', 'requests', 'info'].includes(params.get('tab')) ? params.get('tab') : 'overview'
  const setTab = (t) => setParams(t === 'overview' ? {} : { tab: t })

  useEffect(() => {
    hostelService.overview().then((r) => setOverview(r.data)).catch((e) => e.response?.status === 403 && setDenied(true))
  }, [tab])

  if (denied) {
    return (
      <div className="mx-auto max-w-xl"><Card><EmptyState icon={ShieldAlert} title="Hostel residents only" description="This section is available to students who live in a hostel. If that's you, update your hostel details in your profile." /></Card></div>
    )
  }
  if (!overview) return <div className="mx-auto max-w-4xl space-y-4"><Skeleton className="h-10 w-1/3" /><Skeleton className="h-40" /></div>

  const staff = overview.is_staff
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 dark:bg-brand-900/30"><Building2 className="h-5 w-5 text-brand-600 dark:text-brand-300" /></div>
        <div>
          <h1 className="font-display text-xl font-bold text-primary">Hostel{overview.hostel ? ` · ${overview.hostel.name}` : ''}</h1>
          <p className="text-sm text-muted-token">{staff ? 'Manage leave, room requests and hostel information.' : 'Notices, leave, room requests and hostel information.'}</p>
        </div>
      </div>

      <Tabs value={tab} onChange={setTab} tabs={[
        { key: 'overview', label: 'Overview' }, { key: 'notices', label: 'Notices' },
        { key: 'leave', label: staff ? 'Leave requests' : 'Leave', badge: staff ? overview.pending_leave : 0 },
        { key: 'requests', label: staff ? 'Room requests' : 'Room', badge: staff ? overview.pending_room_requests : 0 },
        { key: 'info', label: 'Rules & contacts' },
      ]} />

      {tab === 'overview' && <Overview overview={overview} setTab={setTab} />}
      {tab === 'notices' && <Notices />}
      {tab === 'leave' && <HostelLeaveTab staff={staff} />}
      {tab === 'requests' && <HostelRoomTab staff={staff} />}
      {tab === 'info' && <HostelInfoTab staff={staff} />}
    </div>
  )
}

function Overview({ overview, setTab }) {
  const [notices, setNotices] = useState(null)
  useEffect(() => {
    announcementService.list({ type: 'hostel' }).then((r) => setNotices(unwrapList(r.data).slice(0, 3))).catch(() => setNotices([]))
  }, [])
  const h = overview.hostel
  const staff = overview.is_staff

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        {!staff && (
          <Card>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-token">Your hostel</p>
            {h ? (
              <>
                <p className="mt-2 text-sm font-semibold text-primary">{h.name} <span className="font-normal text-muted-token">({h.type})</span></p>
                <p className="mt-1 flex items-center gap-2 text-sm text-secondary"><DoorOpen className="h-4 w-4 text-muted-token" />{overview.room ? `Room ${overview.room}` : 'Room not set — add it in your profile'}</p>
                {h.warden_name || h.warden_contact ? (
                  <p className="mt-1 flex items-center gap-2 text-sm text-secondary"><Phone className="h-4 w-4 text-muted-token" />Warden: {h.warden_name || '—'}{' '}
                    {h.warden_contact && <a href={`tel:${h.warden_contact}`} className="text-brand-600 hover:underline">{h.warden_contact}</a>}</p>
                ) : <p className="mt-1 text-xs text-muted-token">Warden details haven't been added yet.</p>}
              </>
            ) : <p className="mt-2 text-sm text-muted-token">No hostel set on your profile.</p>}
          </Card>
        )}
        <Card>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-token">{staff ? 'Waiting for you' : 'Your requests'}</p>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <button onClick={() => setTab('leave')} className="rounded-lg bg-[var(--bg-muted)] p-3 text-left"><p className="font-display text-2xl font-bold text-primary">{overview.pending_leave}</p><p className="text-xs text-muted-token">pending leave</p></button>
            <button onClick={() => setTab('requests')} className="rounded-lg bg-[var(--bg-muted)] p-3 text-left"><p className="font-display text-2xl font-bold text-primary">{overview.pending_room_requests}</p><p className="text-xs text-muted-token">pending room requests</p></button>
          </div>
          {overview.upcoming_leave?.[0] && (
            <p className="mt-3 flex items-center gap-2 text-xs text-secondary"><CalendarClock className="h-4 w-4" />Approved: {overview.upcoming_leave[0].type_label} · {formatRange(overview.upcoming_leave[0].from_at, overview.upcoming_leave[0].to_at)}</p>
          )}
        </Card>
      </div>

      {!staff && (
        <div className="flex flex-wrap gap-2">
          <Button as={Link} to="/campus-fix/new?category=hostel_maintenance" icon={Wrench}>Report a maintenance issue</Button>
          <Button variant="secondary" onClick={() => setTab('leave')}>Request leave / outing</Button>
          <Button variant="secondary" onClick={() => setTab('requests')}>Room request</Button>
        </div>
      )}

      <div className="space-y-3">
        <div className="flex items-center justify-between"><h2 className="text-sm font-semibold text-primary">Latest hostel notices</h2><button onClick={() => setTab('notices')} className="text-xs font-medium text-brand-600 hover:underline">See all</button></div>
        {notices === null && <Skeleton className="h-16" />}
        {notices?.length === 0 && <Card><p className="text-sm text-muted-token">No hostel notices yet.</p></Card>}
        {notices?.map((a) => <AnnouncementCard key={a.id} a={a} onRead={(x) => announcementService.markRead(x.id).catch(() => {})} />)}
      </div>
    </div>
  )
}

function Notices() {
  const [rows, setRows] = useState(null)
  useEffect(() => { announcementService.list({ type: 'hostel' }).then((r) => setRows(unwrapList(r.data))).catch(() => setRows([])) }, [])
  return (
    <div className="space-y-3">
      {rows === null && <Skeleton className="h-20" />}
      {rows?.length === 0 && <Card><EmptyState icon={Building2} title="No hostel notices" description="Notices from your warden will appear here." /></Card>}
      {rows?.map((a) => <AnnouncementCard key={a.id} a={a} onRead={(x) => announcementService.markRead(x.id).catch(() => {})} />)}
    </div>
  )
}
