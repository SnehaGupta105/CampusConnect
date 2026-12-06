import { cn } from '@/utils/cn'

/** Segmented tab bar. tabs: [{ key, label, badge? }] */
export default function Tabs({ tabs, value, onChange, className }) {
  return (
    <div role="tablist" className={cn('flex gap-1 overflow-x-auto rounded-lg bg-[var(--bg-muted)] p-1', className)}>
      {tabs.map((t) => (
        <button
          key={t.key}
          role="tab"
          aria-selected={value === t.key}
          onClick={() => onChange(t.key)}
          className={cn(
            'flex min-w-fit flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition-colors',
            value === t.key ? 'bg-[var(--bg-surface)] text-primary shadow-sm' : 'text-muted-token hover:text-secondary'
          )}
        >
          {t.label}
          {t.badge > 0 && <span className="rounded-full bg-brand-600 px-1.5 text-[10px] font-semibold text-white">{t.badge}</span>}
        </button>
      ))}
    </div>
  )
}
