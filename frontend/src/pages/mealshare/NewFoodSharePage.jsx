import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { ArrowLeft, Send, ShieldAlert } from 'lucide-react'
import Card from '@/components/ui/Card'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import Button from '@/components/ui/Button'
import ErrorBanner from '@/components/ui/ErrorBanner'
import { mealshareService, FOOD_SOURCES, FOOD_TYPES } from '@/services/mealshareService'
import { parseApiError } from '@/services/api'
import { useToast } from '@/hooks/useToast'
import { toLocalInputValue } from '@/utils/datetime'

export default function NewFoodSharePage() {
  const navigate = useNavigate()
  const toast = useToast()
  const [serverError, setServerError] = useState('')

  // Computed once on mount (not on every render): default to two hours from now.
  const [defaultConsumeBefore] = useState(() => toLocalInputValue(new Date(Date.now() + 2 * 3600 * 1000)))

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    defaultValues: {
      title: '', description: '', source: 'hostel_mess', food_type: 'veg', quantity_servings: 5,
      pickup_location: '', consume_before: defaultConsumeBefore,
    },
  })

  async function onSubmit(values) {
    setServerError('')
    const when = new Date(values.consume_before)
    try {
      const { data } = await mealshareService.create({
        ...values, quantity_servings: Number(values.quantity_servings), consume_before: when.toISOString(),
      })
      toast.success('Food listed. Students nearby can now request it.')
      navigate(`/mealshare/${data.id}`)
    } catch (error) {
      setServerError(parseApiError(error).message)
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link to="/mealshare" className="inline-flex items-center gap-1.5 text-sm text-muted-token hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> Back to MealShare
      </Link>
      <div>
        <h1 className="font-display text-xl font-bold text-primary">Share food</h1>
        <p className="mt-1 text-sm text-muted-token">Listings expire automatically after the consume-before time.</p>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-900/20 dark:text-amber-300">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        Food safety: only share freshly prepared, properly stored food. Be honest about ingredients (veg / non-veg) and set a realistic consume-before time.
      </div>

      <ErrorBanner>{serverError}</ErrorBanner>

      <Card>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input label="What are you sharing?" required placeholder="e.g. Veg biryani, 20 plates" error={errors.title?.message}
            {...register('title', { required: 'Title is required' })} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select label="Source" {...register('source')}>
              {FOOD_SOURCES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
            <Select label="Food type" required {...register('food_type')}>
              {FOOD_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </div>
          <Textarea label="Details" placeholder="Ingredients, allergens, how it's packed..." {...register('description')} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Approx. servings" type="number" min={1} required error={errors.quantity_servings?.message}
              {...register('quantity_servings', { required: 'Required', min: { value: 1, message: 'At least 1' } })} />
            <Input label="Consume before" type="datetime-local" required error={errors.consume_before?.message}
              {...register('consume_before', {
                required: 'Required',
                validate: (v) => new Date(v).getTime() > new Date().getTime() || 'Must be in the future',
              })} />
          </div>
          <Input label="Pickup location" required placeholder="e.g. Mess hall back door" error={errors.pickup_location?.message}
            {...register('pickup_location', { required: 'Pickup location is required' })} />
          <Button type="submit" icon={Send} loading={isSubmitting} className="w-full">Share food</Button>
        </form>
      </Card>
    </div>
  )
}
