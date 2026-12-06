import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { ArrowLeft, Send, Siren } from 'lucide-react'
import Card from '@/components/ui/Card'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import Button from '@/components/ui/Button'
import ErrorBanner from '@/components/ui/ErrorBanner'
import { bloodService, BLOOD_GROUPS, URGENCY_LEVELS } from '@/services/bloodService'
import { parseApiError } from '@/services/api'
import { useToast } from '@/hooks/useToast'

export default function NewBloodRequestPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const [serverError, setServerError] = useState('')

  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { blood_group_needed: 'O+', units_needed: 1, patient_name: '', hospital: '', urgency: 'normal', contact_note: '' },
  })
  const urgency = watch('urgency')

  async function onSubmit(values) {
    setServerError('')
    try {
      const { data } = await bloodService.createRequest({ ...values, units_needed: Number(values.units_needed) })
      toast.success('Request posted. Compatible donors can now respond.')
      navigate(`/blood/${data.id}`)
    } catch (error) {
      setServerError(parseApiError(error).message)
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link to="/blood" className="inline-flex items-center gap-1.5 text-sm text-muted-token hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> Back to Blood Connect
      </Link>
      <div>
        <h1 className="font-display text-xl font-bold text-primary">Request blood</h1>
        <p className="mt-1 text-sm text-muted-token">Donors who respond will share their contact details with you directly.</p>
      </div>

      {urgency === 'emergency' && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-300">
          <Siren className="mt-0.5 h-4 w-4 shrink-0" />
          For a medical emergency, contact the campus health center or local emergency services first — this platform supplements, not replaces, them.
        </div>
      )}

      <ErrorBanner>{serverError}</ErrorBanner>

      <Card>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Select label="Blood group" required {...register('blood_group_needed')}>
              {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
            </Select>
            <Input label="Units" type="number" min={1} required error={errors.units_needed?.message}
              {...register('units_needed', { required: 'Required', min: { value: 1, message: 'At least 1' } })} />
            <Select label="Urgency" required {...register('urgency')}>
              {URGENCY_LEVELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </div>
          <Input label="Patient name" placeholder="Optional" {...register('patient_name')} />
          <Input label="Hospital / location" placeholder="e.g. Campus Health Center" {...register('hospital')} />
          <Textarea label="Note for responders" rows={2} placeholder="Any instructions (ward, timing...)" {...register('contact_note')} />
          <Button type="submit" icon={Send} loading={isSubmitting} className="w-full">Post request</Button>
        </form>
      </Card>
    </div>
  )
}
