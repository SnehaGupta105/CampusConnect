import {
  LayoutDashboard, Wrench, Search, Gift, UtensilsCrossed, Droplet, Compass,
  Ticket, Building2, Soup, CalendarDays, Megaphone, User, Bell, Settings, ShieldCheck,
} from 'lucide-react'


/**
 * Sidebar structure exactly as specified: Main / Campus / Community /
 * Campus Life / Account. `roles: null` means visible to everyone.
 * `hostelOnly: true` additionally requires profile.is_hostel_resident.
 * These module routes render "Coming in a later phase" placeholders in
 * Phase 2 — only Dashboard/Profile/Settings/Notifications are real.
 */
export const NAV_SECTIONS = [
  {
    title: 'Main',
    items: [
      { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, roles: null },
      { label: 'AccessBridge', to: '/accessbridge', icon: Compass, roles: null },
    ],
  },
  {
    title: 'Campus',
    items: [
      { label: 'Campus Fix', to: '/campus-fix', icon: Wrench, roles: null },
      { label: 'Digital Queue', to: '/queue', icon: Ticket, roles: null },
      { label: 'Announcements', to: '/announcements', icon: Megaphone, roles: null },
      { label: 'Events', to: '/events', icon: CalendarDays, roles: null },
    ],
  },
  {
    title: 'Community',
    items: [
      { label: 'ReConnect', to: '/lost-found', icon: Search, roles: null },
      { label: 'Donation Hub', to: '/donations', icon: Gift, roles: null },
      { label: 'MealShare', to: '/mealshare', icon: UtensilsCrossed, roles: null },
      { label: 'Blood Connect', to: '/blood', icon: Droplet, roles: null },
    ],
  },
  {
    title: 'Campus Life',
    items: [
      { label: 'Hostel', to: '/hostel', icon: Building2, roles: null, hostelOnly: true, alsoFor: ['hostel_staff', 'admin'] },
      { label: 'Mess', to: '/mess', icon: Soup, roles: null, hostelOnly: true, alsoFor: ['mess_staff', 'admin'] },
    ],
  },
  {
    title: 'Account',
    items: [
      { label: 'Profile', to: '/profile', icon: User, roles: null },
      { label: 'Notifications', to: '/notifications', icon: Bell, roles: null },
      { label: 'Settings', to: '/settings', icon: Settings, roles: null },
    ],
  },
  {
    title: 'Administration',
    items: [
      { label: 'Admin dashboard', to: '/admin', icon: ShieldCheck, roles: ['admin'] },
    ],
  },
]

export function isNavItemVisible(item, profile) {
  if (item.roles && !item.roles.includes(profile?.role)) return false
  // Hostel/Mess are for residents — and for the staff who run them (mirrors the backend rule).
  if (item.hostelOnly && !profile?.is_hostel_resident && !item.alsoFor?.includes(profile?.role)) return false
  return true
}
