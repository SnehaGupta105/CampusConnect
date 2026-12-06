import { HeartHandshake } from 'lucide-react'

/** Shown when a message suggests someone may be in distress. The text itself
 * comes from the backend (configurable per region), never hard-coded here. */
export default function SafetyNotice({ children }) {
  if (!children) return null
  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-900/50 dark:bg-rose-900/20 dark:text-rose-200">
      <HeartHandshake className="mt-0.5 h-5 w-5 shrink-0" />
      <p>{children}</p>
    </div>
  )
}
