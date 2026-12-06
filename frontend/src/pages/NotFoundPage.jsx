import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import Button from '@/components/ui/Button'

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--bg-app)] px-4 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--bg-muted)]">
        <Compass className="h-7 w-7 text-muted-token" />
      </div>
      <h1 className="font-display text-2xl font-bold text-primary">Page not found</h1>
      <p className="max-w-sm text-sm text-muted-token">
        The page you're looking for doesn't exist or may have moved.
      </p>
      <Button as={Link} to="/">Back to home</Button>
    </div>
  )
}
