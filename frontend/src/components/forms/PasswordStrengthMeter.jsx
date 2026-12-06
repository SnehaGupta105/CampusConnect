import { Check, X } from 'lucide-react'
import { passwordChecks, passwordScore, passwordStrengthLabel } from '@/utils/password'
import { cn } from '@/utils/cn'

const RULES = [
  { key: 'length', label: 'At least 8 characters' },
  { key: 'upper', label: 'One uppercase letter' },
  { key: 'lower', label: 'One lowercase letter' },
  { key: 'digit', label: 'One number' },
  { key: 'special', label: 'One special character' },
]

export default function PasswordStrengthMeter({ password = '' }) {
  if (!password) return null
  const checks = passwordChecks(password)
  const score = passwordScore(password)
  const { label, color } = passwordStrengthLabel(score)

  return (
    <div className="mt-2 space-y-2">
      <div className="flex items-center gap-2">
        <div className="flex h-1.5 flex-1 gap-1">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className={cn('flex-1 rounded-full bg-[var(--bg-muted)]', i < score && color)} />
          ))}
        </div>
        <span className="text-xs font-medium text-muted-token">{label}</span>
      </div>
      <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
        {RULES.map((rule) => {
          const met = checks[rule.key]
          return (
            <li key={rule.key} className={cn('flex items-center gap-1.5 text-xs', met ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-token')}>
              {met ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
              {rule.label}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
