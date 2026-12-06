import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight, Wrench, Search, Gift, UtensilsCrossed, Droplet, Compass,
  Ticket, Building2, Soup, CalendarDays, Megaphone, ClipboardList,
  UserSearch, Timer, PackageSearch, GraduationCap,
  Briefcase, Landmark, HeartHandshake, ChevronDown, Bell, LayoutDashboard,
} from 'lucide-react'
import Button from '@/components/ui/Button'
import Badge from '@/components/ui/Badge'
import { cn } from '@/utils/cn'

const PROBLEMS = [
  { icon: Wrench, text: 'Campus issues — broken Wi-Fi, plumbing, furniture — are hard to track and easy to forget.' },
  { icon: Search, text: "Lost items rarely make it back to their owners without a shared, searchable system." },
  { icon: Compass, text: "Students often don't know which office or service actually handles their problem." },
  { icon: Timer, text: 'Long queues at the account office or T&P cell waste hours every semester.' },
  { icon: PackageSearch, text: 'Usable books, clothes and food go to waste instead of reaching students who need them.' },
  { icon: Building2, text: 'Hostel and mess information stays scattered across notice boards and group chats.' },
]

const MODULES = [
  { icon: Wrench, name: 'Campus Fix', desc: 'Report and track campus maintenance issues end-to-end.' },
  { icon: Search, name: 'ReConnect', desc: 'Lost & found with smart matching and verified handover.' },
  { icon: Gift, name: 'Donation Hub', desc: 'Share books, clothes, electronics and more with fellow students.' },
  { icon: UtensilsCrossed, name: 'MealShare', desc: 'Redirect surplus hostel and event food to students who need it.' },
  { icon: Droplet, name: 'Blood Connect', desc: 'Find and coordinate with campus blood donors quickly.' },
  { icon: Compass, name: 'AccessBridge', desc: 'Describe your problem in plain language, get routed instantly.' },
  { icon: Ticket, name: 'Digital Queue', desc: 'Take a virtual token for campus offices — no more standing in line.' },
  { icon: Building2, name: 'Hostel Hub', desc: 'Notices, rules, timings and maintenance for hostel residents.' },
  { icon: Soup, name: 'Mess Hub', desc: 'Daily/weekly menus, timings and food feedback in one place.' },
  { icon: CalendarDays, name: 'Events', desc: 'Workshops, hackathons and placement drives, with reminders.' },
  { icon: Megaphone, name: 'Announcements', desc: 'Targeted updates by college, department, role and hostel status.' },
]

const STEPS = [
  { title: 'Create your account', desc: 'Register in a few guided steps — students get instant access.' },
  { title: 'Set up your campus profile', desc: 'College, department, course and hostel details personalize everything.' },
  { title: 'Get your personalized dashboard', desc: 'See what matters to you — your role, your campus, your hostel.' },
  { title: 'Access every campus service', desc: 'Complaints, lost & found, donations, queues, and more — one place.' },
  { title: 'Connect · Report · Share · Resolve', desc: 'A campus that actually works together.' },
]

const ROLES = [
  { icon: GraduationCap, name: 'Student', desc: 'Report issues, share resources, join queues, get support.' },
  { icon: Briefcase, name: 'Faculty', desc: 'Post updates, raise requests, stay connected to campus life.' },
  { icon: UserSearch, name: 'T&P Cell', desc: 'Run placement announcements, events and student outreach.' },
  { icon: Landmark, name: 'Account Office', desc: 'Manage service queues and fee-related student requests.' },
  { icon: Building2, name: 'Hostel Staff', desc: 'Handle hostel complaints, notices and resident services.' },
  { icon: Soup, name: 'Mess Staff', desc: 'Publish menus and manage mess feedback and surplus food.' },
  { icon: Wrench, name: 'Maintenance Staff', desc: 'Get assigned campus issues and track resolution.' },
  { icon: HeartHandshake, name: 'Administrator', desc: 'Verify staff accounts, manage the platform, view analytics.' },
]

const FAQS = [
  { q: 'Who can create an account?', a: 'Any student can register instantly. Faculty and staff roles (T&P Cell, Account Office, Hostel/Mess/Maintenance Staff) can also register, but need approval from a Campus Administrator before they can log in — this keeps privileged access verified.' },
  { q: 'Can I use CampusConnect if I live off-campus?', a: 'Yes. Hostel residency is optional during registration — everything else works the same, and hostel/mess sections simply stay hidden for non-residents.' },
  { q: 'Is my data shared publicly?', a: 'No. Sensitive details like donor contact information or personal identifiers are never exposed publicly — only what\'s needed for a given request is shared, and only with the relevant party.' },
  { q: 'Which colleges can use this?', a: 'CampusConnect is built to serve multiple colleges from one platform — your college, department and hostel are just part of your profile.' },
]

export default function LandingPage() {
  return (
    <div>
      <Hero />
      <Why />
      <Modules />
      <HowItWorks />
      <Roles />
      <Faq />
      <FinalCta />
    </div>
  )
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute left-1/2 top-[-10%] h-[480px] w-[480px] -translate-x-1/2 rounded-full bg-brand-500/10 blur-3xl" />
      </div>

      <div className="mx-auto max-w-7xl px-4 pb-20 pt-16 sm:px-6 sm:pt-24 lg:px-8">
        <div className="mx-auto max-w-3xl text-center animate-fade-in-up">
          <Badge tone="brand" className="mx-auto">Now live for students, faculty & staff</Badge>
          <h1 className="mt-5 font-display text-4xl font-bold tracking-tight text-primary sm:text-6xl">
            One Campus. <span className="text-brand-600">Everything Connected.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base text-secondary sm:text-lg">
            CampusConnect brings campus services, student support, community resources,
            lost &amp; found, campus issues, queues, hostel information and more into one
            intelligent platform.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button as={Link} to="/register" size="lg" icon={ArrowRight} className="w-full sm:w-auto">
              Get Started
            </Button>
            <Button as="a" href="#modules" variant="secondary" size="lg" className="w-full sm:w-auto">
              Explore CampusConnect
            </Button>
          </div>
        </div>

        <ProductPreview />
      </div>
    </section>
  )
}

function ProductPreview() {
  return (
    <div className="relative mx-auto mt-16 max-w-4xl animate-fade-in-up">
      <div className="surface-card overflow-hidden p-0 shadow-xl">
        <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-muted)] px-4 py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          <span className="ml-3 text-xs text-muted-token">app.campusconnect.io/dashboard</span>
        </div>
        <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-3">
          <div className="surface-card p-4 sm:col-span-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-primary">Good morning, Sneha 👋</p>
              <Bell className="h-4 w-4 text-muted-token" />
            </div>
            <p className="mt-1 text-xs text-muted-token">BBD University · CSE · 3rd Year · Hostel Resident</p>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[ClipboardList, Search, Gift, Ticket].map((Icon, i) => (
                <div key={i} className="flex flex-col items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] p-3">
                  <Icon className="h-4 w-4 text-brand-600" />
                  <span className="h-1.5 w-8 rounded-full bg-[var(--bg-muted)]" />
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-2">
              <div className="h-2 w-3/4 rounded-full bg-[var(--bg-muted)]" />
              <div className="h-2 w-1/2 rounded-full bg-[var(--bg-muted)]" />
            </div>
          </div>
          <div className="surface-card p-4">
            <p className="text-sm font-semibold text-primary">Queue status</p>
            <p className="mt-2 font-display text-2xl font-bold text-brand-600">A27</p>
            <p className="text-xs text-muted-token">Now serving A22 · ~18 min wait</p>
            <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
              <div className="h-full w-4/5 rounded-full bg-brand-500" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function SectionHeading({ eyebrow, title, subtitle }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      {eyebrow && <p className="text-sm font-semibold uppercase tracking-wider text-brand-600">{eyebrow}</p>}
      <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-primary sm:text-4xl">{title}</h2>
      {subtitle && <p className="mt-4 text-base text-secondary">{subtitle}</p>}
    </div>
  )
}

function Why() {
  return (
    <section id="why" className="border-t border-[var(--border-subtle)] py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Why CampusConnect"
          title="Everyday campus problems, unsolved by scattered tools"
          subtitle="WhatsApp groups, notice boards and word-of-mouth aren't built for a whole campus."
        />
        <div className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {PROBLEMS.map((p, i) => (
            <div key={i} className="surface-card p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 dark:bg-brand-900/30">
                <p.icon className="h-5 w-5 text-brand-600 dark:text-brand-300" />
              </div>
              <p className="mt-4 text-sm text-secondary">{p.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function Modules() {
  return (
    <section id="modules" className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Platform Modules"
          title="Everything your campus needs, in one place"
          subtitle="Eleven connected modules, one account, one dashboard."
        />
        <div className="mt-14 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map((m) => (
            <div key={m.name} className="surface-card group p-5 transition-transform duration-200 hover:-translate-y-0.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--bg-muted)] transition-colors group-hover:bg-brand-50 dark:group-hover:bg-brand-900/30">
                <m.icon className="h-5 w-5 text-secondary transition-colors group-hover:text-brand-600 dark:group-hover:text-brand-300" />
              </div>
              <p className="mt-4 text-sm font-semibold text-primary">{m.name}</p>
              <p className="mt-1 text-sm text-muted-token">{m.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function HowItWorks() {
  return (
    <section id="how-it-works" className="border-t border-[var(--border-subtle)] py-20">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <SectionHeading eyebrow="How it works" title="From sign-up to solved, in five steps" />
        <div className="mt-14 space-y-6">
          {STEPS.map((step, i) => (
            <div key={i} className="flex gap-4">
              <div className="flex flex-col items-center">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white">
                  {i + 1}
                </div>
                {i < STEPS.length - 1 && <div className="mt-1 h-full w-px flex-1 bg-[var(--border-subtle)]" />}
              </div>
              <div className="pb-8">
                <p className="text-base font-semibold text-primary">{step.title}</p>
                <p className="mt-1 text-sm text-muted-token">{step.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function Roles() {
  return (
    <section className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Role-based experience"
          title="A different platform for every role — automatically"
          subtitle="Every account gets a dashboard shaped by role, college, department and hostel status."
        />
        <div className="mt-14 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
          {ROLES.map((r) => (
            <div key={r.name} className="rounded-xl border border-[var(--border-subtle)] p-5 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[var(--bg-muted)]">
                <r.icon className="h-5 w-5 text-brand-600" />
              </div>
              <p className="mt-3 text-sm font-semibold text-primary">{r.name}</p>
              <p className="mt-1 text-xs text-muted-token">{r.desc}</p>
            </div>
          ))}
        </div>
        <p className="mx-auto mt-8 max-w-lg text-center text-xs text-muted-token">
          Faculty and staff roles require verification by a Campus Administrator before
          they can access the platform — Admin accounts are never publicly created.
        </p>
      </div>
    </section>
  )
}

function Faq() {
  const [openIndex, setOpenIndex] = useState(0)
  return (
    <section id="faq" className="border-t border-[var(--border-subtle)] py-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <SectionHeading eyebrow="FAQ" title="Good to know" />
        <div className="mt-10 divide-y divide-[var(--border-subtle)]">
          {FAQS.map((item, i) => {
            const open = openIndex === i
            return (
              <div key={item.q} className="py-4">
                <button
                  onClick={() => setOpenIndex(open ? -1 : i)}
                  className="flex w-full items-center justify-between text-left"
                >
                  <span className="text-sm font-semibold text-primary">{item.q}</span>
                  <ChevronDown className={cn('h-4 w-4 shrink-0 text-muted-token transition-transform', open && 'rotate-180')} />
                </button>
                {open && <p className="mt-2 text-sm text-muted-token">{item.a}</p>}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

function FinalCta() {
  return (
    <section className="border-t border-[var(--border-subtle)] py-20">
      <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
        <div className="surface-card px-6 py-14 sm:px-14">
          <LayoutDashboard className="mx-auto h-9 w-9 text-brand-600" />
          <h2 className="mt-5 font-display text-3xl font-bold tracking-tight text-primary sm:text-4xl">
            Your campus, connected.
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm text-secondary">
            Join CampusConnect and get a dashboard built around your role, your college and your campus life.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button as={Link} to="/register" size="lg" icon={ArrowRight}>Get Started</Button>
            <Button as={Link} to="/login" variant="ghost" size="lg">I already have an account</Button>
          </div>
        </div>
      </div>
    </section>
  )
}
