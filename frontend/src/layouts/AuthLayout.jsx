import { Outlet, Link } from 'react-router-dom'
import Logo from '@/components/common/Logo'

/** Centered card layout shared by login/register/forgot/reset pages. */
export default function AuthLayout() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-app)] px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <div className="surface-card p-6 sm:p-8 animate-fade-in-up">
          <Outlet />
        </div>
        <p className="mt-6 text-center text-xs text-muted-token">
          <Link to="/" className="hover:text-secondary">← Back to CampusConnect home</Link>
        </p>
      </div>
    </div>
  )
}
