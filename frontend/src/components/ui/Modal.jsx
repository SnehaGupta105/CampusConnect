import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '@/utils/cn'

export default function Modal({ open, onClose, title, children, className }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm animate-fade-in-up" onClick={onClose} />
      <div className={cn('surface-card relative w-full max-w-md p-6 animate-fade-in-up', className)}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-semibold text-primary">{title}</h3>
          <button onClick={onClose} className="rounded-md p-1 text-muted-token hover:bg-[var(--bg-surface-hover)] hover:text-primary">
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  )
}
