import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Menu, Search, ChevronDown, User, Settings, LogOut } from 'lucide-react'
import NotificationBell from '@/components/layout/NotificationBell'
import { useNotificationStore } from '@/store/notificationStore'
import { useAuthStore } from '@/store/authStore'
import { useUiStore } from '@/store/uiStore'
import { useToast } from '@/hooks/useToast'
import { authService } from '@/services/authService'
import { roleLabel } from '@/utils/roles'
import Badge from '@/components/ui/Badge'
import { cn } from '@/utils/cn'

export default function Topbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [query, setQuery] = useState('')
  const menuRef = useRef(null)
  const navigate = useNavigate()
  const toast = useToast()
  const setMobileOpen = useUiStore((s) => s.setSidebarMobileOpen)
  const user = useAuthStore((s) => s.user)
  const refreshToken = useAuthStore((s) => s.refreshToken)
  const clearSession = useAuthStore((s) => s.clearSession)
  const profile = user?.profile

  useEffect(() => {
    function onClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  async function handleLogout() {
    try {
      if (refreshToken) await authService.logout(refreshToken)
    } catch {
      // ignore — we clear the local session regardless
    } finally {
      clearSession()
      useNotificationStore.getState().clear()
      toast.info('You have been logged out.')
      navigate('/login')
    }
  }

  const initials = (profile?.full_name || user?.email || '?')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <header className="flex h-16 shrink-0 items-center gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 sm:px-6">
      <button className="p-1.5 text-secondary lg:hidden" onClick={() => setMobileOpen(true)}>
        <Menu className="h-5 w-5" />
      </button>

      <form
        role="search"
        className="relative hidden max-w-sm flex-1 md:block"
        onSubmit={(e) => {
          e.preventDefault()
          const q = query.trim()
          if (q.length >= 3) navigate(`/search?q=${encodeURIComponent(q)}`)
        }}
      >
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-token" />
        <input
          aria-label="Search CampusConnect"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search CampusConnect… e.g. “I can't pay my fees”"
          className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-muted)] pl-9 pr-3 text-sm text-primary placeholder:text-muted-token outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
        />
      </form>

      <div className="ml-auto flex items-center gap-2">
        <NotificationBell />

        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setMenuOpen((o) => !o)}
            className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-[var(--bg-surface-hover)]"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-xs font-semibold text-white">
              {initials}
            </div>
            <div className="hidden text-left sm:block">
              <p className="text-sm font-medium leading-tight text-primary">{profile?.full_name || user?.email}</p>
              <p className="text-xs leading-tight text-muted-token">{roleLabel(profile?.role)}</p>
            </div>
            <ChevronDown className="hidden h-4 w-4 text-muted-token sm:block" />
          </button>

          {menuOpen && (
            <div className="surface-card absolute right-0 top-full mt-2 w-56 p-1.5 animate-fade-in-up">
              <div className="flex items-center gap-2 px-2.5 py-2">
                <p className="truncate text-sm font-medium text-primary">{user?.email}</p>
              </div>
              {profile?.verification_status && (
                <div className="px-2.5 pb-2">
                  <Badge tone={profile.verification_status === 'rejected' ? 'danger' : profile.verification_status === 'pending' ? 'warning' : 'success'}>
                    {profile.verification_status.replace('_', ' ')}
                  </Badge>
                </div>
              )}
              <div className="h-px bg-[var(--border-subtle)]" />
              <Link to="/profile" onClick={() => setMenuOpen(false)} className={cn(itemClass)}>
                <User className="h-4 w-4" /> Profile
              </Link>
              <Link to="/settings" onClick={() => setMenuOpen(false)} className={cn(itemClass)}>
                <Settings className="h-4 w-4" /> Settings
              </Link>
              <div className="h-px bg-[var(--border-subtle)]" />
              <button onClick={handleLogout} className={cn(itemClass, 'w-full text-red-600 dark:text-red-400')}>
                <LogOut className="h-4 w-4" /> Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

const itemClass =
  'flex items-center gap-2 rounded-md px-2.5 py-2 text-sm text-secondary hover:bg-[var(--bg-surface-hover)] hover:text-primary'
