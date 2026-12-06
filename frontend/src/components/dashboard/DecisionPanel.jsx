import { useState } from 'react'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'

/** Staff approve/reject box. actions: [{ key, label, variant?, requireNote? }] */
export default function DecisionPanel({ actions, onDecide, placeholder = 'Note (optional)' }) {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState('')

  async function go(a) {
    if (a.requireNote && note.trim().length < 2) {
      setError('Please add a short reason first.')
      return
    }
    setError('')
    setBusy(a.key)
    try { await onDecide(a.key, note.trim()); setNote('') } finally { setBusy(null) }
  }

  return (
    <div className="mt-3 space-y-2 border-t border-[var(--border-subtle)] pt-3">
      <Input aria-label="Note" placeholder={placeholder} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} error={error} />
      <div className="flex flex-wrap gap-2">
        {actions.map((a) => (
          <Button key={a.key} size="sm" variant={a.variant || 'secondary'} loading={busy === a.key} onClick={() => go(a)}>{a.label}</Button>
        ))}
      </div>
    </div>
  )
}
