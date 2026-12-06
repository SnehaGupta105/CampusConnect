import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import PageSpinner from '@/components/ui/PageSpinner'
import { useInitAuth } from '@/hooks/useInitAuth'

import PublicLayout from '@/layouts/PublicLayout'
import AuthLayout from '@/layouts/AuthLayout'
import DashboardLayout from '@/layouts/DashboardLayout'

import ProtectedRoute from '@/routes/ProtectedRoute'
import PublicRoute from '@/routes/PublicRoute'
import RoleRoute from '@/routes/RoleRoute'
import { Navigate } from 'react-router-dom'

import LandingPage from '@/pages/public/LandingPage'
import LoginPage from '@/pages/auth/LoginPage'
import RegisterPage from '@/pages/auth/RegisterPage'
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage'
import ResetPasswordPage from '@/pages/auth/ResetPasswordPage'
import VerifyEmailPage from '@/pages/auth/VerifyEmailPage'
import DashboardPage from '@/pages/dashboard/DashboardPage'
import ProfilePage from '@/pages/profile/ProfilePage'
import SettingsPage from '@/pages/settings/SettingsPage'
import NotFoundPage from '@/pages/NotFoundPage'

const ComplaintsListPage = lazy(() => import('@/pages/campus-fix/ComplaintsListPage'))
const NewComplaintPage = lazy(() => import('@/pages/campus-fix/NewComplaintPage'))
const ComplaintDetailPage = lazy(() => import('@/pages/campus-fix/ComplaintDetailPage'))

const LostFoundPage = lazy(() => import('@/pages/lost-found/LostFoundPage'))
const NewLostItemPage = lazy(() => import('@/pages/lost-found/NewLostItemPage'))
const NewFoundItemPage = lazy(() => import('@/pages/lost-found/NewFoundItemPage'))
const LostItemDetailPage = lazy(() => import('@/pages/lost-found/LostItemDetailPage'))
const FoundItemDetailPage = lazy(() => import('@/pages/lost-found/FoundItemDetailPage'))
const ClaimsPage = lazy(() => import('@/pages/lost-found/ClaimsPage'))

const DonationsListPage = lazy(() => import('@/pages/donations/DonationsListPage'))
const NewDonationPage = lazy(() => import('@/pages/donations/NewDonationPage'))
const DonationDetailPage = lazy(() => import('@/pages/donations/DonationDetailPage'))

const MealSharePage = lazy(() => import('@/pages/mealshare/MealSharePage'))
const NewFoodSharePage = lazy(() => import('@/pages/mealshare/NewFoodSharePage'))
const FoodShareDetailPage = lazy(() => import('@/pages/mealshare/FoodShareDetailPage'))

const BloodPage = lazy(() => import('@/pages/blood/BloodPage'))
const NewBloodRequestPage = lazy(() => import('@/pages/blood/NewBloodRequestPage'))
const BloodRequestDetailPage = lazy(() => import('@/pages/blood/BloodRequestDetailPage'))

const AccessBridgePage = lazy(() => import('@/pages/accessbridge/AccessBridgePage'))
const QueuePage = lazy(() => import('@/pages/queue/QueuePage'))
const QueueManagePage = lazy(() => import('@/pages/queue/QueueManagePage'))

const AnnouncementsPage = lazy(() => import('@/pages/announcements/AnnouncementsPage'))
const NewAnnouncementPage = lazy(() => import('@/pages/announcements/NewAnnouncementPage'))
const EventsPage = lazy(() => import('@/pages/events/EventsPage'))
const NewEventPage = lazy(() => import('@/pages/events/NewEventPage'))
const EventDetailPage = lazy(() => import('@/pages/events/EventDetailPage'))
const HostelPage = lazy(() => import('@/pages/hostel/HostelPage'))
const MessPage = lazy(() => import('@/pages/mess/MessPage'))
const SearchPage = lazy(() => import('@/pages/search/SearchPage'))
const NotificationsPage = lazy(() => import('@/pages/notifications/NotificationsPage'))
const InsightsPage = lazy(() => import('@/pages/admin/InsightsPage'))
const AdminLayout = lazy(() => import('@/pages/admin/AdminLayout'))
const AdminOverviewPage = lazy(() => import('@/pages/admin/OverviewPage'))
const AdminUsersPage = lazy(() => import('@/pages/admin/UsersPage'))
const AdminVerificationsPage = lazy(() => import('@/pages/admin/VerificationsPage'))
const AdminManagePage = lazy(() => import('@/pages/admin/ManagePage'))
const AdminReportsPage = lazy(() => import('@/pages/admin/ReportsPage'))
const AdminAuditPage = lazy(() => import('@/pages/admin/AuditPage'))

export default function App() {
  useInitAuth()

  return (
    <Suspense fallback={<PageSpinner />}>
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<LandingPage />} />
      </Route>

      <Route element={<PublicRoute />}>
        <Route element={<AuthLayout />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
          <Route path="reset-password/:uid/:token" element={<ResetPasswordPage />} />
        </Route>
      </Route>

      {/* Email verification works whether the visitor is logged in or not */}
      <Route element={<AuthLayout />}>
        <Route path="verify-email/:uidb64/:token" element={<VerifyEmailPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="settings" element={<SettingsPage />} />

          <Route path="campus-fix" element={<ComplaintsListPage />} />
          <Route path="campus-fix/new" element={<NewComplaintPage />} />
          <Route path="campus-fix/:id" element={<ComplaintDetailPage />} />

          <Route path="lost-found" element={<LostFoundPage />} />
          <Route path="lost-found/report-lost" element={<NewLostItemPage />} />
          <Route path="lost-found/report-found" element={<NewFoundItemPage />} />
          <Route path="lost-found/lost/:id" element={<LostItemDetailPage />} />
          <Route path="lost-found/found/:id" element={<FoundItemDetailPage />} />
          <Route path="lost-found/claims" element={<ClaimsPage />} />

          <Route path="donations" element={<DonationsListPage />} />
          <Route path="donations/new" element={<NewDonationPage />} />
          <Route path="donations/:id" element={<DonationDetailPage />} />

          <Route path="mealshare" element={<MealSharePage />} />
          <Route path="mealshare/new" element={<NewFoodSharePage />} />
          <Route path="mealshare/:id" element={<FoodShareDetailPage />} />

          <Route path="blood" element={<BloodPage />} />
          <Route path="blood/new" element={<NewBloodRequestPage />} />
          <Route path="blood/:id" element={<BloodRequestDetailPage />} />

          <Route path="accessbridge" element={<AccessBridgePage />} />

          <Route path="queue" element={<QueuePage />} />
          <Route path="queue/manage/:id" element={<QueueManagePage />} />

          <Route path="announcements" element={<AnnouncementsPage />} />
          <Route path="announcements/new" element={<NewAnnouncementPage />} />
          <Route path="events" element={<EventsPage />} />
          <Route path="events/new" element={<NewEventPage />} />
          <Route path="events/:id" element={<EventDetailPage />} />
          <Route path="hostel" element={<HostelPage />} />
          <Route path="mess" element={<MessPage />} />
          <Route path="search" element={<SearchPage />} />
          <Route path="notifications" element={<NotificationsPage />} />

          <Route element={<RoleRoute allow={['admin']} />}>
            <Route path="admin" element={<AdminLayout />}>
              <Route index element={<AdminOverviewPage />} />
              <Route path="insights" element={<InsightsPage />} />
              <Route path="users" element={<AdminUsersPage />} />
              <Route path="verifications" element={<AdminVerificationsPage />} />
              <Route path="manage" element={<AdminManagePage />} />
              <Route path="reports" element={<AdminReportsPage />} />
              <Route path="audit" element={<AdminAuditPage />} />
            </Route>
            <Route path="admin/analytics" element={<Navigate to="/admin/insights" replace />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    </Suspense>
  )
}
