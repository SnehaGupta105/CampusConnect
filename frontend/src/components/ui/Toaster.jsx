import { CheckCircle2, XCircle, Info, X, AlertTriangle } from 'lucide-react'
import { useUiStore } from '@/store/uiStore'
import { cn } from '@/utils/cn'

const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
}

const TONES = {
  success: 'text-emerald-500',
  error: 'text-red-500',
  warning: 'text-amber-500',
  info: 'text-brand-500',
}

export default function Toaster() {
  const toasts = useUiStore((s) => s.toasts)
  const dismissToast = useUiStore((s) => s.dismissToast)

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-full max-w-sm flex-col gap-2">
      {toasts.map((toast) => {
        const Icon = ICONS[toast.type] || Info
        return (
          <div
            key={toast.id}
            className={cn(
              'surface-card pointer-events-auto flex items-start gap-3 p-4 animate-fade-in-up'
            )}
          >
            <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', TONES[toast.type])} />
            <div className="flex-1 text-sm">
              {toast.title && <p className="font-medium text-primary">{toast.title}</p>}
              {toast.message && <p className="text-secondary">{toast.message}</p>}
            </div>
            <button onClick={() => dismissToast(toast.id)} className="text-muted-token hover:text-primary">
              <X className="h-4 w-4" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
