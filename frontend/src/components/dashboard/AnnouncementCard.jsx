import { useState } from 'react'
import { Pin, Trash2, ChevronDown, Users } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import { TYPE_TONE, HOSTEL_SCOPES } from '@/services/announcementService'
import { cn } from '@/utils/cn'

/** One announcement. Opening it marks it read. `onRemove` is only passed on "My posts". */
export default function AnnouncementCard({ a, onRead, onRemove, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)
  const unread = !a.is_read && a.is_active !== false

  function toggle() {
    const next = !open
    setOpen(next)
    if (next && !a.is_read) onRead?.(a)
  }

  const audience = [
    ...a.departments, ...a.roles, ...a.hostels,
    ...(a.hostel_scope !== 'any' ? [HOSTEL_SCOPES.find(([v]) => v === a.hostel_scope)?.[1]] : []),
  ]

  return (
    <Card className={cn(a.type === 'emergency' && 'border-red-300 dark:border-red-900/60', a.is_active === false && 'opacity-60')}>
      <button className="flex w-full items-start gap-3 text-left" onClick={toggle} aria-expanded={open}>
        {unread && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-brand-500" aria-label="Unread" />}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={TYPE_TONE[a.type]}>{a.type_label}</Badge>
            {a.is_pinned && <Pin className="h-3.5 w-3.5 text-muted-token" aria-label="Pinned" />}
            {a.is_active === false && <Badge tone="neutral">Removed</Badge>}
          </div>
          <p className={cn('mt-1.5 text-sm text-primary', unread ? 'font-semibold' : 'font-medium')}>{a.title}</p>
          <p className="mt-0.5 text-xs text-muted-token">
            {a.author_name || 'Campus office'}{a.author_role ? ` · ${a.author_role}` : ''} · {new Date(a.created_at).toLocaleString()}
          </p>
        </div>
        <ChevronDown className={cn('mt-1 h-4 w-4 shrink-0 text-muted-token transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="mt-4 border-t border-[var(--border-subtle)] pt-4">
          <p className="whitespace-pre-line text-sm text-secondary">{a.body}</p>
          {audience.length > 0 && (
            <p className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-muted-token">
              <Users className="h-3.5 w-3.5" /> For: {audience.join(' · ')}
            </p>
          )}
          {a.expires_at && <p className="mt-1 text-xs text-muted-token">Visible until {new Date(a.expires_at).toLocaleString()}</p>}
          {onRemove && a.can_manage && a.is_active !== false && (
            <Button size="sm" variant="secondary" icon={Trash2} className="mt-3" onClick={() => onRemove(a)}>Remove</Button>
          )}
        </div>
      )}
    </Card>
  )
}
