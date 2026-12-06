import { Link } from 'react-router-dom'
import { ClipboardList } from 'lucide-react'
import SectionCard from './SectionCard'
import Badge from '@/components/ui/Badge'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'

/** Real activity (open complaints, live queue tokens, pending requests, upcoming events). `items` is null while loading. */
export default function ActivityList({ items }) {
  return (
    <SectionCard title="My Activity">
      {items === null && <Skeleton className="h-24 w-full" />}
      {items?.length === 0 && <EmptyState icon={ClipboardList} title="Nothing in progress" description="Reports, requests and queue tokens you have open will show up here." />}
      {items && items.length > 0 && (
        <ul className="divide-y divide-[var(--border-subtle)]">
          {items.map((item, i) => (
            <li key={`${item.kind}-${i}`}>
              <Link to={item.link} className="flex items-center justify-between gap-3 py-3 text-sm text-secondary hover:text-primary first:pt-0 last:pb-0">
                <span className="min-w-0 truncate">{item.label}</span>
                <Badge tone={item.tone || 'neutral'}>{item.status}</Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  )
}
