import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { ArrowLeft, Send } from 'lucide-react'
import Card from '@/components/ui/Card'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import Button from '@/components/ui/Button'
import ErrorBanner from '@/components/ui/ErrorBanner'
import { eventService } from '@/services/eventService'
import { parseApiError } from '@/services/api'
import { useToast } from '@/hooks/useToast'

export default function NewEventPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const [types, setTypes] = useState(null)
  const [serverError, setServerError] = useState('')
  const { register, handleSubmit, watch, setValue, getValues, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { title: '', type: '', club: '', venue: '', description: '', starts_at: '', ends_at: '', registration_required: true, registration_deadline: '', capacity: '' },
  })
  const needsRegistration = watch('registration_required')

  useEffect(() => {
    eventService.organiserTypes().then((r) => { setTypes(r.data); if (r.data[0] && !getValues('type')) setValue('type', r.data[0].value) }).catch(() => setTypes([]))
  }, [getValues, setValue])

  async function onSubmit(v) {
    setServerError('')
    try {
      const { data } = await eventService.create({
        title: v.title, type: v.type, club: v.club, venue: v.venue, description: v.description,
        starts_at: new Date(v.starts_at).toISOString(), ends_at: new Date(v.ends_at).toISOString(),
        registration_required: v.registration_required,
        registration_deadline: v.registration_required && v.registration_deadline ? new Date(v.registration_deadline).toISOString() : null,
        capacity: v.registration_required && v.capacity ? Number(v.capacity) : null,
      })
      toast.success('Event created.')
      navigate(`/events/${data.id}`)
    } catch (e) {
      setServerError(parseApiError(e).message)
    }
  }

  if (types && types.length === 0) {
    return <div className="mx-auto max-w-2xl"><Card><p className="text-sm text-secondary">Your role can't organise events.</p><Button as={Link} to="/events" variant="secondary" className="mt-4">Back</Button></Card></div>
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link to="/events" className="inline-flex items-center gap-1.5 text-sm text-muted-token hover:text-primary"><ArrowLeft className="h-4 w-4" /> Back to events</Link>
      <h1 className="font-display text-xl font-bold text-primary">Organise an event</h1>
      <ErrorBanner>{serverError}</ErrorBanner>
      <Card>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input label="Title" required error={errors.title?.message} {...register('title', { required: 'Add a title' })} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Type" required {...register('type')}>{types?.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</Select>
            <Input label="Club / society (optional)" {...register('club')} />
          </div>
          <Input label="Venue" required error={errors.venue?.message} {...register('venue', { required: 'Where is it?' })} />
          <Textarea label="Description" rows={4} {...register('description')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Starts" type="datetime-local" required error={errors.starts_at?.message}
              {...register('starts_at', { required: 'Required', validate: (x) => new Date(x) > new Date() || 'Must be in the future' })} />
            <Input label="Ends" type="datetime-local" required error={errors.ends_at?.message}
              {...register('ends_at', { required: 'Required', validate: (x) => new Date(x) > new Date(getValues('starts_at')) || 'Must be after the start' })} />
          </div>
          <label className="flex items-center gap-2 text-sm text-secondary"><input type="checkbox" {...register('registration_required')} /> Students need to register</label>
          {needsRegistration && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Registration deadline (optional)" type="datetime-local" {...register('registration_deadline')} />
              <Input label="Seats (blank = unlimited)" type="number" min={1} {...register('capacity')} />
            </div>
          )}
          <Button type="submit" icon={Send} loading={isSubmitting} className="w-full">Create event</Button>
        </form>
      </Card>
    </div>
  )
}
