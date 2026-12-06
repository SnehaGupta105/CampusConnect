import { useEffect, useState } from 'react'
import { ChevronDown, Search, HelpCircle } from 'lucide-react'
import Card from '@/components/ui/Card'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import { accessbridgeService, SUPPORT_CATEGORIES } from '@/services/accessbridgeService'
import { cn } from '@/utils/cn'

export default function FaqTab() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [result, setResult] = useState(null)
  const [open, setOpen] = useState(null)
  const key = `${search}|${category}`

  useEffect(() => {
    let cancelled = false
    const t = setTimeout(() => {
      const params = {}
      if (search) params.search = search
      if (category) params.category = category
      accessbridgeService.faqs(params)
        .then((r) => !cancelled && setResult({ key, rows: r.data }))
        .catch(() => !cancelled && setResult({ key, rows: [] }))
    }, 250)
    return () => { cancelled = true; clearTimeout(t) }
  }, [search, category, key])

  const rows = result?.key === key ? result.rows : null

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-token" />
          <Input className="pl-9" placeholder="Search questions…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={category} onChange={(e) => setCategory(e.target.value)} className="w-52">
          <option value="">All topics</option>
          {SUPPORT_CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
      </div>

      {rows === null && <Skeleton className="h-32 w-full" />}
      {rows?.length === 0 && <Card><EmptyState icon={HelpCircle} title="No answers found" description="Try different words, or send a support request." /></Card>}

      {rows && rows.length > 0 && (
        <Card className="divide-y divide-[var(--border-subtle)] p-0">
          {rows.map((f) => (
            <div key={f.id} className="px-5 py-4">
              <button className="flex w-full items-center justify-between gap-3 text-left" onClick={() => setOpen(open === f.id ? null : f.id)}>
                <span className="text-sm font-medium text-primary">{f.question}</span>
                <ChevronDown className={cn('h-4 w-4 shrink-0 text-muted-token transition-transform', open === f.id && 'rotate-180')} />
              </button>
              {open === f.id && <p className="mt-2 text-sm text-secondary">{f.answer}</p>}
            </div>
          ))}
        </Card>
      )}
    </div>
  )
}
