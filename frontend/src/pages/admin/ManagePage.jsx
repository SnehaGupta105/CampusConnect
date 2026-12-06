import { useCallback, useEffect, useState } from 'react'
import { Plus, Trash2, Power, Check } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import Tabs from '@/components/ui/Tabs'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import ErrorBanner from '@/components/ui/ErrorBanner'
import { adminService } from '@/services/adminService'
import { parseApiError } from '@/services/api'
import { useToast } from '@/hooks/useToast'

const STAFF_ROLES = [['', 'Administrators only'], ['faculty', 'Faculty'], ['tp_cell', 'T&P Cell'], ['account_office', 'Account Office'], ['hostel_staff', 'Hostel Staff'], ['mess_staff', 'Mess Staff'], ['maintenance_staff', 'Maintenance Staff']]

/** Shared list + add + activate/deactivate + delete behaviour for one managed collection. */
function useCollection(kind) {
  const [rows, setRows] = useState(null)
  const toast = useToast()
  const load = useCallback(() => { adminService.list(kind).then((r) => setRows(r.data)).catch(() => setRows([])) }, [kind])
  useEffect(load, [load])
  const run = async (fn, ok) => { try { await fn(); if (ok) toast.success(ok); load(); return true } catch (e) { toast.error(parseApiError(e).message); return false } }
  return {
    rows, load,
    add: (data, label) => run(() => adminService.create(kind, data), `${label} added.`),
    toggle: (row) => run(() => adminService.update(kind, row.id, { is_active: !row.is_active }), row.is_active ? 'Deactivated.' : 'Reactivated.'),
    remove: (row) => run(() => adminService.remove(kind, row.id), 'Deleted.'),
  }
}

function RowActions({ row, c }) {
  return (
    <div className="flex shrink-0 gap-2">
      <Button size="sm" variant="secondary" icon={Power} onClick={() => c.toggle(row)}>{row.is_active ? 'Deactivate' : 'Reactivate'}</Button>
      <Button size="sm" variant="secondary" icon={Trash2} aria-label={`Delete ${row.name}`} onClick={() => c.remove(row)} />
    </div>
  )
}

function Departments() {
  const c = useCollection('departments')
  const [f, setF] = useState({ name: '', code: '' })
  async function add(e) { e.preventDefault(); if (await c.add(f, 'Department')) setF({ name: '', code: '' }) }
  return (
    <div className="space-y-5">
      <Card><form onSubmit={add} className="flex flex-wrap items-end gap-4">
        <Input label="Department name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <Input label="Code" required placeholder="e.g. CSE" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} className="w-32" />
        <Button type="submit" icon={Plus}>Add department</Button>
      </form></Card>
      {c.rows === null && <Skeleton className="h-32" />}
      {c.rows?.length === 0 && <Card><EmptyState icon={Plus} title="No departments yet" description="Students pick from these when they register." /></Card>}
      {c.rows?.length > 0 && <Card className="divide-y divide-[var(--border-subtle)] p-0">{c.rows.map((d) => (
        <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <div><p className="text-sm font-medium text-primary">{d.name} <span className="text-xs text-muted-token">({d.code})</span></p><p className="text-xs text-muted-token">{d.people} {d.people === 1 ? 'person' : 'people'}{!d.is_active && ' · hidden from registration'}</p></div>
          <RowActions row={d} c={c} />
        </div>))}</Card>}
    </div>
  )
}

function Hostels() {
  const c = useCollection('hostels')
  const toast = useToast()
  const [f, setF] = useState({ name: '', hostel_type: 'boys', warden_name: '', warden_contact: '' })
  const [roomsFor, setRoomsFor] = useState(null)
  const [roomText, setRoomText] = useState('')
  async function add(e) { e.preventDefault(); if (await c.add(f, 'Hostel')) setF({ name: '', hostel_type: 'boys', warden_name: '', warden_contact: '' }) }
  async function addRooms(h) {
    const rooms = roomText.split(/[\n,]+/).map((r) => r.trim()).filter(Boolean)
    if (!rooms.length) return
    try { const { data } = await adminService.addRooms(h.id, rooms); toast.success(`${data.added} room${data.added === 1 ? '' : 's'} added${data.skipped_existing ? `, ${data.skipped_existing} already existed` : ''}.`); setRoomText(''); setRoomsFor(null); c.load() }
    catch (e) { toast.error(parseApiError(e).message) }
  }
  return (
    <div className="space-y-5">
      <Card><form onSubmit={add} className="grid gap-4 sm:grid-cols-4">
        <Input label="Hostel name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <Select label="Type" value={f.hostel_type} onChange={(e) => setF({ ...f, hostel_type: e.target.value })}><option value="boys">Boys</option><option value="girls">Girls</option><option value="other">Other</option></Select>
        <Input label="Warden" value={f.warden_name} onChange={(e) => setF({ ...f, warden_name: e.target.value })} />
        <Input label="Warden phone" value={f.warden_contact} onChange={(e) => setF({ ...f, warden_contact: e.target.value })} />
        <div className="sm:col-span-4"><Button type="submit" icon={Plus}>Add hostel</Button></div>
      </form></Card>
      {c.rows === null && <Skeleton className="h-32" />}
      {c.rows?.length === 0 && <Card><EmptyState icon={Plus} title="No hostels yet" description="Residents choose their hostel and room when they register." /></Card>}
      {c.rows?.map((h) => (
        <Card key={h.id}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-primary">{h.name} <Badge tone="neutral">{h.hostel_type}</Badge> {!h.is_active && <Badge tone="warning">hidden</Badge>}</p>
              <p className="mt-0.5 text-xs text-muted-token">{h.residents} resident{h.residents === 1 ? '' : 's'} · {h.room_count} room{h.room_count === 1 ? '' : 's'}{h.warden_name ? ` · Warden: ${h.warden_name}` : ''}{h.warden_contact ? ` (${h.warden_contact})` : ''}</p>
            </div>
            <div className="flex gap-2"><Button size="sm" variant="secondary" onClick={() => setRoomsFor(roomsFor === h.id ? null : h.id)}>Add rooms</Button><RowActions row={h} c={c} /></div>
          </div>
          {roomsFor === h.id && (
            <div className="mt-4 space-y-3 border-t border-[var(--border-subtle)] pt-4">
              <Textarea label="Room numbers" rows={2} placeholder="101, 102, 103 — or one per line" value={roomText} onChange={(e) => setRoomText(e.target.value)} hint="Rooms that already exist are skipped." />
              <Button size="sm" icon={Check} onClick={() => addRooms(h)}>Add</Button>
            </div>
          )}
        </Card>
      ))}
    </div>
  )
}

function Queues() {
  const c = useCollection('queues')
  const [f, setF] = useState({ name: '', prefix: '', description: '', staff_role: '', default_service_minutes: 6 })
  async function add(e) { e.preventDefault(); if (await c.add({ ...f, default_service_minutes: Number(f.default_service_minutes) }, 'Queue')) setF({ name: '', prefix: '', description: '', staff_role: '', default_service_minutes: 6 }) }
  return (
    <div className="space-y-5">
      <Card><form onSubmit={add} className="grid gap-4 sm:grid-cols-5">
        <Input label="Office name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <Input label="Token letter" required maxLength={2} placeholder="A" value={f.prefix} onChange={(e) => setF({ ...f, prefix: e.target.value })} />
        <Select label="Operated by" value={f.staff_role} onChange={(e) => setF({ ...f, staff_role: e.target.value })}>{STAFF_ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
        <Input label="Minutes per visit" type="number" min={1} value={f.default_service_minutes} onChange={(e) => setF({ ...f, default_service_minutes: e.target.value })} />
        <Input label="Description" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        <div className="sm:col-span-5"><Button type="submit" icon={Plus}>Add queue</Button></div>
      </form></Card>
      {c.rows === null && <Skeleton className="h-32" />}
      {c.rows?.length > 0 && <Card className="divide-y divide-[var(--border-subtle)] p-0">{c.rows.map((q) => (
        <div key={q.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <div><p className="text-sm font-medium text-primary">{q.name} <span className="text-xs text-muted-token">· token {q.prefix}</span> {!q.is_active && <Badge tone="warning">hidden</Badge>}</p>
            <p className="text-xs text-muted-token">{STAFF_ROLES.find(([v]) => v === q.staff_role)?.[1] || q.staff_role} · ~{q.default_service_minutes} min/visit · {q.tokens_issued} token{q.tokens_issued === 1 ? '' : 's'} issued</p></div>
          <RowActions row={q} c={c} />
        </div>))}</Card>}
    </div>
  )
}

function College() {
  const [f, setF] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  useEffect(() => { adminService.getCollege().then((r) => setF(r.data)).catch(() => setError('Could not load college details.')) }, [])
  async function save(e) {
    e.preventDefault(); setBusy(true); setError('')
    try { const { data } = await adminService.updateCollege(f); setF(data); toast.success('College details saved.') } catch (err) { setError(parseApiError(err).message) } finally { setBusy(false) }
  }
  if (!f) return error ? <ErrorBanner>{error}</ErrorBanner> : <Skeleton className="h-48" />
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <Card><form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
      <ErrorBanner>{error}</ErrorBanner>
      <Input label="College name" required value={f.name} onChange={set('name')} />
      <Input label="Code" value={f.code} disabled hint="The code identifies your college and can't be changed here." />
      <Input label="City" value={f.city} onChange={set('city')} /><Input label="State" value={f.state} onChange={set('state')} />
      <Input label="Contact email" type="email" value={f.contact_email} onChange={set('contact_email')} /><Input label="Contact phone" value={f.contact_phone} onChange={set('contact_phone')} />
      <div className="sm:col-span-2"><Textarea label="Address" rows={2} value={f.address} onChange={set('address')} /></div>
      <div className="sm:col-span-2"><Button type="submit" loading={busy}>Save details</Button></div>
    </form></Card>
  )
}

export default function ManagePage() {
  const [tab, setTab] = useState('departments')
  return (
    <div className="space-y-5">
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'departments', label: 'Departments' }, { key: 'hostels', label: 'Hostels & rooms' }, { key: 'queues', label: 'Queues' }, { key: 'college', label: 'College' }]} />
      {tab === 'departments' && <Departments />}
      {tab === 'hostels' && <Hostels />}
      {tab === 'queues' && <Queues />}
      {tab === 'college' && <College />}
      <p className="text-xs text-muted-token">Everything you change here is recorded in the audit log. New colleges are created by a platform administrator in the Django admin.</p>
    </div>
  )
}
