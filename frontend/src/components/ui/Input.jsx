import { forwardRef, useId, useState } from 'react'
import { Eye, EyeOff, AlertCircle } from 'lucide-react'
import { cn } from '@/utils/cn'

const Input = forwardRef(function Input(
  { label, error, hint, type = 'text', className, containerClassName, required, id: idProp, ...props },
  ref
) {
  const autoId = useId()
  const id = idProp || autoId
  const [show, setShow] = useState(false)
  const isPassword = type === 'password'
  const resolvedType = isPassword ? (show ? 'text' : 'password') : type

  return (
    <div className={cn('flex flex-col gap-1.5', containerClassName)}>
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-primary">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}
      <div className="relative">
        <input
          ref={ref}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? `${id}-msg` : undefined}
          type={resolvedType}
          className={cn(
            'w-full h-11 rounded-lg border bg-[var(--bg-surface)] px-3.5 text-sm text-primary placeholder:text-muted-token',
            'transition-colors duration-150 outline-none',
            'focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20',
            error ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20' : 'border-[var(--border-subtle)]',
            isPassword && 'pr-10',
            className
          )}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setShow((s) => !s)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-token hover:text-secondary"
          >
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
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

export default Input
