import { JSDOM } from 'jsdom'
import { createServer } from 'vite'

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: 'http://localhost:5173/', pretendToBeVisual: true })
const w = dom.window
for (const k of ['window', 'document', 'localStorage', 'sessionStorage', 'XMLHttpRequest', 'Event', 'HTMLElement', 'HTMLInputElement', 'HTMLTextAreaElement', 'HTMLSelectElement', 'MutationObserver', 'getComputedStyle', 'FormData', 'File', 'Blob', 'URL']) {
  try { Object.defineProperty(globalThis, k, { value: w[k] ?? globalThis[k], configurable: true, writable: true }) } catch {}
}
Object.defineProperty(globalThis, 'navigator', { value: w.navigator, configurable: true })
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0); globalThis.cancelAnimationFrame = clearTimeout
w.matchMedia = w.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })); globalThis.matchMedia = w.matchMedia
globalThis.IS_REACT_ACT_ENVIRONMENT = true

// react-dom reads `window` at import time to decide which events it supports,
// so it must be imported only AFTER the jsdom globals above exist.
const React = (await import('react')).default
const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { MemoryRouter, Routes, Route } = await import('react-router-dom')

globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
w.ResizeObserver = globalThis.ResizeObserver
const downloads = []
globalThis.URL.createObjectURL = () => 'blob:test'; globalThis.URL.revokeObjectURL = () => {}
w.HTMLAnchorElement.prototype.click = function () { downloads.push(this.download) }

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const load = (p) => vite.ssrLoadModule(p)
const { useAuthStore } = await load('/src/store/authStore.js')
const { authService } = await load('/src/services/authService.js')

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let failures = 0
const ok = (c, m) => { console.log(c ? 'ok  -' : 'FAIL -', m); if (!c) failures++ }
const container = document.getElementById('root')
let root

async function loginAs(email) {
  const { data } = await authService.login(email, 'Str0ng!Pass')
  useAuthStore.getState().setSession({ access: data.access, refresh: data.refresh, user: data.user })
}
async function mount(Page, path, route = '*') {
  if (root) await act(async () => root.unmount())
  root = createRoot(container)
  await act(async () => { root.render(React.createElement(MemoryRouter, { initialEntries: [path] }, React.createElement(Routes, null, React.createElement(Route, { path: route, element: React.createElement(Page) })))) })
}
async function settle(ms = 700) { await act(async () => { await sleep(ms) }) }
const text = () => container.textContent
async function waitFor(pred, msg, tries = 20) {
  for (let i = 0; i < tries; i++) { if (pred()) { ok(true, msg); return true } await settle(250) }
  ok(false, msg + '  <-- page text: ' + text().slice(0, 300)); return false
}
const buttonByText = (t) => [...container.querySelectorAll('button')].find((b) => b.textContent.includes(t))
async function click(el) { await act(async () => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) }) }
async function typeInto(el, value) {
  const proto = el.tagName === 'TEXTAREA' ? w.HTMLTextAreaElement.prototype : w.HTMLInputElement.prototype
  await act(async () => { Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value); el.dispatchEvent(new w.Event('input', { bubbles: true })) })
}


const byLabel = (text) => {
  const l = [...container.querySelectorAll('label')].find((x) => x.textContent.trim().startsWith(text))
  return l ? document.getElementById(l.htmlFor) : null
}
async function setSelect(el, value) {
  await act(async () => { Object.getOwnPropertyDescriptor(w.HTMLSelectElement.prototype, 'value').set.call(el, value); el.dispatchEvent(new w.Event('change', { bubbles: true })) })
}
async function check(el) { await click(el) }
const localInput = (d) => { const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}` }
const page = async (path) => (await load(path)).default


const R = React.createElement
const NotificationBell = await page('/src/components/layout/NotificationBell.jsx')
const NotificationWatcher = await page('/src/components/layout/NotificationWatcher.jsx')
const Toaster = await page('/src/components/ui/Toaster.jsx')
const NotificationsPage = await page('/src/pages/notifications/NotificationsPage.jsx')
const DashboardPage = await page('/src/pages/dashboard/DashboardPage.jsx')
const AdminLayout = await page('/src/pages/admin/AdminLayout.jsx')
const OverviewPage = await page('/src/pages/admin/OverviewPage.jsx')
const UsersPage = await page('/src/pages/admin/UsersPage.jsx')
const VerificationsPage = await page('/src/pages/admin/VerificationsPage.jsx')
const ManagePage = await page('/src/pages/admin/ManagePage.jsx')
const ReportsPage = await page('/src/pages/admin/ReportsPage.jsx')
const AuditPage = await page('/src/pages/admin/AuditPage.jsx')
const RoleRoute = (await load('/src/routes/RoleRoute.jsx')).default
const { NAV_SECTIONS, isNavItemVisible } = await load('/src/utils/navigation.js')
const { useNotificationStore } = await load('/src/store/notificationStore.js')
const { default: axios } = await import('axios')
const API = 'http://127.0.0.1:8000/api'
const tokenFor = async (email) => (await authService.login(email, 'Str0ng!Pass')).data.access
const asApi = async (email, method, path, data) => axios({ method, url: API + path, data, headers: { Authorization: `Bearer ${await tokenFor(email)}` } })
const rows = () => [...container.querySelectorAll('tbody tr')]

// ===================== navigation =====================
const adminItem = NAV_SECTIONS.flatMap((s) => s.items).find((i) => i.label === 'Admin dashboard')
ok(isNavItemVisible(adminItem, { role: 'admin' }) && !isNavItemVisible(adminItem, { role: 'student' }) && !isNavItemVisible(adminItem, { role: 'tp_cell' }), 'the "Admin dashboard" sidebar item is for administrators only')

// ===================== notifications: bell, watcher, page =====================
await asApi('adm@x.com', 'post', '/announcements/', { title: 'Library hours changed', body: 'Open until 10pm this week.', type: 'general' })
await asApi('adm@x.com', 'post', '/announcements/', { title: 'Fire drill at 3pm', body: 'Assemble at the main ground.', type: 'emergency' })
await loginAs('stu@x.com')
useNotificationStore.getState().clear()
await act(async () => { if (root) root.unmount() }); root = createRoot(container)
await act(async () => { root.render(R(MemoryRouter, { initialEntries: ['/'] }, R(Routes, null, R(Route, { path: '*', element: R(React.Fragment, null, R(NotificationBell), R(NotificationWatcher), R(Toaster)) })))) })
await waitFor(() => container.querySelector('[data-testid="bell-badge"]')?.textContent === '2', 'the bell shows 2 unread (polled from the server)')
ok(container.querySelector('[data-testid="bell-badge"]').className.includes('bg-red-500'), '…in red because one is an emergency')
await click(container.querySelector('button[aria-label^="Notifications"]'))
await waitFor(() => text().includes('Fire drill at 3pm') && text().includes('Library hours changed'), 'the dropdown lists both notifications')
await click([...container.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent.includes('Fire drill')))
await waitFor(() => container.querySelector('[data-testid="bell-badge"]')?.textContent === '1', 'opening one marks it read and lowers the badge')
await click(container.querySelector('button[aria-label^="Notifications"]'))
await click([...container.querySelectorAll('button')].find((b) => b.textContent.includes('Mark all read')))
await waitFor(() => !container.querySelector('[data-testid="bell-badge"]'), '"Mark all read" clears the badge')

// a NEW high-priority notification arrives while the app is open -> toast (the watcher polls every 20s)
await asApi('adm@x.com', 'post', '/announcements/', { title: 'Pinned: exam schedule out', body: 'Check the portal.', type: 'general', is_pinned: true })
await waitFor(() => text().includes('Pinned: exam schedule out') && !!container.querySelector('[data-testid="bell-badge"]'), 'a new high-priority notification pops a toast and lights the badge (no refresh)', 120)

await mount(NotificationsPage, '/notifications')
await waitFor(() => text().includes('Fire drill at 3pm') && text().includes('Library hours changed') && text().includes('Preferences'), 'notification centre lists everything with the preferences panel')
await setSelect(container.querySelector('select[aria-label="Category"]'), 'safety')
await waitFor(() => text().includes('Fire drill') && !text().includes('Library hours changed'), 'category filter: Emergencies only')
await setSelect(container.querySelector('select[aria-label="Category"]'), '')
await waitFor(() => container.querySelector('[aria-label*="Library hours"]'), 'the unfiltered list is back')
await click(container.querySelector('[aria-label*="Library hours"]'))
await waitFor(() => !text().includes('Library hours changed'), 'dismissing removes a notification')
await click(container.querySelector('#in_app_campus'))
await settle(500)
const prefs = (await asApi('stu@x.com', 'get', '/notifications/preferences/')).data
ok(prefs.in_app_campus === false && prefs.in_app_service === true, 'toggling a preference is saved on the server')
ok(text().includes("can't be switched off"), 'the page is honest that emergencies cannot be muted')

// ===================== real dashboards =====================
await loginAs('stu@x.com')
await mount(DashboardPage, '/dashboard')
await waitFor(() => text().includes('Complaint 4') && text().includes('Token A1'), 'student dashboard shows REAL activity (open complaints + live queue token)')
await waitFor(() => text().includes('Account Office currently has an estimated') && text().includes('books are available in the Donation Hub'), 'and suggestions computed from live data')
ok(!text().includes('3 students are looking for CSE textbooks') && !text().includes('Water supply maintenance scheduled'), 'none of the old placeholder text remains')
await loginAs('acct@x.com'); await mount(DashboardPage, '/dashboard')
await waitFor(() => text().includes('Queue Overview') && text().includes('Waiting now'), 'Account Office staff see queue stats for the queue they run')
await loginAs('adm@x.com'); await mount(DashboardPage, '/dashboard')
await waitFor(() => text().includes('Platform Overview') && text().includes('Pending verifications'), 'admin dashboard shows the platform overview')

// ===================== admin: overview =====================
await mount(OverviewPage, '/admin')
await waitFor(() => container.querySelector('[data-testid="kpis"]')?.children.length === 10, 'admin overview shows all 10 KPI tiles')
const tile = (label) => [...container.querySelectorAll('[data-testid="kpis"] > *')].find((t) => t.textContent.includes(label))
ok(tile('Open complaints').querySelector('p').textContent === '3' && tile('Resolved complaints').querySelector('p').textContent === '2', 'KPI values are real (3 open, 2 resolved)')
ok(tile('Active queues').querySelector('p').textContent === '1' && tile('Pending verifications').querySelector('p').textContent === '1', '…and active queues / pending verifications')
ok(text().includes('Complaint trend') && text().includes('5 reported · 2 resolved') && text().includes('Donation activity') && text().includes('3 listed') && text().includes('Queue usage by hour') && text().includes('Food sharing activity'), 'every chart is present with a plain-text summary (accessible without the graphic)')

// ===================== admin: verifications =====================
await mount(VerificationsPage, '/admin/verifications')
await waitFor(() => text().includes('Pending Faculty') && !!buttonByText('Approve'), 'pending staff account is listed')
await click(buttonByText('Reject')); await waitFor(() => text().includes('Please add a short reason first.'), 'rejecting needs a reason')
await click(buttonByText('Approve')); await waitFor(() => text().includes('All caught up'), 'approving removes it from the queue')
const fac = await authService.login('pendfac@x.com', 'Str0ng!Pass'); ok(fac.status === 200, '…and the applicant can now sign in')

// ===================== admin: users =====================
await mount(UsersPage, '/admin/users')
await waitFor(() => rows().length >= 5 && text().includes('Sam Student'), 'users table lists the college')
await typeInto(container.querySelector('input[aria-label="Search users"]'), 'sia second')
await waitFor(() => rows().length === 1 && text().includes('Sia Second'), 'search narrows the list')
await click(buttonByText('Deactivate'))
await waitFor(() => !!buttonByText('Confirm deactivate'), 'deactivating asks for confirmation (with an optional reason)')
await typeInto(container.querySelector('input[aria-label="Reason"]'), 'left the college')
await click(buttonByText('Confirm deactivate'))
await waitFor(() => text().includes('Deactivated') && !!buttonByText('Reactivate'), 'the account is deactivated')
let blocked = false; try { await authService.login('stu2@x.com', 'Str0ng!Pass') } catch { blocked = true }; ok(blocked, '…and can no longer sign in')
await click(buttonByText('Reactivate')); await waitFor(() => !buttonByText('Reactivate') && !!buttonByText('Deactivate'), 'reactivation restores it')
await typeInto(container.querySelector('input[aria-label="Search users"]'), 'asha'); await waitFor(() => rows().length === 1 && text().includes('You'), 'your own row has no deactivate button')

// ===================== admin: manage =====================
await mount(ManagePage, '/admin/manage')
await waitFor(() => byLabel('Department name'), 'manage page opens on departments')
await typeInto(byLabel('Department name'), 'Biotechnology'); await typeInto(byLabel('Code'), 'bt'); await click(buttonByText('Add department'))
await waitFor(() => text().includes('Biotechnology') && text().includes('(BT)'), 'department added (code upper-cased)')
await click([...container.querySelectorAll('[role="tab"]')].find((b) => b.textContent.includes('Hostels')))
await waitFor(() => byLabel('Hostel name'), 'hostels tab')
await typeInto(byLabel('Hostel name'), 'Girls Hostel B'); await typeInto(byLabel('Warden'), 'Ms Rao'); await click(buttonByText('Add hostel'))
await waitFor(() => text().includes('Girls Hostel B') && text().includes('Warden: Ms Rao'), 'hostel added with warden')
const addRooms = [...container.querySelectorAll('button')].filter((b) => b.textContent.trim() === 'Add rooms').pop(); await click(addRooms)
await waitFor(() => container.querySelector('textarea'), 'room entry box opens')
await typeInto(container.querySelector('textarea'), '101, 102\n103'); await click([...container.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Add'))
await waitFor(() => text().includes('3 rooms'), 'rooms added in bulk')
await click([...container.querySelectorAll('[role="tab"]')].find((b) => b.textContent.includes('Queues')))
await waitFor(() => byLabel('Office name'), 'queues tab'); await typeInto(byLabel('Office name'), 'Exam Cell'); await typeInto(byLabel('Token letter'), 'e'); await click(buttonByText('Add queue'))
await waitFor(() => text().includes('Exam Cell') && text().includes('token E'), 'queue added (letter upper-cased)')
await click([...container.querySelectorAll('[role="tab"]')].find((b) => b.textContent.includes('College')))
await waitFor(() => byLabel('College name'), 'college tab'); ok(byLabel('Code').disabled, 'the college code is read-only')
await typeInto(byLabel('City'), 'Lucknow'); await click(buttonByText('Save details')); await settle(600)
ok((await asApi('adm@x.com', 'get', '/analytics/manage/college/')).data.city === 'Lucknow', 'college details are saved')

// ===================== admin: reports + audit log =====================
await mount(ReportsPage, '/admin/reports')
await waitFor(() => text().includes('Complaints') && text().includes('Mess food waste'), 'reports page lists the downloads')
await click([...container.querySelectorAll('button')].find((b) => b.textContent.trim() === 'CSV'))
await waitFor(() => downloads.length === 1, 'a CSV download is triggered')
ok(/^campusconnect-complaints-\d{4}-\d{2}-\d{2}\.csv$/.test(downloads[0]), `…with the dated filename sent by the server (${downloads[0]})`)
await mount(AuditPage, '/admin/audit')
await waitFor(() => rows().length >= 5 && text().includes('user deactivated') && text().includes('report exported') && text().includes('department created'), 'audit log shows deactivation, export and management actions')
ok(text().includes('left the college'), 'including the reason that was typed')
await typeInto(byLabel('Action'), 'deactivated'); await waitFor(() => rows().length === 1 && text().includes('user deactivated'), 'audit filter by action')

// ===================== access control =====================
const guarded = async (email) => {
  await loginAs(email)
  await act(async () => { root.unmount() }); root = createRoot(container)
  await act(async () => { root.render(R(MemoryRouter, { initialEntries: ['/admin/users'] }, R(Routes, null,
    R(Route, { element: R(RoleRoute, { allow: ['admin'] }) }, R(Route, { path: '/admin', element: R(AdminLayout) }, R(Route, { path: 'users', element: R('div', null, 'USERS PAGE') }))),
    R(Route, { path: '/dashboard', element: R('div', null, 'BACK TO DASHBOARD') })))) })
  await settle(300)
}
await guarded('stu@x.com'); ok(text().includes('BACK TO DASHBOARD') && !text().includes('USERS PAGE'), 'a student is turned away from /admin/*')
await guarded('adm@x.com'); ok(text().includes('USERS PAGE') && text().includes('Audit log') && text().includes('Verifications'), 'the administrator gets the admin area with its tab navigation')

console.log(failures ? `\n${failures} UI CHECK(S) FAILED` : '\nALL ADMIN UI CHECKS PASSED')
await vite.close(); process.exit(failures ? 1 : 0)
