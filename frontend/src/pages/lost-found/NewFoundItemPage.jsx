import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { ArrowLeft, Send, Image as ImageIcon } from 'lucide-react'
import Card from '@/components/ui/Card'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Button from '@/components/ui/Button'
import { lostFoundService, ITEM_CATEGORIES } from '@/services/lostFoundService'
import { parseApiError } from '@/services/api'
import { useToast } from '@/hooks/useToast'

export default function NewFoundItemPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const [serverError, setServerError] = useState('')
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      item_name: '', category: 'other', description: '', location: '',
      found_at: new Date().toISOString().slice(0, 16), holding_location: '', identifying_details: '',
    },
  })

  function handleImage(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
  }

  async function onSubmit(values) {
    setServerError('')
    try {
      const { data } = await lostFoundService.createFound({
        ...values, found_at: new Date(values.found_at).toISOString(), image: imageFile,
      })
      toast.success('Found item reported. We\'ll check it against lost item reports.')
      navigate(`/lost-found/found/${data.id}`)
    } catch (error) {
      setServerError(parseApiError(error).message)
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link to="/lost-found" className="inline-flex items-center gap-1.5 text-sm text-muted-token hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> Back to ReConnect
      </Link>

      <div>
        <h1 className="font-display text-xl font-bold text-primary">Report a found item</h1>
        <p className="mt-1 text-sm text-muted-token">Thank you for helping reunite this with its owner.</p>
      </div>

      {serverError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-300">
          {serverError}
        </div>
      )}

      <Card>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input label="Item name" required placeholder="e.g. Black leather wallet" error={errors.item_name?.message}
            {...register('item_name', { required: 'Item name is required' })} />

          <Select label="Category" required {...register('category')}>
            {ITEM_CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>

          <div>
            <label className="text-sm font-medium text-primary">Description</label>
            <textarea
              rows={3}
              placeholder="Color, brand, distinguishing features..."
              className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-primary placeholder:text-muted-token outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
              {...register('description')}
            />
          </div>

          <Input label="Where did you find it?" required placeholder="e.g. Library main hall" error={errors.location?.message}
            {...register('location', { required: 'Location is required' })} />

          <Input label="When did you find it?" type="datetime-local" required error={errors.found_at?.message}
            {...register('found_at', { required: 'Date/time is required' })} />

          <Input label="Where is it being kept?" placeholder="e.g. Security office" {...register('holding_location')} />

          <div>
            <label className="text-sm font-medium text-primary">Identifying details</label>
            <textarea
              rows={2}
              placeholder="Something you noticed that the owner should be able to confirm."
              className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-primary placeholder:text-muted-token outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
              {...register('identifying_details')}
            />
          </div>

          <div>
            <label className="text-sm font-medium text-primary">Photo (optional)</label>
            <label className="mt-1.5 flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-[var(--border-strong)] p-3.5 text-sm text-muted-token hover:bg-[var(--bg-surface-hover)]">
              {imagePreview ? <img src={imagePreview} alt="" className="h-12 w-12 rounded-md object-cover" /> : <ImageIcon className="h-5 w-5" />}
              {imageFile ? imageFile.name : 'Attach a photo'}
              <input type="file" accept="image/*" className="hidden" onChange={handleImage} />
            </label>
          </div>

          <Button type="submit" icon={Send} loading={isSubmitting} className="w-full">Report found item</Button>
        </form>
      </Card>
    </div>
  )
}
