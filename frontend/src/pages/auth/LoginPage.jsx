import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { LogIn } from 'lucide-react'
import Input from '@/components/ui/Input'
import Button from '@/components/ui/Button'
import { loginSchema } from '@/utils/validation'
import { authService } from '@/services/authService'
import { parseApiError } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import { useToast } from '@/hooks/useToast'

export default function LoginPage() {
  const [serverError, setServerError] = useState('')
  const navigate = useNavigate()
  const location = useLocation()
  const setSession = useAuthStore((s) => s.setSession)
  const toast = useToast()

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginSchema) })

  async function onSubmit(values) {
    setServerError('')
    try {
      const { data } = await authService.login(values.email, values.password)
      setSession({ access: data.access, refresh: data.refresh, user: data.user })
      toast.success(`Welcome back, ${data.user?.profile?.full_name?.split(' ')[0] || ''}!`)
      navigate(location.state?.from || '/dashboard', { replace: true })
    } catch (error) {
      setServerError(parseApiError(error).message)
    }
  }

  return (
    <div>
      <div className="mb-6 text-center">
        <h1 className="font-display text-2xl font-bold text-primary">Welcome back to CampusConnect</h1>
        <p className="mt-1.5 text-sm text-muted-token">Log in to access your campus dashboard.</p>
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
        <div>
          <Input
            label="Password"
            type="password"
            placeholder="••••••••"
            required
            error={errors.password?.message}
            {...register('password')}
          />
          <div className="mt-1.5 text-right">
            <Link to="/forgot-password" className="text-xs font-medium text-brand-600 hover:text-brand-700">
              Forgot password?
            </Link>
          </div>
        </div>

        <Button type="submit" className="w-full" size="lg" loading={isSubmitting} icon={LogIn}>
          Log in
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-token">
        Don't have an account?{' '}
        <Link to="/register" className="font-medium text-brand-600 hover:text-brand-700">Create one</Link>
      </p>
    </div>
  )
}
