import { Check, AlertTriangle } from 'lucide-react'

/** Why the matcher paired two reports: positive reasons in green, doubts in amber. */
export default function MatchReasons({ breakdown }) {
  const reasons = breakdown?.reasons ?? []
  const warnings = breakdown?.warnings ?? []
  if (reasons.length === 0 && warnings.length === 0) return null
  return (
    <ul className="mt-1.5 flex flex-wrap gap-1.5" aria-label="Why this was suggested">
      {reasons.map((r) => (
        <li key={r} className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
          <Check className="h-3 w-3" />{r}
        </li>
      ))}
      {warnings.map((w) => (
        <li key={w} className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
          <AlertTriangle className="h-3 w-3" />{w}
        </li>
      ))}
    </ul>
  )
}
