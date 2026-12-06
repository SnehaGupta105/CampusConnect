import { Star } from 'lucide-react'
import { cn } from '@/utils/cn'

export default function StarRating({ value, onChange, size = 'h-7 w-7' }) {
  return (
    <div className="flex gap-1" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => onChange(n)}>
          <Star className={cn(size, 'transition-colors', n <= value ? 'fill-amber-400 text-amber-400' : 'text-[var(--border-strong)]')} />
        </button>
      ))}
    </div>
  )
}
