/**
 * Mirrors apps/accounts/models.py Role choices exactly. Keeping this as
 * data (not scattered if/else across components) is what lets every
 * dashboard/sidebar/route be "role-specific" without a separate page
 * per role.
 */
export const ROLES = {
  STUDENT: 'student',
  FACULTY: 'faculty',
  TP_CELL: 'tp_cell',
  ACCOUNT_OFFICE: 'account_office',
  HOSTEL_STAFF: 'hostel_staff',
  MESS_STAFF: 'mess_staff',
  MAINTENANCE_STAFF: 'maintenance_staff',
  ADMIN: 'admin',
}

export const SELF_REGISTERABLE_ROLES = [
  { value: ROLES.STUDENT, label: 'Student', privileged: false },
  { value: ROLES.FACULTY, label: 'Faculty', privileged: true },
  { value: ROLES.TP_CELL, label: 'T&P Cell', privileged: true },
  { value: ROLES.ACCOUNT_OFFICE, label: 'Account Office', privileged: true },
  { value: ROLES.HOSTEL_STAFF, label: 'Hostel Staff', privileged: true },
  { value: ROLES.MESS_STAFF, label: 'Mess Staff', privileged: true },
  { value: ROLES.MAINTENANCE_STAFF, label: 'Maintenance Staff', privileged: true },
]

export const ROLE_LABELS = {
  [ROLES.STUDENT]: 'Student',
  [ROLES.FACULTY]: 'Faculty',
  [ROLES.TP_CELL]: 'T&P Cell',
  [ROLES.ACCOUNT_OFFICE]: 'Account Office',
  [ROLES.HOSTEL_STAFF]: 'Hostel Staff',
  [ROLES.MESS_STAFF]: 'Mess Staff',
  [ROLES.MAINTENANCE_STAFF]: 'Maintenance Staff',
  [ROLES.ADMIN]: 'Administrator',
}

/**
 * Per-role dashboard content config. Phase 2 fills these with clearly
 * "mock" data (see pages/dashboard/mockData.js) — Phase 7+ swaps the
 * data source without touching this shape.
 */
export const ROLE_DASHBOARD_CONFIG = {
  [ROLES.STUDENT]: {
    greetingSuffix: '',
    quickActions: ['report_issue', 'lost_item', 'found_item', 'donate_item', 'share_food', 'request_blood', 'join_queue', 'ask_accessbridge'],
    sections: ['my_activity', 'campus_updates', 'smart_suggestions'],
  },
  [ROLES.FACULTY]: {
    greetingSuffix: '',
    quickActions: ['report_issue', 'lost_item', 'found_item', 'ask_accessbridge', 'post_announcement'],
    sections: ['campus_updates', 'my_activity'],
  },
  [ROLES.TP_CELL]: {
    greetingSuffix: '',
    quickActions: ['post_announcement', 'create_event', 'ask_accessbridge'],
    sections: ['campus_updates', 'placement_pipeline', 'queue_overview'],
  },
  [ROLES.ACCOUNT_OFFICE]: {
    greetingSuffix: '',
    quickActions: ['manage_queue', 'post_announcement'],
    sections: ['queue_overview', 'campus_updates'],
  },
  [ROLES.HOSTEL_STAFF]: {
    greetingSuffix: '',
    quickActions: ['manage_hostel_requests', 'post_announcement'],
    sections: ['hostel_overview', 'campus_updates'],
  },
  [ROLES.MESS_STAFF]: {
    greetingSuffix: '',
    quickActions: ['update_menu', 'post_announcement'],
    sections: ['mess_overview', 'campus_updates'],
  },
  [ROLES.MAINTENANCE_STAFF]: {
    greetingSuffix: '',
    quickActions: ['view_assigned_issues'],
    sections: ['assigned_issues', 'campus_updates'],
  },
  [ROLES.ADMIN]: {
    greetingSuffix: '',
    quickActions: ['verify_accounts', 'manage_announcements', 'view_analytics'],
    sections: ['platform_overview', 'pending_verifications', 'campus_updates'],
  },
}

/** Roles that can triage Campus Fix complaints (mirrors
 * apps/complaints/permissions.py STAFF_ROLES on the backend). */
export const STAFF_ROLES = [ROLES.MAINTENANCE_STAFF, ROLES.HOSTEL_STAFF, ROLES.ADMIN]

export function roleLabel(role) {
  return ROLE_LABELS[role] || role
}
