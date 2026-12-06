import { Link } from 'react-router-dom'
import { cn } from '@/utils/cn'

/** Simple "connected campus" mark: overlapping nodes forming a network,
 * paired with the wordmark in the display typeface. */
export default function Logo({ className, iconOnly = false, to = '/' }) {
  return (
    <Link to={to} className={cn('inline-flex items-center gap-2 select-none', className)}>
      <svg width="30" height="30" viewBox="0 0 32 32" fill="none" className="shrink-0">
        <circle cx="16" cy="16" r="15" className="fill-brand-600" />
        <circle cx="11" cy="12" r="2.6" fill="white" />
        <circle cx="21" cy="12" r="2.6" fill="white" />
        <circle cx="16" cy="21" r="2.6" fill="white" />
        <path d="M11 12L16 21M21 12L16 21M11 12L21 12" stroke="white" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
      {!iconOnly && (
        <span className="font-display text-lg font-bold tracking-tight text-primary">
          Campus<span className="text-brand-600">Connect</span>
        </span>
      )}
    </Link>
  )
}
