import { Link } from 'react-router-dom'
import { QUICK_ACTION_CONFIG } from '@/pages/dashboard/dashboardConfig'

export default function QuickActionGrid({ actions = [] }) {
  return (
    <div>
      <h2 className="text-sm font-semibold text-primary">Quick actions</h2>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {actions.map((key) => {
          const action = QUICK_ACTION_CONFIG[key]
          if (!action) return null
          return (
            <Link
              key={key}
              to={action.to}
              className="surface-card group flex flex-col items-start gap-2.5 p-4 transition-transform duration-150 hover:-translate-y-0.5"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 dark:bg-brand-900/30">
                <action.icon className="h-[18px] w-[18px] text-brand-600 dark:text-brand-300" />
              </div>
              <span className="text-sm font-medium text-primary">{action.label}</span>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
