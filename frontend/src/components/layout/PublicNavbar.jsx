import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Menu, X, Moon, Sun } from 'lucide-react'
import Logo from '@/components/common/Logo'
import Button from '@/components/ui/Button'
import { useUiStore } from '@/store/uiStore'

const LINKS = [
  { label: 'Why CampusConnect', href: '#why' },
  { label: 'Modules', href: '#modules' },
  { label: 'How it works', href: '#how-it-works' },
  { label: 'FAQ', href: '#faq' },
]

export default function PublicNavbar() {
  const [open, setOpen] = useState(false)
  const theme = useUiStore((s) => s.theme)
  const setTheme = useUiStore((s) => s.setTheme)
  const isDark = theme === 'dark'

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-app)]/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Logo />

        <nav className="hidden items-center gap-8 md:flex">
          {LINKS.map((link) => (
            <a key={link.href} href={link.href} className="text-sm font-medium text-secondary transition-colors hover:text-primary">
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <button
            onClick={() => setTheme(isDark ? 'light' : 'dark')}
            className="rounded-lg p-2 text-secondary hover:bg-[var(--bg-surface-hover)] hover:text-primary"
            aria-label="Toggle theme"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <Button as={Link} to="/login" variant="ghost" size="sm">Log in</Button>
          <Button as={Link} to="/register" variant="primary" size="sm">Get Started</Button>
        </div>

        <button className="p-2 md:hidden" onClick={() => setOpen((o) => !o)}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-[var(--border-subtle)] px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-3">
            {LINKS.map((link) => (
              <a key={link.href} href={link.href} onClick={() => setOpen(false)} className="text-sm font-medium text-secondary">
                {link.label}
              </a>
            ))}
          </nav>
          <div className="mt-4 flex gap-2">
            <Button as={Link} to="/login" variant="secondary" className="flex-1">Log in</Button>
            <Button as={Link} to="/register" variant="primary" className="flex-1">Get Started</Button>
          </div>
        </div>
      )}
    </header>
  )
}
