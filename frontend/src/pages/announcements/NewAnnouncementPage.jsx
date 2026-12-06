import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Send, Users } from 'lucide-react'
import Card from '@/components/ui/Card'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import Button from '@/components/ui/Button'
import ErrorBanner from '@/components/ui/ErrorBanner'
import { announcementService, HOSTEL_SCOPES, TARGET_ROLES } from '@/services/announcementService'
import { campusService, unwrapList } from '@/services/campusService'
import { parseApiError } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import { useToast } from '@/hooks/useToast'

const RESIDENT_ONLY = ['hostel', 'mess']
const FACULTY_OWN_DEPT = ['academic', 'department']

function CheckGroup({ label, options, selected, onToggle, hint }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-primary">{label}</legend>
      {hint && <p className="mt-0.5 text-xs text-muted-token">{hint}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map(([value, text]) => (
          <label key={value} className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs ${selected.includes(value) ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-200' : 'border-[var(--border-subtle)] text-secondary'}`}>
            <input type="checkbox" className="hidden" checked={selected.includes(value)} onChange={() => onToggle(value)} />
            {text}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export default function NewAnnouncementPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const profile = useAuthStore((s) => s.user?.profile)
  const [types, setTypes] = useState(null)
  const [departments, setDepartments] = useState([])
  const [hostels, setHostels] = useState([])
  const [f, setF] = useState({ type: '', title: '', body: '', hostel_scope: 'any', depts: [], roles: [], hostels: [], is_pinned: false, expires_at: '' })
  const [audience, setAudience] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (patch) => setF((prev) => ({ ...prev, ...patch }))
  const toggle = (key, value) => setF((prev) => ({ ...prev, [key]: prev[key].includes(value) ? prev[key].filter((x) => x !== value) : [...prev[key], value] }))

  useEffect(() => {
    announcementService.postTypes().then((r) => { setTypes(r.data); if (r.data[0]) set({ type: r.data[0].value }) }).catch(() => setTypes([]))
    if (profile?.college) {
      campusService.listDepartments(profile.college).then((r) => setDepartments(unwrapList(r.data))).catch(() => {})
      campusService.listHostels(profile.college).then((r) => setHostels(unwrapList(r.data))).catch(() => {})
    }
  }, [profile?.college])

  const isFaculty = profile?.role === 'faculty'
  const residentOnly = RESIDENT_ONLY.includes(f.type)
  const ownDeptOnly = isFaculty && FACULTY_OWN_DEPT.includes(f.type)

  const payload = useMemo(() => ({
    type: f.type || 'general',
    hostel_scope: residentOnly ? 'residents' : f.hostel_scope,
    target_departments: ownDeptOnly ? [] : f.depts,
    target_roles: f.roles,
    target_hostels: f.hostels,
  }), [f, residentOnly, ownDeptOnly])

  // Live audience preview (debounced) — same rules the server uses to decide who sees the notice.
  useEffect(() => {
    if (!f.type) return undefined
    let cancelled = false
    const t = setTimeout(() => {
      announcementService.audience(payload)
        .then((r) => !cancelled && setAudience(r.data.count))
        .catch(() => !cancelled && setAudience(null))
    }, 300)
    return () => { cancelled = true; clearTimeout(t) }
  }, [payload, f.type])

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (f.title.trim().length < 4) return setError('Add a clear title.')
    if (f.body.trim().length < 5) return setError('Write the announcement text.')
    setBusy(true)
    try {
      await announcementService.create({
        ...payload, title: f.title, body: f.body, is_pinned: f.is_pinned,
        expires_at: f.expires_at ? new Date(f.expires_at).toISOString() : null,
      })
      toast.success('Announcement posted.')
      navigate('/announcements')
    } catch (err) {
      setError(parseApiError(err).message)
    } finally {
      setBusy(false)
    }
  }

  if (types && types.length === 0) {
    return <div className="mx-auto max-w-2xl"><Card><p className="text-sm text-secondary">Your role can't post announcements.</p><Button as={Link} to="/announcements" variant="secondary" className="mt-4">Back</Button></Card></div>
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link to="/announcements" className="inline-flex items-center gap-1.5 text-sm text-muted-token hover:text-primary"><ArrowLeft className="h-4 w-4" /> Back to announcements</Link>
      <h1 className="font-display text-xl font-bold text-primary">Post an announcement</h1>
      <ErrorBanner>{error}</ErrorBanner>

      <form onSubmit={submit} className="space-y-5">
        <Card className="space-y-4">
          <Select label="Type" required value={f.type} onChange={(e) => set({ type: e.target.value })}>
            {types?.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </Select>
          <Input label="Title" required value={f.title} onChange={(e) => set({ title: e.target.value })} maxLength={200} />
          <Textarea label="Message" required rows={5} value={f.body} onChange={(e) => set({ body: e.target.value })} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Visible until (optional)" type="datetime-local" value={f.expires_at} onChange={(e) => set({ expires_at: e.target.value })} />
            <label className="mt-6 flex items-center gap-2 text-sm text-secondary"><input type="checkbox" checked={f.is_pinned} onChange={(e) => set({ is_pinned: e.target.checked })} /> Pin to the top</label>
          </div>
        </Card>

        <Card className="space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-primary">Who should see this?</h2>
            <p className="mt-0.5 text-xs text-muted-token">Leave a group empty to include everyone in your college for that group.</p>
          </div>

          {ownDeptOnly ? (
            <p className="rounded-lg bg-[var(--bg-muted)] px-3.5 py-2.5 text-xs text-secondary">As faculty, this goes to your own department only.</p>
          ) : (
            <CheckGroup label="Departments" options={departments.map((d) => [d.id, d.name])} selected={f.depts} onToggle={(v) => toggle('depts', v)} />
          )}
          <CheckGroup label="Roles" options={TARGET_ROLES} selected={f.roles} onToggle={(v) => toggle('roles', v)} />

          {residentOnly ? (
            <p className="rounded-lg bg-[var(--bg-muted)] px-3.5 py-2.5 text-xs text-secondary">{f.type === 'mess' ? 'Mess' : 'Hostel'} announcements go to hostel residents only.</p>
          ) : (
            <Select label="Hostel status" value={f.hostel_scope} onChange={(e) => set({ hostel_scope: e.target.value })}>
              {HOSTEL_SCOPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          )}
          {f.hostel_scope !== 'non_residents' && hostels.length > 0 && (
            <CheckGroup label="Specific hostels" hint="Optional — only residents of the hostels you pick." options={hostels.map((h) => [h.id, h.name])} selected={f.hostels} onToggle={(v) => toggle('hostels', v)} />
          )}

          <p className="flex items-center gap-2 rounded-lg border border-brand-500/30 bg-brand-50 px-3.5 py-2.5 text-sm text-brand-800 dark:bg-brand-900/20 dark:text-brand-200" aria-live="polite">
            <Users className="h-4 w-4" />
            {audience === null ? 'Calculating audience…' : <>Reaches about <strong>{audience}</strong> {audience === 1 ? 'person' : 'people'}</>}
          </p>
        </Card>

        <Button type="submit" icon={Send} loading={busy} className="w-full">Post announcement</Button>
      </form>
    </div>
  )
}
