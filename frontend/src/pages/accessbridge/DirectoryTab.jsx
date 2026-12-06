import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, Phone, Mail, MapPin, Clock, Building2 } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Input from '@/components/ui/Input'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import { accessbridgeService } from '@/services/accessbridgeService'

export default function DirectoryTab() {
  const [search, setSearch] = useState('')
  const [result, setResult] = useState(null) // { search, rows }

  useEffect(() => {
    let cancelled = false
    const t = setTimeout(() => {
      accessbridgeService.directory(search ? { search } : {})
        .then((r) => !cancelled && setResult({ search, rows: r.data }))
        .catch(() => !cancelled && setResult({ search, rows: [] }))
    }, 250)
    return () => { cancelled = true; clearTimeout(t) }
  }, [search])

  const rows = result?.search === search ? result.rows : null

  return (
    <div className="space-y-4">
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-token" />
        <Input className="pl-9" placeholder="Search offices and contacts…" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      {rows === null && <div className="grid gap-3 sm:grid-cols-2"><Skeleton className="h-28" /><Skeleton className="h-28" /></div>}
      {rows?.length === 0 && <Card><EmptyState icon={Building2} title="No offices found" description="Try a different search." /></Card>}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {rows?.map((d) => {
          const hasContact = d.phone || d.email || d.location || d.hours
          return (
            <Card key={d.id}>
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold text-primary">{d.name}</p>
                <Badge tone="neutral">{d.category_label}</Badge>
              </div>
              {d.description && <p className="mt-1 text-xs text-muted-token">{d.description}</p>}
              <div className="mt-3 space-y-1.5 text-xs text-secondary">
                {d.location && <p className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5" />{d.location}</p>}
                {d.hours && <p className="flex items-center gap-2"><Clock className="h-3.5 w-3.5" />{d.hours}</p>}
                {d.phone && <a href={`tel:${d.phone}`} className="flex items-center gap-2 hover:text-brand-600"><Phone className="h-3.5 w-3.5" />{d.phone}</a>}
                {d.email && <a href={`mailto:${d.email}`} className="flex items-center gap-2 hover:text-brand-600"><Mail className="h-3.5 w-3.5" />{d.email}</a>}
                {!hasContact && <p className="text-muted-token">Contact details haven't been added by your college yet.</p>}
              </div>
              {d.route_path && (
                <Link to={d.route_path} className="mt-3 inline-block text-xs font-medium text-brand-600 hover:underline">Open in CampusConnect →</Link>
              )}
            </Card>
          )
        })}
      </div>
    </div>
  )
}
