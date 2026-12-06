import { Loader2 } from 'lucide-react'

export default function PageSpinner() {
  return (
    <div className="flex h-screen w-full items-center justify-center bg-[var(--bg-app)]">
      <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
    </div>
  )
}
