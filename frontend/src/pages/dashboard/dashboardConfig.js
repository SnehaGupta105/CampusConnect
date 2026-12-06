import { Wrench, Search, Gift, UtensilsCrossed, Droplet, Ticket, Compass, Megaphone, CalendarDays, BarChart3, ShieldCheck, Users } from 'lucide-react'

/** Where each dashboard quick action goes. (Dashboard *data* is real — see /api/analytics/dashboard/.) */
export const QUICK_ACTION_CONFIG = {
  report_issue: { label: 'Report Campus Issue', icon: Wrench, to: '/campus-fix' },
  lost_item: { label: 'Report Lost Item', icon: Search, to: '/lost-found' },
  found_item: { label: 'Found Something', icon: Search, to: '/lost-found' },
  donate_item: { label: 'Donate an Item', icon: Gift, to: '/donations' },
  share_food: { label: 'Share Food', icon: UtensilsCrossed, to: '/mealshare' },
  request_blood: { label: 'Request Blood', icon: Droplet, to: '/blood' },
  join_queue: { label: 'Join Queue', icon: Ticket, to: '/queue' },
  ask_accessbridge: { label: 'Ask CampusConnect', icon: Compass, to: '/accessbridge' },
  post_announcement: { label: 'Post Announcement', icon: Megaphone, to: '/announcements' },
  create_event: { label: 'Create Event', icon: CalendarDays, to: '/events' },
  manage_queue: { label: 'Manage Queue', icon: Ticket, to: '/queue' },
  manage_hostel_requests: { label: 'Manage Hostel Requests', icon: Wrench, to: '/hostel' },
  update_menu: { label: 'Update Mess Menu', icon: UtensilsCrossed, to: '/mess' },
  view_assigned_issues: { label: 'View Assigned Issues', icon: Wrench, to: '/campus-fix' },
  verify_accounts: { label: 'Verify Accounts', icon: ShieldCheck, to: '/admin/verifications' },
  manage_users: { label: 'Manage Users', icon: Users, to: '/admin/users' },
  manage_announcements: { label: 'Manage Announcements', icon: Megaphone, to: '/announcements' },
  view_analytics: { label: 'View Analytics', icon: BarChart3, to: '/admin' },
}
