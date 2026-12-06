import { useCallback, useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Plus, Trash2, Phone, BookOpen } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import ErrorBanner from '@/components/ui/ErrorBanner'
import EmptyState from '@/components/ui/EmptyState'
import Skeleton from '@/components/ui/Skeleton'
import { hostelService, INFO_KINDS } from '@/services/hostelService'
import { campusService, unwrapList } from '@/services/campusService'
import { parseApiError } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import { useToast } from '@/hooks/useToast'

export default function HostelInfoTab({ staff }) {
  const college = useAuthStore((s) => s.user?.profile?.college)
  const [items, setItems] = useState(null)
  const [hostels, setHostels] = useState([])
  const [error, setError] = useState('')
  const toast = useToast()
  const { register, handleSubmit, reset, formState: { isSubmitting, errors } } = useForm({ defaultValues: { kind: 'rule', title: '', content: '', phone: '', hostel: '' } })

  const load = useCallback(() => { hostelService.listInfo().then((r) => setItems(r.data)).catch(() => setItems([])) }, [])
  useEffect(load, [load])
  useEffect(() => { if (staff && college) campusService.listHostels(college).then((r) => setHostels(unwrapList(r.data))).catch(() => {}) }, [staff, college])

  async function onSubmit(v) {
    setError('')
    try { await hostelService.createInfo({ ...v, hostel: v.hostel ? Number(v.hostel) : null }); toast.success('Added.'); reset({ ...v, title: '', content: '', phone: '' }); load() }
    catch (e) { setError(parseApiError(e).message) }
  }
  async function remove(id) {
    try { await hostelService.deleteInfo(id); toast.success('Removed.'); load() } catch (e) { toast.error(parseApiError(e).message) }
  }

  return (
    <div className="space-y-6">
      {staff && (
        <Card>
          <h2 className="text-sm font-semibold text-primary">Add a rule, timing or contact</h2>
          <p className="mt-0.5 text-xs text-muted-token">Nothing is pre-filled — residents only see what your hostel office adds here.</p>
          <div className="mt-4 space-y-4">
            <ErrorBanner>{error}</ErrorBanner>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <Select label="Kind" {...register('kind')}>{INFO_KINDS.map(([v, l]) => <option key={v} value={v}>{l.replace(/s$/, '')}</option>)}</Select>
                <Input label="Title" required error={errors.title?.message} placeholder="e.g. Gate closing time" {...register('title', { required: 'Add a title' })} />
                <Select label="Applies to" {...register('hostel')}><option value="">All hostels</option>{hostels.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</Select>
              </div>
              <Textarea label="Details" rows={2} placeholder="e.g. 10:00 PM on weekdays" {...register('content')} />
              <Input label="Phone (for contacts)" {...register('phone')} />
              <Button type="submit" icon={Plus} loading={isSubmitting}>Add</Button>
            </form>
          </div>
        </Card>
      )}

      {items === null && <Skeleton className="h-24" />}
      {items?.length === 0 && <Card><EmptyState icon={BookOpen} title="Nothing added yet" description={staff ? 'Add your first rule, timing or contact above.' : 'Your hostel office hasn\'t published rules, timings or contacts yet.'} /></Card>}

      {INFO_KINDS.map(([kind, label]) => {
        const group = items?.filter((i) => i.kind === kind) ?? []
        if (group.length === 0) return null
        return (
          <div key={kind} className="space-y-3">
            <h2 className="text-sm font-semibold text-primary">{label}</h2>
            <Card className="divide-y divide-[var(--border-subtle)] p-0">
              {group.map((i) => (
                <div key={i.id} className="flex items-start justify-between gap-3 px-5 py-3.5">
                  <div>
                    <p className="text-sm font-medium text-primary">{i.title} {i.hostel_name && <Badge tone="neutral" className="ml-1">{i.hostel_name}</Badge>}</p>
                    {i.content && <p className="mt-0.5 whitespace-pre-line text-sm text-secondary">{i.content}</p>}
                    {i.phone && <a href={`tel:${i.phone}`} className="mt-1 inline-flex items-center gap-1.5 text-xs text-brand-600 hover:underline"><Phone className="h-3 w-3" />{i.phone}</a>}
                  </div>
                  {staff && <button aria-label={`Remove ${i.title}`} onClick={() => remove(i.id)} className="rounded p-1 text-muted-token hover:text-red-600"><Trash2 className="h-4 w-4" /></button>}
                </div>
              ))}
            </Card>
          </div>
        )
      })}
    </div>
  )
}
