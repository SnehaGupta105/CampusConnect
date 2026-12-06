import { roleLabel } from '@/utils/roles'
import Badge from '@/components/ui/Badge'

function greeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

export default function WelcomeHeader({ profile }) {
  const firstName = profile?.full_name?.split(' ')[0] || 'there'
  return (
    <div className="surface-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-primary sm:text-2xl">
            {greeting()}, {firstName} 👋
          </h1>
          <p className="mt-1 text-sm text-muted-token">
            {profile?.college_name}
            {profile?.department_name ? ` · ${profile.department_name}` : ''}
            {profile?.year_or_semester ? ` · ${profile.year_or_semester}` : ''}
            {profile?.is_hostel_resident ? ' · Hostel Resident' : ''}
          </p>
        </div>
        <Badge tone="brand">{roleLabel(profile?.role)}</Badge>
      </div>
    </div>
  )
}
