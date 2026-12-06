import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import Card from '@/components/ui/Card'
import Select from '@/components/ui/Select'
import Skeleton from '@/components/ui/Skeleton'
import { adminService } from '@/services/adminService'
import { parseApiError } from '@/services/api'
import { cn } from '@/utils/cn'

const C = { primary: '#4f46e5', green: '#10b981', amber: '#f59e0b', rose: '#f43f5e', axis: '#94a3b8' }
const TONE = { warn: 'text-amber-600 dark:text-amber-400', good: 'text-emerald-600 dark:text-emerald-400' }
const shortDate = (d) => d.slice(5)
const sum = (rows, k) => rows.reduce((a, r) => a + r[k], 0)

function ChartCard({ title, summary, children, className }) {
  return (
    <Card className={className}>
      <h2 className="text-sm font-semibold text-primary">{title}</h2>
      <p className="mt-0.5 text-xs text-muted-token">{summary}</p>
      <div className="mt-4 h-56" role="img" aria-label={`${title}. ${summary}`}>{children}</div>
    </Card>
  )
}

const axisProps = { tick: { fontSize: 11, fill: C.axis }, stroke: C.axis, tickLine: false }
const grid = <CartesianGrid strokeDasharray="3 3" stroke="#94a3b855" vertical={false} />

export default function OverviewPage() {
  const [days, setDays] = useState(30)
  const [state, setState] = useState({ days: null, data: null, error: '' })

  useEffect(() => {
    let cancelled = false
    adminService.overview(days)
      .then((r) => !cancelled && setState({ days, data: r.data, error: '' }))
      .catch((e) => !cancelled && setState({ days, data: null, error: parseApiError(e).message }))
    return () => { cancelled = true }
  }, [days])

  const cur = state.days === days ? state : null
  const d = cur?.data
  const ch = d?.charts

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Select aria-label="Period" value={days} onChange={(e) => setDays(Number(e.target.value))} className="w-44">
          <option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option>
        </Select>
      </div>

      {!cur && <div className="grid grid-cols-2 gap-4 md:grid-cols-5">{Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>}
      {cur?.error && <Card><p className="text-sm text-red-600">{cur.error}</p></Card>}

      {d && (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-5" data-testid="kpis">
            {d.kpis.map((k) => (
              <Link key={k.key} to={k.link} className="surface-card block p-4 transition-transform duration-150 hover:-translate-y-0.5">
                <p className={cn('font-display text-2xl font-bold text-primary', TONE[k.tone])}>{k.value}</p>
                <p className="mt-1 text-xs font-medium text-secondary">{k.label}</p>
                <p className="mt-0.5 text-[11px] text-muted-token">{k.hint}</p>
              </Link>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <ChartCard title="Complaint trend" summary={`${sum(ch.complaint_trend, 'created')} reported · ${sum(ch.complaint_trend, 'resolved')} resolved in ${d.period_days} days`}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={ch.complaint_trend}>{grid}<XAxis dataKey="date" tickFormatter={shortDate} interval="preserveStartEnd" {...axisProps} /><YAxis allowDecimals={false} width={28} {...axisProps} /><Tooltip /><Legend />
                  <Area type="monotone" dataKey="created" name="Reported" stroke={C.primary} fill={C.primary} fillOpacity={0.15} />
                  <Area type="monotone" dataKey="resolved" name="Resolved" stroke={C.green} fill={C.green} fillOpacity={0.15} />
                </AreaChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Complaints by category" summary={ch.complaint_categories.length ? `${ch.complaint_categories[0].label} is highest (${ch.complaint_categories[0].count})` : 'No complaints in this period'}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ch.complaint_categories} layout="vertical" margin={{ left: 24 }}>{grid}<XAxis type="number" allowDecimals={false} {...axisProps} /><YAxis type="category" dataKey="label" width={96} {...axisProps} /><Tooltip />
                  <Bar dataKey="count" name="Complaints" fill={C.primary} radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Queue usage by hour" summary={`${sum(ch.queue_usage.by_hour, 'tokens')} tokens issued · ${ch.queue_usage.by_service[0] ? `busiest: ${ch.queue_usage.by_service[0].service}` : 'no queue activity'}`}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ch.queue_usage.by_hour}>{grid}<XAxis dataKey="hour" tickFormatter={(h) => `${h}h`} interval={2} {...axisProps} /><YAxis allowDecimals={false} width={28} {...axisProps} /><Tooltip labelFormatter={(h) => `${h}:00`} />
                  <Bar dataKey="tokens" name="Tokens" fill={C.amber} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Donation activity" summary={`${sum(ch.donation_activity, 'listed')} listed · ${sum(ch.donation_activity, 'collected')} collected`}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ch.donation_activity}>{grid}<XAxis dataKey="date" tickFormatter={shortDate} interval="preserveStartEnd" {...axisProps} /><YAxis allowDecimals={false} width={28} {...axisProps} /><Tooltip /><Legend />
                  <Bar dataKey="listed" name="Listed" fill={C.primary} radius={[4, 4, 0, 0]} /><Bar dataKey="collected" name="Collected" fill={C.green} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Food sharing activity" summary={`${sum(ch.food_activity, 'listed')} listings · ${sum(ch.food_activity, 'picked_up')} pickups`}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ch.food_activity}>{grid}<XAxis dataKey="date" tickFormatter={shortDate} interval="preserveStartEnd" {...axisProps} /><YAxis allowDecimals={false} width={28} {...axisProps} /><Tooltip /><Legend />
                  <Bar dataKey="listed" name="Listings" fill={C.amber} radius={[4, 4, 0, 0]} /><Bar dataKey="picked_up" name="Pickups" fill={C.green} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="New sign-ups" summary={`${sum(ch.signups, 'registrations')} accounts created`}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={ch.signups}>{grid}<XAxis dataKey="date" tickFormatter={shortDate} interval="preserveStartEnd" {...axisProps} /><YAxis allowDecimals={false} width={28} {...axisProps} /><Tooltip />
                  <Area type="monotone" dataKey="registrations" name="Sign-ups" stroke={C.rose} fill={C.rose} fillOpacity={0.15} />
                </AreaChart>
              </ResponsiveContainer>
            </ChartCard>

            {ch.queue_usage.by_service.length > 0 && (
              <Card>
                <h2 className="text-sm font-semibold text-primary">Busiest offices</h2>
                <ul className="mt-4 divide-y divide-[var(--border-subtle)]">
                  {ch.queue_usage.by_service.map((s) => <li key={s.service} className="flex justify-between py-2.5 text-sm"><span className="text-secondary">{s.service}</span><span className="font-medium text-primary">{s.tokens}</span></li>)}
                </ul>
              </Card>
            )}
          </div>
        </>
      )}
    </div>
  )
}
