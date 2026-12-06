import { useEffect, useState } from 'react'
import { useNavigate, Link, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { ArrowLeft, Send, Image as ImageIcon, Sparkles, X } from 'lucide-react'
import Card from '@/components/ui/Card'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import ErrorBanner from '@/components/ui/ErrorBanner'
import { complaintService, COMPLAINT_CATEGORIES, COMPLAINT_PRIORITIES } from '@/services/complaintService'
import { aiService } from '@/services/aiService'
import { parseApiError } from '@/services/api'
import { useToast } from '@/hooks/useToast'

const MIN_CHARS_FOR_SUGGESTION = 12
const PRIORITY_TONE = { low: 'neutral', medium: 'brand', high: 'warning', urgent: 'danger' }

export default function NewComplaintPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const presetCategory = COMPLAINT_CATEGORIES.some(([v]) => v === searchParams.get('category')) ? searchParams.get('category') : 'other'
  const toast = useToast()
  const [serverError, setServerError] = useState('')
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const [suggestion, setSuggestion] = useState(null)   // { text, data }
  const [dismissed, setDismissed] = useState(false)
  const [applied, setApplied] = useState(false)

  const { register, handleSubmit, watch, setValue, getValues, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { title: '', description: '', category: presetCategory, location: '', building: '', room: '', priority: 'medium' },
  })
  const title = watch('title')
  const description = watch('description')
  const text = `${title} ${description}`.trim()

  // Ask the server for a suggestion once the user has written enough (debounced).
  useEffect(() => {
    if (text.length < MIN_CHARS_FOR_SUGGESTION) return undefined
    let cancelled = false
    const t = setTimeout(() => {
      aiService.classifyComplaint(text)
        .then((r) => !cancelled && setSuggestion({ text, data: r.data }))
        .catch(() => !cancelled && setSuggestion(null))   // suggestions are a bonus; never block the form
    }, 700)
    return () => { cancelled = true; clearTimeout(t) }
  }, [text])

  const s = suggestion?.text === text && text.length >= MIN_CHARS_FOR_SUGGESTION ? suggestion.data : null
  const thinking = text.length >= MIN_CHARS_FOR_SUGGESTION && !s && !dismissed

  function applySuggestion() {
    if (!s) return
    const opts = { shouldDirty: true }
    if (!s.low_confidence) setValue('category', s.category, opts)
    setValue('priority', s.priority, opts)
    if (s.location && !getValues('location')) setValue('location', s.location, opts)
    if (s.building && !getValues('building')) setValue('building', s.building, opts)
    if (s.room && !getValues('room')) setValue('room', s.room, opts)
    setApplied(true)
    toast.success('Suggestions applied — check them and change anything that\'s off.')
  }

  function handleImage(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
  }

  async function onSubmit(values) {
    setServerError('')
    try {
      const { data } = await complaintService.create({ ...values, image: imageFile, used_ai_suggestion: applied })
      toast.success('Complaint reported. You can track its progress here.')
      navigate(`/campus-fix/${data.id}`)
    } catch (error) {
      setServerError(parseApiError(error).message)
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link to="/campus-fix" className="inline-flex items-center gap-1.5 text-sm text-muted-token hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> Back to Campus Fix
      </Link>
      <div>
        <h1 className="font-display text-xl font-bold text-primary">Report a campus issue</h1>
        <p className="mt-1 text-sm text-muted-token">Describe the problem — we'll suggest a category, priority and location as you type.</p>
      </div>
      <ErrorBanner>{serverError}</ErrorBanner>

      <Card>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input label="Title" required placeholder="e.g. No water in Block A washroom" error={errors.title?.message}
            {...register('title', { required: 'Title is required', minLength: { value: 5, message: 'At least 5 characters' } })} />
          <Textarea label="Description" required rows={4} placeholder="What's the issue? When did you notice it?" error={errors.description?.message}
            {...register('description', { required: 'Description is required' })} />

          {(s || thinking) && !dismissed && (
            <div className="rounded-xl border border-brand-500/30 bg-brand-50/60 p-4 dark:bg-brand-900/10" aria-live="polite" data-testid="ai-suggestion">
              <div className="flex items-start justify-between gap-3">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-primary"><Sparkles className="h-4 w-4 text-brand-500" /> Smart suggestion</p>
                <button type="button" aria-label="Dismiss suggestion" onClick={() => setDismissed(true)} className="text-muted-token hover:text-primary"><X className="h-4 w-4" /></button>
              </div>
              {thinking && <p className="mt-2 text-sm text-muted-token">Reading your description…</p>}
              {s && (
                <>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {s.low_confidence
                      ? <Badge tone="neutral">Category: not sure</Badge>
                      : <Badge tone="brand">Category: {s.category_label} · {Math.round(s.confidence * 100)}%</Badge>}
                    <Badge tone={PRIORITY_TONE[s.priority]}>Priority: {s.priority}</Badge>
                    {s.location && <Badge tone="neutral">Where: {[s.location, s.building, s.room && `Room ${s.room}`].filter(Boolean).join(' · ')}</Badge>}
                  </div>
                  {s.low_confidence && <p className="mt-2 text-xs text-muted-token">We couldn't tell which category this is — please choose it yourself below.</p>}
                  {s.reasons.length > 0 && <p className="mt-2 text-xs text-muted-token">Why: {s.reasons.join('; ')}.</p>}
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <Button type="button" size="sm" onClick={applySuggestion}>Apply suggestions</Button>
                    <span className="text-xs text-muted-token">Worked out on our own server from your college's reports. You always have the final say.</span>
                  </div>
                </>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select label="Category" required {...register('category')}>
              {COMPLAINT_CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
            <Select label="Priority" required {...register('priority')}>
              {COMPLAINT_PRIORITIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </div>
          <Input label="Location" placeholder="e.g. Hostel Block A, 2nd floor" {...register('location')} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Building" placeholder="e.g. Block A" {...register('building')} />
            <Input label="Room" placeholder="e.g. 204" {...register('room')} />
          </div>

          <div>
            <label className="text-sm font-medium text-primary">Photo (optional)</label>
            <label className="mt-1.5 flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-[var(--border-strong)] p-3.5 text-sm text-muted-token hover:bg-[var(--bg-surface-hover)]">
              {imagePreview ? <img src={imagePreview} alt="" className="h-12 w-12 rounded-md object-cover" /> : <ImageIcon className="h-5 w-5" />}
              {imageFile ? imageFile.name : 'Attach a photo'}
              <input type="file" accept="image/*" className="hidden" onChange={handleImage} />
            </label>
          </div>
          <Button type="submit" icon={Send} loading={isSubmitting} className="w-full">Submit complaint</Button>
        </form>
      </Card>
    </div>
  )
}
