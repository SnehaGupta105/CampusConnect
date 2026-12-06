import { forwardRef, useId } from 'react'
import { ChevronDown, AlertCircle } from 'lucide-react'
import { cn } from '@/utils/cn'

const Select = forwardRef(function Select(
  { label, error, hint, required, className, containerClassName, children, id: idProp, ...props },
  ref
) {
  const autoId = useId()
  const id = idProp || autoId
  return (
    <div className={cn('flex flex-col gap-1.5', containerClassName)}>
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-primary">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}
      <div className="relative">
        <select
          ref={ref}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? `${id}-msg` : undefined}
          className={cn(
            'w-full h-11 appearance-none rounded-lg border bg-[var(--bg-surface)] px-3.5 pr-9 text-sm text-primary',
            'transition-colors duration-150 outline-none',
            'focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20',
            error ? 'border-red-400' : 'border-[var(--border-subtle)]',
            className
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-token" />
      </div>
      {error && (
        <span id={`${id}-msg`} role="alert" className="flex items-center gap-1 text-xs text-red-500">
          <AlertCircle className="h-3.5 w-3.5" /> {error}
        </span>
      )}
      {!error && hint && <span id={`${id}-msg`} className="text-xs text-muted-token">{hint}</span>}
    </div>
  )
})

export default Select
