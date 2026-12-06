import Card from '@/components/ui/Card'
import { MEALS } from '@/services/messService'
import { cn } from '@/utils/cn'

export default function MessWeekTab({ menu }) {
  return (
    <Card className="overflow-x-auto p-0">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-[var(--border-subtle)] text-xs uppercase tracking-wide text-muted-token">
            <th className="px-4 py-3 font-medium">Day</th>
            {MEALS.map(([k, l]) => <th key={k} className="px-4 py-3 font-medium">{l}</th>)}
          </tr>
        </thead>
        <tbody>
          {menu.days.map((d) => (
            <tr key={d.weekday} className={cn('border-b border-[var(--border-subtle)] align-top last:border-0', d.is_today && 'bg-brand-50/60 dark:bg-brand-900/10')}>
              <th scope="row" className="px-4 py-3 font-medium text-primary">{d.name}{d.is_today && <span className="ml-1.5 text-[10px] font-semibold uppercase text-brand-600">today</span>}</th>
              {MEALS.map(([k]) => (
                <td key={k} className="px-4 py-3 text-secondary">{d.meals[k].items.length ? d.meals[k].items.join(', ') : <span className="text-muted-token">—</span>}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}
