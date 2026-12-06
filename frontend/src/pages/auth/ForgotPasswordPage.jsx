import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { MailCheck, Send } from 'lucide-react'
import Input from '@/components/ui/Input'
import Button from '@/components/ui/Button'
import { forgotPasswordSchema } from '@/utils/validation'
import { authService } from '@/services/authService'
import { parseApiError } from '@/services/api'

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  const [serverError, setServerError] = useState('')

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(forgotPasswordSchema) })

  async function onSubmit(values) {
    setServerError('')
    try {
      await authService.forgotPassword(values.email)
      setSent(true)
    } catch (error) {
      setServerError(parseApiError(error).message)
    }
  }

  if (sent) {
    return (
      <div className="text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-900/30">
          <MailCheck className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
        </div>
        <h1 className="mt-4 font-display text-xl font-bold text-primary">Check your email</h1>
        <p className="mt-2 text-sm text-muted-token">
          If an account exists for that email, we've sent a link to reset your password.
        </p>
        <Button as={Link} to="/login" variant="secondary" className="mt-6 w-full">Back to login</Button>
      </div>
    )
  }

  return (
    <div>
      <div className="mb-6 text-center">
        <h1 className="font-display text-2xl font-bold text-primary">Forgot your password?</h1>
        <p className="mt-1.5 text-sm text-muted-token">Enter your email and we'll send you a reset link.</p>
      </div>

      {serverError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-300">
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Input
          label="Email"
          type="email"
          placeholder="you@college.edu"
          required
          error={errors.email?.message}
          {...register('email')}
        />
        <Button type="submit" className="w-full" size="lg" loading={isSubmitting} icon={Send}>
          Send reset link
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-token">
        Remembered it? <Link to="/login" className="font-medium text-brand-600 hover:text-brand-700">Log in</Link>
      </p>
    </div>
  )
}
