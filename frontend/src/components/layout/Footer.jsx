import { Link } from 'react-router-dom'
import Logo from '@/components/common/Logo'

const COLUMNS = [
  {
    title: 'Platform',
    links: [
      { label: 'Why CampusConnect', href: '#why' },
      { label: 'Modules', href: '#modules' },
      { label: 'How it works', href: '#how-it-works' },
      { label: 'FAQ', href: '#faq' },
    ],
  },
  {
    title: 'Account',
    links: [
      { label: 'Log in', to: '/login' },
      { label: 'Create account', to: '/register' },
    ],
  },
]

export default function Footer() {
  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-app)]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          <div className="col-span-2">
            <Logo />
            <p className="mt-3 max-w-xs text-sm text-muted-token">
              One campus. Everything connected. A single platform for campus services,
              community support, and everyday student life.
            </p>
          </div>
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <p className="text-sm font-semibold text-primary">{col.title}</p>
              <ul className="mt-3 space-y-2">
                {col.links.map((link) => (
                  <li key={link.label}>
                    {link.to ? (
                      <Link to={link.to} className="text-sm text-muted-token hover:text-primary">
                        {link.label}
                      </Link>
                    ) : (
                      <a href={link.href} className="text-sm text-muted-token hover:text-primary">
                        {link.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-6 sm:flex-row">
          <p className="text-xs text-muted-token">© {new Date().getFullYear()} CampusConnect. Built as a campus platform demo.</p>
          <p className="text-xs text-muted-token">Made for students, faculty & staff.</p>
        </div>
      </div>
    </footer>
  )
}
