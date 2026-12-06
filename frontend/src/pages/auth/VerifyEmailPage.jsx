import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Loader2, CheckCircle2, XCircle } from 'lucide-react'
import Button from '@/components/ui/Button'
import { authService } from '@/services/authService'
import { parseApiError } from '@/services/api'

export default function VerifyEmailPage() {
  const { uidb64, token } = useParams()
  const [status, setStatus] = useState('verifying') // verifying | success | error
  const [message, setMessage] = useState('')

  useEffect(() => {
    let cancelled = false

    async function run() {
      try {
        const { data } = await authService.verifyEmail(uidb64, token)
        if (!cancelled) {
          setStatus('success')
          setMessage(data.detail)
        }
      } catch (error) {
        if (!cancelled) {
          setStatus('error')
          setMessage(parseApiError(error).message)
        }
      }
    }

    run()
    return () => {
      cancelled = true
    }
  }, [uidb64, token])

  return (
    <div className="text-center">
      {status === 'verifying' && (
        <>
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-brand-600" />
          <h1 className="mt-4 font-display text-xl font-bold text-primary">Verifying your email…</h1>
          <p className="mt-2 text-sm text-muted-token">This will just take a moment.</p>
        </>
      )}

      {status === 'success' && (
        <>
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-900/30">
            <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
          </div>
          <h1 className="mt-4 font-display text-xl font-bold text-primary">Email verified</h1>
          <p className="mt-2 text-sm text-muted-token">{message || 'Your email has been verified successfully.'}</p>
          <Button as={Link} to="/login" className="mt-6 w-full">Go to login</Button>
        </>
      )}

      {status === 'error' && (
        <>
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 dark:bg-red-900/30">
            <XCircle className="h-6 w-6 text-red-600 dark:text-red-400" />
          </div>
          <h1 className="mt-4 font-display text-xl font-bold text-primary">Verification failed</h1>
          <p className="mt-2 text-sm text-muted-token">{message || 'This link is invalid or has expired.'}</p>
          <Button as={Link} to="/login" variant="secondary" className="mt-6 w-full">Back to login</Button>
        </>
      )}
    </div>
  )
}
