import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Megaphone } from 'lucide-react'
import SectionCard from './SectionCard'
import Badge from '@/components/ui/Badge'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import { announcementService, TYPE_TONE } from '@/services/announcementService'
import { unwrapList } from '@/services/campusService'

/** Real announcements targeted at this user (replaces the Phase 2 mock). */
export default function CampusUpdates() {
  const [rows, setRows] = useState(null)
  useEffect(() => {
    announcementService.list().then((r) => setRows(unwrapList(r.data).slice(0, 4))).catch(() => setRows([]))
  }, [])

  return (
    <SectionCard title="Campus Updates" action={<Link to="/announcements" className="text-xs font-medium text-brand-600 hover:underline">View all</Link>}>
      {rows === null && <Skeleton className="h-24 w-full" />}
      {rows?.length === 0 && <EmptyState icon={Megaphone} title="No announcements" description="Updates meant for you will show up here." />}
      {rows && rows.length > 0 && (
        <ul className="space-y-4">
          {rows.map((a) => (
            <li key={a.id} className="flex items-start gap-3">
              <Badge tone={TYPE_TONE[a.type]} className="mt-0.5 shrink-0">{a.type_label}</Badge>
              <Link to={`/announcements?type=${a.type}`} className="min-w-0 text-sm text-secondary hover:text-primary">
                <span className={a.is_read ? '' : 'font-semibold text-primary'}>{a.title}</span>
                <span className="mt-0.5 block text-xs text-muted-token">{new Date(a.created_at).toLocaleDateString()}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  )
}
