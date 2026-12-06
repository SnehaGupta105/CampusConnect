import { Outlet } from 'react-router-dom'
import Sidebar from '@/components/layout/Sidebar'
import Topbar from '@/components/layout/Topbar'
import Toaster from '@/components/ui/Toaster'
import AnnouncementBanner from '@/components/layout/AnnouncementBanner'
import NotificationWatcher from '@/components/layout/NotificationWatcher'

export default function DashboardLayout() {
  return (
    <div className="flex h-screen overflow-hidden bg-[var(--bg-app)]">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar />
        <AnnouncementBanner />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
      <NotificationWatcher />
      <Toaster />
    </div>
  )
}
