import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, ArrowRight, UserPlus, ShieldCheck, Camera, MailCheck } from 'lucide-react'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Button from '@/components/ui/Button'
import StepIndicator from '@/components/forms/StepIndicator'
import PasswordStrengthMeter from '@/components/forms/PasswordStrengthMeter'
import { registerSchema, STEP_FIELDS } from '@/utils/validation'
import { SELF_REGISTERABLE_ROLES } from '@/utils/roles'
import { campusService, unwrapList } from '@/services/campusService'
import { authService } from '@/services/authService'
import { parseApiError } from '@/services/api'
import { cn } from '@/utils/cn'

const TOTAL_STEPS = 4

export default function RegisterPage() {
  const [step, setStep] = useState(1)
  const [serverError, setServerError] = useState('')
  const [submitted, setSubmitted] = useState(null) // { requiresAdminVerification }
  const [colleges, setColleges] = useState([])
  const [departments, setDepartments] = useState([])
  const [hostels, setHostels] = useState([])
  const [rooms, setRooms] = useState([])
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState(null)

  const {
    register,
    handleSubmit,
    trigger,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    mode: 'onChange',
    defaultValues: {
      full_name: '', email: '', phone: '', password: '', confirm_password: '',
      college: '', department: '', course: '', id_number: '', year_or_semester: '',
      is_hostel_resident: false, hostel: '', room: '', account_type: 'student',
    },
  })

  const password = watch('password')
  const collegeId = watch('college')
  const hostelId = watch('hostel')
  const isHostelResident = watch('is_hostel_resident')
  const accountType = watch('account_type')

  useEffect(() => {
    campusService.listColleges().then((r) => setColleges(unwrapList(r.data))).catch(() => setColleges([]))
  }, [])

  useEffect(() => {
    if (!collegeId) {
      setDepartments([])
      setHostels([])
      return
    }
    campusService.listDepartments(collegeId).then((r) => setDepartments(unwrapList(r.data))).catch(() => setDepartments([]))
    campusService.listHostels(collegeId).then((r) => setHostels(unwrapList(r.data))).catch(() => setHostels([]))
  }, [collegeId])

  useEffect(() => {
    if (!hostelId) {
      setRooms([])
      return
    }
    campusService.listRooms(hostelId).then((r) => setRooms(unwrapList(r.data))).catch(() => setRooms([]))
  }, [hostelId])

  function handlePhotoChange(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
  }

  async function goNext() {
    const valid = await trigger(STEP_FIELDS[step])
    if (valid) setStep((s) => Math.min(s + 1, TOTAL_STEPS))
  }

  function goBack() {
    setStep((s) => Math.max(s - 1, 1))
  }

  async function onSubmit(values) {
    setServerError('')
    const payload = {
      ...values,
      department: values.department || null,
      hostel: values.is_hostel_resident ? values.hostel || null : null,
      room: values.is_hostel_resident ? values.room || null : null,
      profile_photo: photoFile,
    }
    try {
      const { data } = await authService.register(payload)
      setSubmitted({ requiresAdminVerification: data.requires_admin_verification })
    } catch (error) {
      const { message } = parseApiError(error)
      setServerError(message)
      // If backend flags a field error not on the current step, jump user back to it.
    }
  }

  if (submitted) {
    return <SuccessScreen requiresAdminVerification={submitted.requiresAdminVerification} />
  }

  return (
    <div>
      <div className="mb-6 text-center">
        <h1 className="font-display text-2xl font-bold text-primary">Create your CampusConnect account</h1>
        <p className="mt-1.5 text-sm text-muted-token">A few quick steps to set up your campus profile.</p>
      </div>

      <StepIndicator current={step} />

      {serverError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-300">
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className={cn(step !== 1 && 'hidden')}>
          <div className="space-y-4">
            <div className="flex justify-center">
              <label className="group relative flex h-20 w-20 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-muted)]">
                {photoPreview ? (
                  <img src={photoPreview} alt="" className="h-full w-full object-cover" />
                ) : (
                  <Camera className="h-6 w-6 text-muted-token" />
                )}
                <input type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />
              </label>
            </div>
            <Input label="Full name" required error={errors.full_name?.message} {...register('full_name')} />
            <Input label="Email" type="email" required error={errors.email?.message} {...register('email')} />
            <Input label="Phone" type="tel" placeholder="+91XXXXXXXXXX" required error={errors.phone?.message} {...register('phone')} />
            <div>
              <Input label="Password" type="password" required error={errors.password?.message} {...register('password')} />
              <PasswordStrengthMeter password={password} />
            </div>
            <Input label="Confirm password" type="password" required error={errors.confirm_password?.message} {...register('confirm_password')} />
          </div>
        </div>

        <div className={cn(step !== 2 && 'hidden')}>
          <div className="space-y-4">
            <Select label="College / Institute" required error={errors.college?.message} {...register('college')}>
              <option value="">Select your college</option>
              {colleges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <Select
              label="Department"
              required={accountType === 'student'}
              hint={!collegeId ? 'Select a college first' : undefined}
              disabled={!collegeId}
              error={errors.department?.message}
              {...register('department')}
            >
              <option value="">Select department</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
            <Input
              label="Course"
              required={accountType === 'student'}
              placeholder="e.g. B.Tech CSE"
              error={errors.course?.message}
              {...register('course')}
            />
            <Input label={accountType === 'student' ? 'Student ID' : 'Employee ID'} required error={errors.id_number?.message} {...register('id_number')} />
            <Input
              label="Year / Semester"
              required={accountType === 'student'}
              placeholder="e.g. 3rd Year"
              error={errors.year_or_semester?.message}
              {...register('year_or_semester')}
            />
          </div>
        </div>

        <div className={cn(step !== 3 && 'hidden')}>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-primary">Are you a hostel resident?</label>
              <div className="mt-2 flex gap-3">
                {[{ v: true, l: 'Yes' }, { v: false, l: 'No' }].map((opt) => (
                  <label
                    key={opt.l}
                    className={cn(
                      'flex flex-1 cursor-pointer items-center justify-center rounded-lg border py-2.5 text-sm font-medium transition-colors',
                      isHostelResident === opt.v
                        ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-200'
                        : 'border-[var(--border-subtle)] text-secondary hover:bg-[var(--bg-surface-hover)]'
                    )}
                  >
                    <input
                      type="radio"
                      className="hidden"
                      checked={isHostelResident === opt.v}
                      onChange={() => setValue('is_hostel_resident', opt.v, { shouldValidate: true })}
                    />
                    {opt.l}
                  </label>
                ))}
              </div>
            </div>

            {isHostelResident && (
              <>
                <Select label="Hostel" required disabled={!collegeId} error={errors.hostel?.message} {...register('hostel')}>
                  <option value="">Select hostel</option>
                  {hostels.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
                </Select>
                <Select label="Room" disabled={!hostelId} hint="Optional" error={errors.room?.message} {...register('room')}>
                  <option value="">Select room</option>
                  {rooms.map((r) => <option key={r.id} value={r.id}>{r.room_number}</option>)}
                </Select>
              </>
            )}
          </div>
        </div>

        <div className={cn(step !== 4 && 'hidden')}>
          <div className="space-y-3">
            <label className="text-sm font-medium text-primary">Account type</label>
            {SELF_REGISTERABLE_ROLES.map((role) => (
              <label
                key={role.value}
                className={cn(
                  'flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors',
                  accountType === role.value
                    ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/30'
                    : 'border-[var(--border-subtle)] hover:bg-[var(--bg-surface-hover)]'
                )}
              >
                <input type="radio" value={role.value} className="mt-1" {...register('account_type')} />
                <div>
                  <p className="text-sm font-medium text-primary">{role.label}</p>
                  {role.privileged && <p className="mt-0.5 text-xs text-muted-token">Requires Campus Administrator verification.</p>}
                </div>
              </label>
            ))}
            {accountType !== 'student' && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-900/20 dark:text-amber-300">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                Some campus roles require approval from the Campus Administrator before you can access the platform.
              </div>
            )}
          </div>
        </div>

        <div className="mt-8 flex gap-3">
          {step > 1 && (
            <Button type="button" variant="secondary" icon={ArrowLeft} onClick={goBack} className="flex-1">
              Back
            </Button>
          )}
          {step < TOTAL_STEPS ? (
            <Button type="button" onClick={goNext} className="flex-1">
              Continue <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          ) : (
            <Button type="submit" loading={isSubmitting} icon={UserPlus} className="flex-1">
              Create account
            </Button>
          )}
        </div>
      </form>

      <p className="mt-6 text-center text-sm text-muted-token">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-brand-600 hover:text-brand-700">Log in</Link>
      </p>
    </div>
  )
}

function SuccessScreen({ requiresAdminVerification }) {
  return (
    <div className="text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-900/30">
        <MailCheck className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
      </div>
      <h1 className="mt-4 font-display text-xl font-bold text-primary">Check your email</h1>
      <p className="mt-2 text-sm text-muted-token">
        We've sent a verification link to your email address. Please verify it to secure your account.
      </p>
      {requiresAdminVerification && (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-left text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-900/20 dark:text-amber-300">
          <ShieldCheck className="mb-1 h-4 w-4" />
          Your account type also requires verification by a Campus Administrator. You'll be able to log in once it's approved.
        </div>
      )}
      <Button as={Link} to="/login" className="mt-6 w-full">Go to login</Button>
    </div>
  )
}
