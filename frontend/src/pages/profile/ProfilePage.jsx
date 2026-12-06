import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Camera, Pencil, Save, X } from 'lucide-react'
import Card from '@/components/ui/Card'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Button from '@/components/ui/Button'
import Badge from '@/components/ui/Badge'
import { useAuthStore } from '@/store/authStore'
import { authService } from '@/services/authService'
import { parseApiError } from '@/services/api'
import { campusService, unwrapList } from '@/services/campusService'
import { roleLabel } from '@/utils/roles'
import { useToast } from '@/hooks/useToast'

const VERIFICATION_TONE = { approved: 'success', pending: 'warning', rejected: 'danger', not_required: 'neutral' }

export default function ProfilePage() {
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)
  const profile = user?.profile
  const [editing, setEditing] = useState(false)
  const [hostels, setHostels] = useState([])
  const [rooms, setRooms] = useState([])
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState(null)
  const toast = useToast()

  const {
    register,
    handleSubmit,
    watch,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      full_name: profile?.full_name || '',
      phone: profile?.phone || '',
      course: profile?.course || '',
      year_or_semester: profile?.year_or_semester || '',
      is_hostel_resident: profile?.is_hostel_resident || false,
      hostel: profile?.hostel || '',
      room: profile?.room || '',
    },
  })

  const isHostelResident = watch('is_hostel_resident')
  const hostelId = watch('hostel')

  useEffect(() => {
    if (!profile?.college) return
    campusService.listHostels(profile.college).then((r) => setHostels(unwrapList(r.data))).catch(() => {})
  }, [profile?.college])

  useEffect(() => {
    if (!hostelId) {
      setRooms([])
      return
    }
    campusService.listRooms(hostelId).then((r) => setRooms(unwrapList(r.data))).catch(() => {})
  }, [hostelId])

  function startEdit() {
    reset({
      full_name: profile?.full_name || '',
      phone: profile?.phone || '',
      course: profile?.course || '',
      year_or_semester: profile?.year_or_semester || '',
      is_hostel_resident: profile?.is_hostel_resident || false,
      hostel: profile?.hostel || '',
      room: profile?.room || '',
    })
    setEditing(true)
  }

  function handlePhotoChange(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
  }

  async function onSubmit(values) {
    try {
      const payload = {
        ...values,
        hostel: values.is_hostel_resident ? values.hostel || null : null,
        room: values.is_hostel_resident ? values.room || null : null,
        ...(photoFile ? { profile_photo: photoFile } : {}),
      }
      const { data } = await authService.updateProfile(payload)
      setUser(data)
      toast.success('Profile updated successfully.')
      setEditing(false)
      setPhotoFile(null)
    } catch (error) {
      toast.error(parseApiError(error).message)
    }
  }

  if (!profile) return null

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-xl font-bold text-primary">Profile</h1>
        {!editing && <Button variant="secondary" icon={Pencil} onClick={startEdit}>Edit profile</Button>}
      </div>

      <Card>
        <div className="flex flex-col items-center gap-4 border-b border-[var(--border-subtle)] pb-6 text-center sm:flex-row sm:text-left">
          {editing ? (
            <label className="group relative flex h-20 w-20 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-muted)]">
              {photoPreview || profile.profile_photo ? (
                <img src={photoPreview || profile.profile_photo} alt="" className="h-full w-full object-cover" />
              ) : (
                <Camera className="h-6 w-6 text-muted-token" />
              )}
              <input type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />
            </label>
          ) : (
            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-brand-600 text-xl font-semibold text-white">
              {profile.profile_photo ? (
                <img src={profile.profile_photo} alt="" className="h-full w-full object-cover" />
              ) : (
                (profile.full_name || '?').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()
              )}
            </div>
          )}
          <div>
            <p className="text-lg font-semibold text-primary">{profile.full_name}</p>
            <p className="text-sm text-muted-token">{user.email}</p>
            <div className="mt-2 flex flex-wrap justify-center gap-2 sm:justify-start">
              <Badge tone="brand">{roleLabel(profile.role)}</Badge>
              <Badge tone={VERIFICATION_TONE[profile.verification_status] || 'neutral'}>
                {profile.verification_status.replace('_', ' ')}
              </Badge>
            </div>
          </div>
        </div>

        {!editing ? (
          <ReadOnlyView profile={profile} />
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="Full name" required error={errors.full_name?.message} {...register('full_name', { required: 'Required' })} />
              <Input label="Phone" required error={errors.phone?.message} {...register('phone', { required: 'Required' })} />
            </div>

            {profile.role === 'student' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input label="Course" {...register('course')} />
                <Input label="Year / Semester" {...register('year_or_semester')} />
              </div>
            )}

            <div>
              <label className="text-sm font-medium text-primary">Hostel resident?</label>
              <div className="mt-2 flex gap-3">
                <label className="flex items-center gap-2 text-sm text-secondary">
                  <input type="radio" checked={isHostelResident === true} onChange={() => setValue('is_hostel_resident', true)} />
                  Yes
                </label>
                <label className="flex items-center gap-2 text-sm text-secondary">
                  <input type="radio" checked={isHostelResident === false} onChange={() => setValue('is_hostel_resident', false)} />
                  No
                </label>
              </div>
            </div>

            {isHostelResident && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Select label="Hostel" {...register('hostel')}>
                  <option value="">Select hostel</option>
                  {hostels.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
                </Select>
                <Select label="Room" {...register('room')}>
                  <option value="">Select room</option>
                  {rooms.map((r) => <option key={r.id} value={r.id}>{r.room_number}</option>)}
                </Select>
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <Button type="button" variant="secondary" icon={X} onClick={() => setEditing(false)} className="flex-1">Cancel</Button>
              <Button type="submit" icon={Save} loading={isSubmitting} className="flex-1">Save changes</Button>
            </div>
          </form>
        )}
      </Card>
    </div>
  )
}

function ReadOnlyView({ profile }) {
  const rows = [
    ['College', profile.college_name],
    ['Department', profile.department_name || '—'],
    ['Course', profile.course || '—'],
    ['ID Number', profile.id_number],
    ['Year / Semester', profile.year_or_semester || '—'],
    ['Phone', profile.phone],
    ['Hostel Resident', profile.is_hostel_resident ? 'Yes' : 'No'],
    ...(profile.is_hostel_resident ? [['Hostel', profile.hostel_name || '—']] : []),
  ]
  return (
    <dl className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs font-medium uppercase tracking-wide text-muted-token">{label}</dt>
          <dd className="mt-1 text-sm text-primary">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
