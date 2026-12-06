import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { KeyRound, CheckCircle2, XCircle } from 'lucide-react'
import Input from '@/components/ui/Input'
import Button from '@/components/ui/Button'
import PasswordStrengthMeter from '@/components/forms/PasswordStrengthMeter'
import { resetPasswordSchema } from '@/utils/validation'
import { authService } from '@/services/authService'
import { parseApiError } from '@/services/api'

export default function ResetPasswordPage() {
  const { uid, token } = useParams()
  const navigate = useNavigate()
  const [status, setStatus] = useState('form') // form | success | error
  const [serverError, setServerError] = useState('')

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(resetPasswordSchema) })

  const newPassword = watch('new_password', '')

  async function onSubmit(values) {
    setServerError('')
    try {
      await authService.resetPassword({ uid, token, ...values })
      setStatus('success')
    } catch (error) {
      setServerError(parseApiError(error).message)
      setStatus('error')
    }
  }

  if (status === 'success') {
    return (
      <div className="text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-900/30">
          <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
        </div>
        <h1 className="mt-4 font-display text-xl font-bold text-primary">Password reset</h1>
        <p className="mt-2 text-sm text-muted-token">Your password has been updated. You can now log in.</p>
        <Button onClick={() => navigate('/login')} className="mt-6 w-full">Go to login</Button>
      </div>
    )
  }

  return (
    <div>
      <div className="mb-6 text-center">
        <h1 className="font-display text-2xl font-bold text-primary">Set a new password</h1>
        <p className="mt-1.5 text-sm text-muted-token">Choose a strong password for your account.</p>
      </div>

      {status === 'error' && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-300">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{serverError || 'This reset link is invalid or has expired.'}</span>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <Input
            label="New password"
            type="password"
            placeholder="••••••••"
            required
            error={errors.new_password?.message}
            {...register('new_password')}
          />
          <PasswordStrengthMeter password={newPassword} />
        </div>
        <Input
          label="Confirm new password"
          type="password"
          placeholder="••••••••"
          required
          error={errors.confirm_password?.message}
          {...register('confirm_password')}
        />
        <Button type="submit" className="w-full" size="lg" loading={isSubmitting} icon={KeyRound}>
          Reset password
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-token">
        <Link to="/login" className="font-medium text-brand-600 hover:text-brand-700">Back to login</Link>
      </p>
    </div>
  )
}
