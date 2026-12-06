import { useSearchParams } from 'react-router-dom'
import { Compass } from 'lucide-react'
import AskTab from './AskTab'
import DirectoryTab from './DirectoryTab'
import FaqTab from './FaqTab'
import SupportTab from './SupportTab'
import { cn } from '@/utils/cn'

const TABS = [
  { key: 'ask', label: 'Ask' },
  { key: 'directory', label: 'Directory' },
  { key: 'faqs', label: 'FAQs' },
  { key: 'support', label: 'Support' },
]

export default function AccessBridgePage() {
  const [params, setParams] = useSearchParams()
  const current = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'ask'

  function selectTab(key) {
    setParams(key === 'ask' ? {} : { tab: key })
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 dark:bg-brand-900/30">
          <Compass className="h-5 w-5 text-brand-600 dark:text-brand-300" />
        </div>
        <div>
          <h1 className="font-display text-xl font-bold text-primary">AccessBridge</h1>
          <p className="text-sm text-muted-token">Not sure who to ask? Describe it and we'll point you to the right place.</p>
        </div>
      </div>

      <div className="flex gap-1 rounded-lg bg-[var(--bg-muted)] p-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => selectTab(t.key)}
            className={cn(
              'flex-1 rounded-md py-2 text-sm font-medium transition-colors',
              current === t.key ? 'bg-[var(--bg-surface)] text-primary shadow-sm' : 'text-muted-token hover:text-secondary'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {current === 'ask' && <AskTab />}
      {current === 'directory' && <DirectoryTab />}
      {current === 'faqs' && <FaqTab />}
      {current === 'support' && <SupportTab />}
    </div>
  )
}
