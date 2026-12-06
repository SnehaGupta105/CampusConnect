import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, UtensilsCrossed, Leaf, Drumstick, Clock, Sparkles } from 'lucide-react'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Select from '@/components/ui/Select'
import Button from '@/components/ui/Button'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import { mealshareService, FOOD_TYPES, FOOD_STATUS_LABELS, FOOD_STATUS_TONE } from '@/services/mealshareService'
import { unwrapList } from '@/services/campusService'
import { timeLeft } from '@/utils/datetime'

export default function MealSharePage() {
  const [byType, setByType] = useState({})
  const [foodType, setFoodType] = useState('')
  const [stats, setStats] = useState(null)
  const items = byType[foodType]

  useEffect(() => {
    mealshareService.stats().then((r) => setStats(r.data)).catch(() => {})
  }, [])

  useEffect(() => {
    let cancelled = false
    const params = { status: 'available' }
    if (foodType) params.food_type = foodType
    mealshareService.list(params)
      .then((r) => !cancelled && setByType((prev) => ({ ...prev, [foodType]: unwrapList(r.data) })))
      .catch(() => !cancelled && setByType((prev) => ({ ...prev, [foodType]: [] })))
    return () => { cancelled = true }
  }, [foodType])

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-primary">MealShare</h1>
          <p className="mt-1 text-sm text-muted-token">Surplus food, shared before it goes to waste.</p>
        </div>
        <Button as={Link} to="/mealshare/new" icon={Plus}>Share food</Button>
      </div>

      {stats && (
        <div className="grid grid-cols-3 gap-3">
          {[
            ['Meals shared', stats.meals_shared],
            ['Servings saved', stats.estimated_servings_saved],
            ['Available now', stats.active_listings],
          ].map(([label, value]) => (
            <Card key={label} className="p-4 text-center">
              <p className="font-display text-2xl font-bold text-primary">{value}</p>
              <p className="mt-0.5 text-xs text-muted-token">{label}</p>
            </Card>
          ))}
        </div>
      )}

      <Select value={foodType} onChange={(e) => setFoodType(e.target.value)} className="max-w-[220px]">
        <option value="">Veg & non-veg</option>
        {FOOD_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </Select>

      {items === undefined && <div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><Skeleton className="h-32" /><Skeleton className="h-32" /></div>}

      {items?.length === 0 && (
        <Card><EmptyState icon={UtensilsCrossed} title="No food available right now" description="Got extra food? Share it so it doesn't go to waste." /></Card>
      )}

      {items && items.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {items.map((f) => (
            <Link key={f.id} to={`/mealshare/${f.id}`}>
              <Card className="h-full transition-transform duration-150 hover:-translate-y-0.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-primary">{f.title}</p>
                    <p className="mt-1 text-xs text-muted-token">{f.quantity_servings} servings · {f.pickup_location}</p>
                  </div>
                  <Badge tone={f.food_type === 'veg' ? 'success' : 'danger'}>
                    {f.food_type === 'veg' ? <Leaf className="h-3 w-3" /> : <Drumstick className="h-3 w-3" />}
                    {f.food_type === 'veg' ? 'Veg' : 'Non-veg'}
                  </Badge>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400"><Clock className="h-3.5 w-3.5" />{timeLeft(f.consume_before)}</span>
                  <Badge tone={FOOD_STATUS_TONE[f.status]}>{FOOD_STATUS_LABELS[f.status]}</Badge>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <p className="flex items-start gap-2 text-xs text-muted-token">
        <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Always check the consume-before time and use your own judgement — if food looks or smells off, don't eat it.
      </p>
    </div>
  )
}
