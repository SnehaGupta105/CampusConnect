import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Sun, Moon, Monitor, Mail, KeyRound, LogOut } from 'lucide-react'
import Card from '@/components/ui/Card'
import NotificationPreferences from '@/components/forms/NotificationPreferences'
import Button from '@/components/ui/Button'
import { useAuthStore } from '@/store/authStore'
import { useUiStore } from '@/store/uiStore'
import { authService } from '@/services/authService'
import { parseApiError } from '@/services/api'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/utils/cn'

const THEME_OPTIONS = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
]

export default function SettingsPage() {
  const user = useAuthStore((s) => s.user)
  const refreshToken = useAuthStore((s) => s.refreshToken)
  const clearSession = useAuthStore((s) => s.clearSession)
  const theme = useUiStore((s) => s.theme)
  const setTheme = useUiStore((s) => s.setTheme)
  const [sendingReset, setSendingReset] = useState(false)
  const toast = useToast()
  const navigate = useNavigate()

  async function handleChangePassword() {
    setSendingReset(true)
    try {
      await authService.forgotPassword(user.email)
      toast.success('Password reset link sent to your email.')
    } catch (error) {
      toast.error(parseApiError(error).message)
    } finally {
      setSendingReset(false)
    }
  }

  async function handleLogout() {
    try {
      if (refreshToken) await authService.logout(refreshToken)
    } catch {
      // ignore
    } finally {
      clearSession()
      navigate('/login')
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="font-display text-xl font-bold text-primary">Settings</h1>

      <Card>
        <h2 className="text-sm font-semibold text-primary">Account</h2>
        <div className="mt-4 space-y-3">
          <div className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] p-3.5">
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 text-muted-token" />
              <div>
                <p className="text-sm font-medium text-primary">{user?.email}</p>
                <p className="text-xs text-muted-token">Signed in email</p>
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] p-3.5">
            <div className="flex items-center gap-3">
              <KeyRound className="h-4 w-4 text-muted-token" />
              <div>
                <p className="text-sm font-medium text-primary">Password</p>
                <p className="text-xs text-muted-token">We'll email you a secure reset link</p>
              </div>
            </div>
            <Button size="sm" variant="secondary" loading={sendingReset} onClick={handleChangePassword}>
              Change password
            </Button>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] p-3.5">
            <div className="flex items-center gap-3">
              <LogOut className="h-4 w-4 text-muted-token" />
              <div>
                <p className="text-sm font-medium text-primary">Session</p>
                <p className="text-xs text-muted-token">Sign out of CampusConnect on this device</p>
              </div>
            </div>
            <Button size="sm" variant="danger" onClick={handleLogout}>Log out</Button>
          </div>
        </div>
      </Card>

      <Card>
        <h2 className="text-sm font-semibold text-primary">Appearance</h2>
        <div className="mt-4 grid grid-cols-3 gap-3">
          {THEME_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setTheme(opt.value)}
              className={cn(
                'flex flex-col items-center gap-2 rounded-lg border p-4 text-sm font-medium transition-colors',
                theme === opt.value
                  ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-200'
                  : 'border-[var(--border-subtle)] text-secondary hover:bg-[var(--bg-surface-hover)]'
              )}
            >
              <opt.icon className="h-4 w-4" />
              {opt.label}
            </button>
          ))}
        </div>
      </Card>

      <Card>
        <h2 className="mb-4 text-sm font-semibold text-primary">Notifications</h2>
        <NotificationPreferences />
      </Card>
    </div>
  )
}
