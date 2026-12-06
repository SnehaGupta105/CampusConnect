import { NavLink, Outlet } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { cn } from '@/utils/cn'

const TABS = [
  ['/admin', 'Overview', true], ['/admin/insights', 'Insights'], ['/admin/users', 'Users'], ['/admin/verifications', 'Verifications'],
  ['/admin/manage', 'Manage'], ['/admin/reports', 'Reports'], ['/admin/audit', 'Audit log'],
]

export default function AdminLayout() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 dark:bg-brand-900/30"><ShieldCheck className="h-5 w-5 text-brand-600 dark:text-brand-300" /></div>
        <div>
          <h1 className="font-display text-xl font-bold text-primary">Administration</h1>
          <p className="text-sm text-muted-token">Your college at a glance, people, data and a record of every admin action.</p>
        </div>
      </div>
      <nav aria-label="Administration" className="flex gap-1 overflow-x-auto rounded-lg bg-[var(--bg-muted)] p-1">
        {TABS.map(([to, label, end]) => (
          <NavLink key={to} to={to} end={end}
            className={({ isActive }) => cn('whitespace-nowrap rounded-md px-3.5 py-2 text-sm font-medium transition-colors', isActive ? 'bg-[var(--bg-surface)] text-primary shadow-sm' : 'text-muted-token hover:text-secondary')}>
            {label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  )
}
