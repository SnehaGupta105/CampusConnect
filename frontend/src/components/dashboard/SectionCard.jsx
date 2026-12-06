import { cn } from '@/utils/cn'

export default function SectionCard({ title, action, children, className }) {
  return (
    <div className={cn('surface-card p-5', className)}>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-primary">{title}</h2>
        {action}
      </div>
      {children}
    </div>
  )
}
