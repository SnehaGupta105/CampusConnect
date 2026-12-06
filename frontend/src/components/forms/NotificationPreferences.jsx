import { useEffect, useState } from 'react'
import { Info } from 'lucide-react'
import Skeleton from '@/components/ui/Skeleton'
import { notificationService } from '@/services/notificationService'
import { parseApiError } from '@/services/api'
import { useToast } from '@/hooks/useToast'

const ROWS = [
  ['service', 'My requests & items', 'Complaint updates, matches, claims, donation/food requests, queue turns, replies to your requests.'],
  ['campus', 'Campus news', 'Announcements, hostel & mess notices, events and reminders.'],
]

/** Real, server-side notification preferences (replaces the Phase 2 local-only toggles). */
export default function NotificationPreferences() {
  const [prefs, setPrefs] = useState(null)
  const toast = useToast()

  useEffect(() => { notificationService.getPreferences().then((r) => setPrefs(r.data)).catch(() => setPrefs(false)) }, [])

  async function toggle(key) {
    const next = { ...prefs, [key]: !prefs[key] }
    setPrefs(next)
    try {
      await notificationService.updatePreferences({ [key]: next[key] })
    } catch (e) {
      setPrefs(prefs)
      toast.error(parseApiError(e).message)
    }
  }

  if (prefs === null) return <Skeleton className="h-32 w-full" />
  if (prefs === false) return <p className="text-sm text-red-600">Couldn't load your notification settings.</p>

  const Switch = ({ id, label }) => (
    <label className="flex cursor-pointer items-center gap-2 text-xs text-secondary">
      <input id={id} type="checkbox" checked={prefs[id]} onChange={() => toggle(id)}
        className="relative h-5 w-9 shrink-0 cursor-pointer appearance-none rounded-full bg-[var(--bg-muted)] transition-colors checked:bg-brand-600 before:absolute before:left-0.5 before:top-0.5 before:h-4 before:w-4 before:rounded-full before:bg-white before:transition-transform checked:before:translate-x-4" />
      {label}
    </label>
  )

  return (
    <div className="space-y-3">
      {ROWS.map(([key, label, desc]) => (
        <div key={key} className="rounded-lg border border-[var(--border-subtle)] p-3.5">
          <p className="text-sm font-medium text-primary">{label}</p>
          <p className="mt-0.5 text-xs text-muted-token">{desc}</p>
          <div className="mt-3 flex flex-wrap gap-5">
            <Switch id={`in_app_${key}`} label="In the app" />
            <Switch id={`email_${key}`} label="By email" />
          </div>
        </div>
      ))}
      <p className="flex items-start gap-2 rounded-lg bg-[var(--bg-muted)] px-3.5 py-2.5 text-xs text-muted-token">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Emergencies and account notices always arrive in the app and can't be switched off. Email is sent only for updates about your own requests, not for broadcasts.
      </p>
    </div>
  )
}
