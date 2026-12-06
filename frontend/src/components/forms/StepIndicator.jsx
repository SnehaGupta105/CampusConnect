import { Check } from 'lucide-react'
import { cn } from '@/utils/cn'

const STEPS = ['Personal', 'Academic', 'Campus', 'Account']

export default function StepIndicator({ current }) {
  return (
    <div className="mb-8 flex items-center">
      {STEPS.map((label, i) => {
        const stepNum = i + 1
        const done = stepNum < current
        const active = stepNum === current
        return (
          <div key={label} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center gap-1.5">
              <div
                className={cn(
                  'flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold transition-colors',
                  done && 'bg-brand-600 text-white',
                  active && !done && 'bg-brand-600 text-white ring-4 ring-brand-500/20',
                  !active && !done && 'bg-[var(--bg-muted)] text-muted-token'
                )}
              >
                {done ? <Check className="h-4 w-4" /> : stepNum}
              </div>
              <span className={cn('text-[11px] font-medium', active || done ? 'text-primary' : 'text-muted-token')}>
                {label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div className={cn('mx-2 h-0.5 flex-1 rounded-full transition-colors', done ? 'bg-brand-600' : 'bg-[var(--bg-muted)]')} />
            )}
          </div>
        )
      })}
    </div>
  )
}
