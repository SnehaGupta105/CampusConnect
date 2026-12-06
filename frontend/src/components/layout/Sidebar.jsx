import { NavLink } from 'react-router-dom'
import { X } from 'lucide-react'
import Logo from '@/components/common/Logo'
import { NAV_SECTIONS, isNavItemVisible } from '@/utils/navigation'
import { useAuthStore } from '@/store/authStore'
import { useUiStore } from '@/store/uiStore'
import { cn } from '@/utils/cn'

function NavItems({ onNavigate }) {
  const profile = useAuthStore((s) => s.user?.profile)

  return (
    <nav className="flex-1 space-y-6 overflow-y-auto thin-scrollbar px-3 py-4">
      {NAV_SECTIONS.map((section) => {
        const items = section.items.filter((item) => isNavItemVisible(item, profile))
        if (items.length === 0) return null
        return (
          <div key={section.title}>
            <p className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-token">
              {section.title}
            </p>
            <div className="mt-2 space-y-0.5">
              {items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-200'
                        : 'text-secondary hover:bg-[var(--bg-surface-hover)] hover:text-primary'
                    )
                  }
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </NavLink>
              ))}
            </div>
          </div>
        )
      })}
    </nav>
  )
}

export default function Sidebar() {
  const mobileOpen = useUiStore((s) => s.sidebarMobileOpen)
  const setMobileOpen = useUiStore((s) => s.setSidebarMobileOpen)

  return (
    <>
      {/* Desktop */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:flex">
        <div className="flex h-16 items-center border-b border-[var(--border-subtle)] px-5">
          <Logo />
        </div>
        <NavItems />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 flex h-full w-72 flex-col bg-[var(--bg-surface)] animate-fade-in-up">
            <div className="flex h-16 items-center justify-between border-b border-[var(--border-subtle)] px-5">
              <Logo />
              <button onClick={() => setMobileOpen(false)} className="p-1 text-secondary">
                <X className="h-5 w-5" />
              </button>
            </div>
            <NavItems onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}
    </>
  )
}
