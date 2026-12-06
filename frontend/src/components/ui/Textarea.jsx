import { forwardRef, useId } from 'react'
import { cn } from '@/utils/cn'

const Textarea = forwardRef(function Textarea({ label, error, hint, required, rows = 3, className, containerClassName, id: idProp, ...props }, ref) {
  const autoId = useId()
  const id = idProp || autoId
  return (
    <div className={cn('flex flex-col gap-1.5', containerClassName)}>
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-primary">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}
      <textarea
        ref={ref}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}-msg` : undefined}
        rows={rows}
        className={cn(
          'w-full rounded-lg border bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-primary placeholder:text-muted-token outline-none transition-colors duration-150',
          'focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20',
          error ? 'border-red-400' : 'border-[var(--border-subtle)]',
          className
        )}
        {...props}
      />
      {error ? <p id={`${id}-msg`} role="alert" className="text-xs text-red-500">{error}</p> : hint ? <p id={`${id}-msg`} className="text-xs text-muted-token">{hint}</p> : null}
    </div>
  )
})

export default Textarea
