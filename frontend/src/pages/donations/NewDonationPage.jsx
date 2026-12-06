import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { ArrowLeft, Send, Image as ImageIcon } from 'lucide-react'
import Card from '@/components/ui/Card'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import Button from '@/components/ui/Button'
import ErrorBanner from '@/components/ui/ErrorBanner'
import { donationService, DONATION_CATEGORIES, DONATION_CONDITIONS } from '@/services/donationService'
import { parseApiError } from '@/services/api'
import { useToast } from '@/hooks/useToast'

export default function NewDonationPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const [serverError, setServerError] = useState('')
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { title: '', category: 'books', description: '', condition: 'good', quantity: 1, pickup_location: '' },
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
      const { data } = await donationService.create({ ...values, quantity: Number(values.quantity), image: imageFile })
      toast.success('Item listed. Thank you for sharing!')
      navigate(`/donations/${data.id}`)
    } catch (error) {
      setServerError(parseApiError(error).message)
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link to="/donations" className="inline-flex items-center gap-1.5 text-sm text-muted-token hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> Back to Donation Hub
      </Link>
      <div>
        <h1 className="font-display text-xl font-bold text-primary">Donate an item</h1>
        <p className="mt-1 text-sm text-muted-token">Only the pickup location is shown publicly — no personal contact details.</p>
      </div>
      <ErrorBanner>{serverError}</ErrorBanner>
      <Card>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input label="What are you donating?" required placeholder="e.g. CSE 3rd year textbooks" error={errors.title?.message}
            {...register('title', { required: 'Title is required' })} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select label="Category" required {...register('category')}>
              {DONATION_CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
            <Select label="Condition" required {...register('condition')}>
              {DONATION_CONDITIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </div>
          <Textarea label="Description" placeholder="Details, edition, size, anything useful..." {...register('description')} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Quantity" type="number" min={1} required error={errors.quantity?.message}
              {...register('quantity', { required: 'Required', min: { value: 1, message: 'At least 1' } })} />
            <Input label="Pickup location" required placeholder="e.g. Hostel Block A lobby" error={errors.pickup_location?.message}
              {...register('pickup_location', { required: 'Pickup location is required' })} />
          </div>
          <div>
            <label className="text-sm font-medium text-primary">Photo (optional)</label>
            <label className="mt-1.5 flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-[var(--border-strong)] p-3.5 text-sm text-muted-token hover:bg-[var(--bg-surface-hover)]">
              {imagePreview ? <img src={imagePreview} alt="" className="h-12 w-12 rounded-md object-cover" /> : <ImageIcon className="h-5 w-5" />}
              {imageFile ? imageFile.name : 'Attach a photo'}
              <input type="file" accept="image/*" className="hidden" onChange={handleImage} />
            </label>
          </div>
          <Button type="submit" icon={Send} loading={isSubmitting} className="w-full">List item</Button>
        </form>
      </Card>
    </div>
  )
}
