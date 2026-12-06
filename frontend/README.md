# CampusConnect — Frontend (Phase 2)

React + Vite + Tailwind CSS frontend for CampusConnect, wired to the real
Phase 1 Django backend (no mocked auth — every auth/profile/campus call in
this app hits an actual endpoint in `apps/accounts` and `apps/campuses`).

## Stack
React 19 · Vite · React Router v7 · Tailwind CSS v4 · Zustand · React Hook
Form + Zod · Axios · Lucide icons · Recharts (ready for Phase 3+ analytics)

## Setup

```powershell
cd frontend
npm install
copy .env.example .env
npm run dev
```

Runs at `http://localhost:5173`. Make sure the Phase 1 backend is running
at `http://127.0.0.1:8000` first. If your backend runs elsewhere, edit
`VITE_API_BASE_URL` in `.env`.

## What's real vs. mock in Phase 2

**Real, calling actual backend endpoints:**
- Registration (multi-step wizard -> `POST /api/auth/register/`)
- Login / logout / token refresh (`/api/auth/login/`, `/logout/`, `/refresh/`)
- Email verification, forgot/reset password
- Profile view & edit (`/api/profile/me/`)
- College / Department / Hostel / Room dropdowns (`/api/campuses/...`)
- Admin "Pending Verifications" dashboard widget - approve/reject really
  calls `/api/accounts/pending-verifications/` and `/api/accounts/verify/<id>/`

**Mock (clearly labeled in code, `pages/dashboard/mockData.js`):**
- Dashboard activity feed, campus updates, smart suggestions, and the
  role-specific stat overviews (queue/hostel/mess/etc.) - these modules'
  backends don't exist yet and are built module-by-module from Phase 3 on.
- Notification preferences in Settings (no backend model yet - saved to
  `localStorage` only, clearly labeled as such in the UI).

**Not yet backed by the API (by design, not an oversight):**
- "Change password" while logged in - Phase 1 only has the email-based
  reset flow, so Settings triggers that instead of pretending there's a
  direct change-password endpoint.

## Project structure

```
src/
├── components/   ui/ (Button, Input, Card...), layout/ (Sidebar, Topbar),
│                 dashboard/, forms/, common/ (Logo)
├── pages/        public/ auth/ dashboard/ profile/ settings/
├── layouts/      PublicLayout, AuthLayout, DashboardLayout
├── routes/       ProtectedRoute, PublicRoute, RoleRoute
├── services/     api.js (axios + refresh interceptor), authService.js,
│                 campusService.js
├── store/        authStore.js (Zustand, persisted), uiStore.js (theme/toasts)
├── hooks/        useInitAuth, useToast
└── utils/        roles.js, navigation.js, validation.js (Zod schemas), password.js
```

## Scripts

```powershell
npm run dev       # start dev server
npm run build     # production build to dist/
npm run preview   # preview the production build locally
npm run lint      # oxlint
```

## Notes for Phase 3+

- Sidebar module routes (`/campus-fix`, `/lost-found`, `/donations`, etc.)
  are already wired and render an honest "coming soon" placeholder
  (`pages/ComingSoonPage.jsx`) - swapping in real pages is additive.
- `utils/roles.js` -> `ROLE_DASHBOARD_CONFIG` controls which quick actions
  and sections each role's dashboard shows. Add a new module by adding a
  quick-action/section entry there and a renderer in `DashboardPage.jsx`.
- Dark mode is class-based (`.dark` on `<html>`), controlled from
  Settings -> Appearance, persisted via `uiStore`.

## Module status

| Module | Status |
|---|---|
| Campus Fix, ReConnect (Lost & Found) | Real (Phase 3) |
| Donation Hub, MealShare, Blood Connect | Real (Phase 4) |
| AccessBridge, Digital Queue | Real (Phase 5) |
| Announcements, Events, Hostel, Mess | Real (Phase 6) |
| AI features: complaint suggestions, smart search, match explanations, admin insights | Real (Phase 7) — see `../AI_FEATURES.md` |
| Notifications (bell, centre, preferences), admin dashboard (overview, users, verifications, manage, reports, audit log), real role dashboards | Real (Phase 8) — see `../NOTIFICATIONS_AND_ADMIN.md` |

Module pages are lazy-loaded per route (`React.lazy` in `App.jsx`) to keep the
initial bundle small as modules are added.
