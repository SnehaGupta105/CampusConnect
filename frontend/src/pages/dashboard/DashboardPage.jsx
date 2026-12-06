import { useEffect, useState } from 'react'
import { useAuthStore } from '@/store/authStore'
import { ROLE_DASHBOARD_CONFIG } from '@/utils/roles'
import { api } from '@/services/api'
import WelcomeHeader from '@/components/dashboard/WelcomeHeader'
import QuickActionGrid from '@/components/dashboard/QuickActionGrid'
import ActivityList from '@/components/dashboard/ActivityList'
import CampusUpdates from '@/components/dashboard/CampusUpdates'
import SmartSuggestions from '@/components/dashboard/SmartSuggestions'
import StatOverview from '@/components/dashboard/StatOverview'
import PendingVerifications from '@/components/dashboard/PendingVerifications'

const STAT_TITLES = {
  queue_overview: 'Queue Overview', hostel_overview: 'Hostel Overview', mess_overview: 'Mess Overview',
  assigned_issues: 'Assigned Issues', placement_pipeline: 'Placement Pipeline', platform_overview: 'Platform Overview',
}

export default function DashboardPage() {
  const profile = useAuthStore((s) => s.user?.profile)
  const config = ROLE_DASHBOARD_CONFIG[profile?.role] || ROLE_DASHBOARD_CONFIG.student
  const [data, setData] = useState(null) // { activity, stats, suggestions } | false on failure

  useEffect(() => {
    api.get('/analytics/dashboard/').then((r) => setData(r.data)).catch(() => setData(false))
  }, [])

  const renderers = {
    my_activity: () => <ActivityList key="my_activity" items={data === null ? null : data ? data.activity : []} />,
    campus_updates: () => <CampusUpdates key="campus_updates" />,
    smart_suggestions: () => <SmartSuggestions key="smart_suggestions" items={data === null ? null : data ? data.suggestions : []} />,
    pending_verifications: () => <PendingVerifications key="pending_verifications" />,
  }
  // Role statistics only render when the server says they apply to this person (e.g. you run a queue).
  Object.keys(STAT_TITLES).forEach((key) => {
    renderers[key] = () => (data?.stats?.[key] ? <StatOverview key={key} title={STAT_TITLES[key]} stats={data.stats[key]} /> : null)
  })

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <WelcomeHeader profile={profile} />
      <QuickActionGrid actions={config.quickActions} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {config.sections.map((key) => renderers[key]?.())}
      </div>
    </div>
  )
}
