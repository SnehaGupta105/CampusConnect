import SectionCard from './SectionCard'

/** Generic small-stat-row section, reused for queue/hostel/mess/assigned/
 * placement/platform overviews — each just passes a different {label:value} map. */
export default function StatOverview({ title, stats }) {
  return (
    <SectionCard title={title}>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {Object.entries(stats).map(([label, value]) => (
          <div key={label}>
            <p className="font-display text-2xl font-bold text-primary">{value}</p>
            <p className="mt-0.5 text-xs text-muted-token">{label}</p>
          </div>
        ))}
      </div>
    </SectionCard>
  )
}
