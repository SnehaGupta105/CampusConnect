import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, ChevronRight, Search } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import SafetyNotice from '@/pages/accessbridge/SafetyNotice'
import { aiService } from '@/services/aiService'
import { parseApiError } from '@/services/api'

const GROUPS = [
  ['faqs', 'Answers'], ['directory', 'Offices & contacts'], ['announcements', 'Announcements'], ['events', 'Events'],
  ['donations', 'Donation Hub'], ['food', 'MealShare'], ['lost', 'Lost items'], ['found', 'Found items'], ['queues', 'Queues'],
]

export default function SearchPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const q = (params.get('q') || '').trim()
  const [box, setBox] = useState(q)
  const [state, setState] = useState({ q: '', data: null, error: '' })

  useEffect(() => {
    if (q.length < 3) return undefined
    let cancelled = false
    aiService.search(q)
      .then((r) => !cancelled && setState({ q, data: r.data, error: '' }))
      .catch((e) => !cancelled && setState({ q, data: null, error: parseApiError(e).message }))
    return () => { cancelled = true }
  }, [q])

  const current = state.q === q ? state : null
  const data = current?.data

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <form onSubmit={(e) => { e.preventDefault(); if (box.trim().length >= 3) navigate(`/search?q=${encodeURIComponent(box.trim())}`) }} className="flex gap-2" role="search">
        <div className="flex-1"><Input aria-label="Search" value={box} onChange={(e) => setBox(e.target.value)} placeholder="Describe what you need…" /></div>
        <Button type="submit" icon={Search}>Search</Button>
      </form>

      {q.length < 3 && <Card><EmptyState icon={Search} title="Search CampusConnect" description="Try “I need to talk to someone about fees” or “lost black wallet”." /></Card>}
      {q.length >= 3 && !current && <div className="space-y-3"><Skeleton className="h-24" /><Skeleton className="h-16" /></div>}
      {current?.error && <Card><p className="text-sm text-red-600">{current.error}</p></Card>}

      {data && (
        <>
          <SafetyNotice>{data.safety_notice}</SafetyNotice>

          {data.services.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-primary">Where to go</h2>
              {data.services.map((s, i) => (
                <Card key={s.id} className={i === 0 ? 'border-brand-500/40' : ''}>
                  <p className="text-sm font-semibold text-primary">{s.title}</p>
                  <p className="mt-0.5 text-xs text-muted-token">{s.summary}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-sm">
                    {s.steps.map((step, idx) => (
                      <span key={`${step.label}-${idx}`} className="flex items-center gap-1.5">
                        {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-muted-token" />}
                        <Link to={step.path} className="rounded-md bg-[var(--bg-muted)] px-2.5 py-1 font-medium text-secondary hover:text-brand-600">{step.label}</Link>
                      </span>
                    ))}
                  </div>
                  <Button as={Link} to={s.path} size="sm" icon={ArrowRight} className="mt-3">Take me there</Button>
                </Card>
              ))}
            </div>
          )}

          {GROUPS.map(([key, label]) => data.results[key]?.length > 0 && (
            <div key={key} className="space-y-2">
              <h2 className="text-sm font-semibold text-primary">{label}</h2>
              <Card className="divide-y divide-[var(--border-subtle)] p-0">
                {data.results[key].map((r) => (
                  <Link key={`${r.type}-${r.id}`} to={r.path} className="block px-5 py-3.5 transition-colors hover:bg-[var(--bg-surface-hover)]">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-medium text-primary">{r.title}</p>
                      <Badge tone="neutral">{Math.round(r.score * 100)}% relevant</Badge>
                    </div>
                    {r.snippet && <p className="mt-0.5 line-clamp-2 text-xs text-muted-token">{r.snippet}</p>}
                  </Link>
                ))}
              </Card>
            </div>
          ))}

          {data.services.length === 0 && data.total === 0 && (
            <Card><EmptyState icon={Search} title="Nothing found" description="Try different words, or send a support request from AccessBridge." /></Card>
          )}
          <p className="text-xs text-muted-token">Results are ranked by text similarity on our own server. What you search for isn't stored.</p>
        </>
      )}
    </div>
  )
}
