import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import PageSpinner from '@/components/ui/PageSpinner'

/** Prevents an already-logged-in user from seeing /login or /register again. */
export default function PublicRoute() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const isLoading = useAuthStore((s) => s.isLoading)

  if (isLoading) return <PageSpinner />
  if (isAuthenticated) return <Navigate to="/dashboard" replace />

  return <Outlet />
}
