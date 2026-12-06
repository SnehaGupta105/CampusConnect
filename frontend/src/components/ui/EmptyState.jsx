export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      {Icon && (
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--bg-muted)]">
          <Icon className="h-6 w-6 text-muted-token" />
        </div>
      )}
      <div>
        <p className="text-sm font-medium text-primary">{title}</p>
        {description && <p className="mt-1 max-w-xs text-sm text-muted-token">{description}</p>}
      </div>
      {action}
    </div>
  )
}
