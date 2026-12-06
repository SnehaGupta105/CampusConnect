import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronRight, Search, BookOpen, Building2 } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Textarea from '@/components/ui/Textarea'
import ErrorBanner from '@/components/ui/ErrorBanner'
import SafetyNotice from './SafetyNotice'
import { accessbridgeService } from '@/services/accessbridgeService'
import { parseApiError } from '@/services/api'

const EXAMPLES = [
  "I'm having a problem paying my semester fee",
  'I need CSE books',
  "My hostel water supply isn't working",
  'I lost my black wallet near the library',
]

const CONFIDENCE_TONE = { high: 'success', medium: 'brand', low: 'neutral' }

export default function AskTab() {
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  async function ask(text) {
    const q = (text ?? query).trim()
    if (q.length < 3) {
      setError('Tell us a little more so we can point you in the right direction.')
      return
    }
    setError('')
    setLoading(true)
    try {
      const { data } = await accessbridgeService.suggest(q)
      setResult(data)
    } catch (e) {
      setError(parseApiError(e).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-5">
      <Card>
        <Textarea
          label="What do you need help with?"
          rows={3}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Describe it in your own words, e.g. “I can't pay my semester fee”"
          maxLength={500}
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => { setQuery(ex); ask(ex) }}
                className="rounded-full border border-[var(--border-subtle)] px-3 py-1 text-xs text-secondary transition-colors hover:bg-[var(--bg-surface-hover)]"
              >
                {ex}
              </button>
            ))}
          </div>
          <Button icon={Search} loading={loading} onClick={() => ask()}>Find help</Button>
        </div>
        <p className="mt-3 text-xs text-muted-token">
          Suggestions come from keyword matching, not a trained AI model — and what you type here is never saved.
        </p>
      </Card>

      <ErrorBanner>{error}</ErrorBanner>

      {result && (
        <div className="space-y-5">
          <SafetyNotice>{result.safety_notice}</SafetyNotice>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-primary">Where to go</h2>
            {result.suggestions.map((s, i) => (
              <Card key={s.id} className={i === 0 ? 'border-brand-500/40' : ''}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-primary">{s.title}</p>
                    <p className="mt-0.5 text-xs text-muted-token">{s.summary}</p>
                  </div>
                  {s.id !== 'general' && <Badge tone={CONFIDENCE_TONE[s.confidence]}>{s.confidence} match</Badge>}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-1.5 text-sm">
                  {s.steps.map((step, idx) => (
                    <span key={`${step.label}-${idx}`} className="flex items-center gap-1.5">
                      {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-muted-token" />}
                      <Link to={step.path} className="rounded-md bg-[var(--bg-muted)] px-2.5 py-1 font-medium text-secondary transition-colors hover:text-brand-600">
                        {step.label}
                      </Link>
                    </span>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  {s.matched_terms.length > 0 ? (
                    <p className="text-xs text-muted-token">Matched: {s.matched_terms.join(', ')}</p>
                  ) : <span />}
                  <Button as={Link} to={s.path} size="sm" icon={ArrowRight}>Take me there</Button>
                </div>
              </Card>
            ))}
          </div>

          {result.faqs.length > 0 && (
            <div className="space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-primary"><BookOpen className="h-4 w-4" /> Related answers</h2>
              {result.faqs.map((f) => (
                <Card key={f.id}>
                  <p className="text-sm font-medium text-primary">{f.question}</p>
                  <p className="mt-1.5 text-sm text-secondary">{f.answer}</p>
                </Card>
              ))}
            </div>
          )}

          {result.directory.length > 0 && (
            <div className="space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-primary"><Building2 className="h-4 w-4" /> Offices that can help</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {result.directory.map((d) => (
                  <Card key={d.id} className="p-4">
                    <p className="text-sm font-medium text-primary">{d.name}</p>
                    <p className="mt-0.5 text-xs text-muted-token">{d.description}</p>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
