import { Link } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import SectionCard from './SectionCard'
import Skeleton from '@/components/ui/Skeleton'

/** Suggestions computed from live campus data (queue waits, open issues, available items, events). */
export default function SmartSuggestions({ items }) {
  return (
    <SectionCard title="Smart Suggestions">
      {items === null && <Skeleton className="h-24 w-full" />}
      {items?.length === 0 && <p className="text-sm text-muted-token">Nothing to suggest right now — check back later.</p>}
      {items && items.length > 0 && (
        <ul className="space-y-3">
          {items.map((s, i) => (
            <li key={i}>
              <Link to={s.link} className="flex items-start gap-2.5 text-sm text-secondary hover:text-primary">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
                {s.text}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-xs text-muted-token">Based on live campus data.</p>
    </SectionCard>
  )
}
