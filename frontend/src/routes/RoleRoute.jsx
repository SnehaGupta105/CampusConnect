import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'

/**
 * Restricts a route subtree to specific roles, e.g.:
 * <Route element={<RoleRoute allow={[ROLES.ADMIN]} />}>...</Route>
 * Anyone else is redirected back to their own dashboard rather than shown
 * a dead end — the sidebar already hides these links from them.
 */
export default function RoleRoute({ allow = [] }) {
  const role = useAuthStore((s) => s.user?.profile?.role)

  if (!role || !allow.includes(role)) {
    return <Navigate to="/dashboard" replace />
  }

  return <Outlet />
}
