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

// ===================== sidebar visibility by role =====================
const { NAV_SECTIONS, isNavItemVisible } = await load('/src/utils/navigation.js')
const items = NAV_SECTIONS.flatMap((s) => s.items)
const visible = (profile) => ['Hostel', 'Mess'].filter((l) => isNavItemVisible(items.find((i) => i.label === l), profile))
ok(JSON.stringify(visible({ role: 'student', is_hostel_resident: true })) === '["Hostel","Mess"]', 'resident student sees Hostel + Mess')
ok(visible({ role: 'student', is_hostel_resident: false }).length === 0, 'day scholar sees neither')
ok(JSON.stringify(visible({ role: 'hostel_staff', is_hostel_resident: false })) === '["Hostel"]', 'hostel staff see Hostel (not Mess)')
ok(JSON.stringify(visible({ role: 'mess_staff', is_hostel_resident: false })) === '["Mess"]', 'mess staff see Mess (not Hostel)')
ok(JSON.stringify(visible({ role: 'admin', is_hostel_resident: false })) === '["Hostel","Mess"]', 'admin sees both')

// ===================== accessibility: labels are wired to controls =====================
const NewAnnouncementPage = await page('/src/pages/announcements/NewAnnouncementPage.jsx')
await loginAs('adm@x.com')
await mount(NewAnnouncementPage, '/announcements/new')
await waitFor(() => byLabel('Title') && byLabel('Message'), 'announcement form: Title and Message labels are bound to their fields (a11y)')

// ===================== announcements =====================
await waitFor(() => byLabel('Type')?.options.length === 8, 'admin can post all 8 announcement types')
await setSelect(byLabel('Type'), 'emergency')
await typeInto(byLabel('Title'), 'Fire drill at 3pm')
await typeInto(byLabel('Message'), 'Assemble at the main ground. This is a drill.')
await waitFor(() => text().includes('Reaches about'), 'live audience preview is shown')
await click(buttonByText('Post announcement'))
await settle(900)

const AnnouncementBanner = await page('/src/components/layout/AnnouncementBanner.jsx')
const AnnouncementsPage = await page('/src/pages/announcements/AnnouncementsPage.jsx')
await loginAs('day@x.com')
await mount(AnnouncementBanner, '/')
await waitFor(() => container.querySelector('[role="alert"]')?.textContent.includes('Fire drill at 3pm'), 'emergency banner reaches a day scholar')
await click([...container.querySelectorAll('button')].find((b) => b.textContent === 'Dismiss'))
await waitFor(() => !container.querySelector('[role="alert"]'), 'dismissing the banner marks it read')
await mount(AnnouncementsPage, '/announcements')
await waitFor(() => text().includes('Fire drill at 3pm') && text().includes('Emergency'), 'feed lists the notice with its type')
await loginAs('tp@x.com')
await mount(AnnouncementsPage, '/announcements')
await waitFor(() => text().includes('Post announcement'), 'T&P sees the "Post announcement" button; (students would not)')

// ===================== hostel =====================
const HostelPage = await page('/src/pages/hostel/HostelPage.jsx')
await loginAs('day@x.com')
await mount(HostelPage, '/hostel', '/hostel')
await waitFor(() => text().includes('Hostel residents only'), 'day scholar is shown the residents-only message')

await loginAs('res@x.com')
await mount(HostelPage, '/hostel', '/hostel')
await waitFor(() => text().includes('Boys Hostel A') && text().includes('Mr. Verma') && text().includes('Room 101'), 'resident overview shows hostel, warden and room')
await mount(HostelPage, '/hostel?tab=leave', '/hostel')
await waitFor(() => byLabel('Destination'), 'leave form renders')
await typeInto(byLabel('Destination'), 'City mall')
await typeInto(byLabel('Reason'), 'Shopping for the week')
await click(buttonByText('Send request'))
await waitFor(() => text().includes('Pending') && text().includes('City mall — Shopping'), 'resident sees their pending leave request')

await loginAs('hst@x.com')
await mount(HostelPage, '/hostel?tab=leave', '/hostel')
await waitFor(() => text().includes('Riya Resident') && !!buttonByText('Approve'), 'warden sees the request with the student name and Approve/Reject')
await click(buttonByText('Reject'))
await waitFor(() => text().includes('Please add a short reason first.'), 'rejecting without a note is blocked in the UI')
await click(buttonByText('Approve'))
await waitFor(() => text().includes('No requests'), 'approved request leaves the pending list')
await loginAs('res@x.com')
await mount(HostelPage, '/hostel?tab=leave', '/hostel')
await waitFor(() => text().includes('Approved') && text().includes('City mall'), 'resident now sees it as Approved')

await loginAs('hst@x.com')
await mount(HostelPage, '/hostel?tab=info', '/hostel')
await waitFor(() => byLabel('Title'), 'staff see the add-info form')
await typeInto(byLabel('Title'), 'Gate closing time'); await typeInto(byLabel('Details'), '10:00 PM on weekdays')
await click(buttonByText('Add'))
await waitFor(() => text().includes('Gate closing time') && text().includes('10:00 PM'), 'staff-added timing appears')
await loginAs('res@x.com')
await mount(HostelPage, '/hostel?tab=info', '/hostel')
await waitFor(() => text().includes('Gate closing time') && !text().includes('Add a rule'), 'resident reads it but gets no editing form')

// ===================== mess =====================
const MessPage = await page('/src/pages/mess/MessPage.jsx')
await loginAs('day@x.com')
await mount(MessPage, '/mess', '/mess')
await waitFor(() => text().includes('Hostel residents only'), 'day scholar blocked from Mess')

await loginAs('mst@x.com')
await mount(MessPage, '/mess?tab=editor', '/mess')
await waitFor(() => container.querySelector('[aria-label="Monday Lunch"]'), 'menu editor grid renders for mess staff')
for (const d of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']) await typeInto(container.querySelector(`[aria-label="${d} Lunch"]`), 'Dal, Rice')
await click(buttonByText('Save menu'))
await settle(900)
await loginAs('res@x.com')
await mount(MessPage, '/mess', '/mess')
await waitFor(() => text().includes('Dal') && text().includes('Rice'), "resident sees today's lunch menu")
await mount(MessPage, '/mess?tab=week', '/mess')
await waitFor(() => text().includes('Dal, Rice') && text().includes('today'), 'weekly table shows the menu and marks today')

await mount(MessPage, '/mess?tab=feedback', '/mess')
await waitFor(() => container.querySelector('[aria-label="4 stars"]'), 'feedback tab renders')
await click(container.querySelector('[aria-label="4 stars"]'))
await click(buttonByText('Submit rating'))
await waitFor(() => text().includes('My ratings'), 'resident rating saved and listed')
await typeInto(container.querySelector('textarea[placeholder="What went wrong?"]'), 'Found a hair in the dal at lunch.')
await click(buttonByText('Send complaint'))
await waitFor(() => text().includes('Found a hair in the dal'), 'complaint saved and listed')

await loginAs('mst@x.com')
await mount(MessPage, '/mess?tab=feedback', '/mess')
await waitFor(() => text().includes('Found a hair') && !!buttonByText('Mark resolved'), 'mess staff see the complaint with action buttons')
await click(buttonByText('Mark resolved'))
await waitFor(() => text().includes('Please add a short reason first.'), 'a response is required to resolve')
await typeInto(container.querySelector('input[aria-label="Note"]'), 'Hairnets are now mandatory.')
await click(buttonByText('Mark resolved'))
await waitFor(() => text().includes('Mess response: Hairnets are now mandatory.'), 'resolution with response shown')

await mount(MessPage, '/mess?tab=waste', '/mess')
await waitFor(() => byLabel('Prepared'), 'staff see the wastage log form')
await typeInto(byLabel('Prepared'), '100'); await typeInto(byLabel('Left over'), '30')
await click([...container.querySelectorAll('label')].find((l) => l.textContent.includes('Share leftovers')).querySelector('input'))
await waitFor(() => byLabel('Servings to share'), 'sharing fields appear when ticked')
await typeInto(byLabel('Servings to share'), '10'); await typeInto(byLabel('Pickup location'), 'Mess back door')
await click(buttonByText('Save log'))
await waitFor(() => text().includes('20%') && text().includes('Rescued via MealShare'), 'wastage summary: 20% waste rate after logging + sharing')
await loginAs('day@x.com')
const MealSharePage = await page('/src/pages/mealshare/MealSharePage.jsx')
await mount(MealSharePage, '/mealshare')
await waitFor(() => text().includes('Extra lunch'), 'the shared leftovers appear in MealShare for a day scholar')

// ===================== events =====================
const NewEventPage = await page('/src/pages/events/NewEventPage.jsx')
const EventDetailPage = await page('/src/pages/events/EventDetailPage.jsx')
const EventsPage = await page('/src/pages/events/EventsPage.jsx')
const { eventService } = await load('/src/services/eventService.js')
await loginAs('tp@x.com')
await mount(NewEventPage, '/events/new')
await waitFor(() => byLabel('Title') && byLabel('Type')?.options.length > 0, 'event form renders with organiser types')
const start = new Date(Date.now() + 2 * 86400e3)
await typeInto(byLabel('Title'), 'UI Hackathon'); await typeInto(byLabel('Venue'), 'Innovation Lab')
await typeInto(byLabel('Starts'), localInput(start)); await typeInto(byLabel('Ends'), localInput(new Date(start.getTime() + 3 * 3600e3)))
await typeInto(byLabel('Seats'), '1')
await click(buttonByText('Create event'))
await settle(1000)

await loginAs('res@x.com')
await mount(EventsPage, '/events')
await waitFor(() => text().includes('UI Hackathon') && text().includes('Innovation Lab'), 'event appears in the list')
const evId = (await eventService.list({})).data.results.find((e) => e.title === 'UI Hackathon').id
await mount(EventDetailPage, `/events/${evId}`, '/events/:id')
await waitFor(() => !!buttonByText('Register'), 'detail page offers Register')
await click(buttonByText('Register'))
await waitFor(() => text().includes("You're registered") && text().includes('0 of 1 seats left'), 'resident registers and takes the only seat')
await loginAs('day@x.com')
await mount(EventDetailPage, `/events/${evId}`, '/events/:id')
await waitFor(() => !!buttonByText('Join waitlist'), 'full event offers "Join waitlist"')
await click(buttonByText('Join waitlist'))
await waitFor(() => text().includes("on the waitlist"), 'day scholar is waitlisted')
await loginAs('tp@x.com')
await mount(EventDetailPage, `/events/${evId}`, '/events/:id')
await waitFor(() => text().includes('Registrations (2)') && text().includes('Dev Dayscholar') && text().includes('waitlisted'), 'organiser sees registrants incl. the waitlist')

await loginAs('res@x.com')
await mount(EventsPage, '/events')
await waitFor(() => text().includes('UI Hackathon'), 'events list ready')
await click([...container.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Calendar'))
const nowD = new Date()
if (start.getMonth() !== nowD.getMonth()) await click(container.querySelector('[aria-label="Next month"]'))
await waitFor(() => [...container.querySelectorAll('button[aria-label]')].some((b) => /, 1 event$/.test(b.getAttribute('aria-label'))), 'calendar marks the day that has the event')

console.log(failures ? `\n${failures} UI CHECK(S) FAILED` : '\nALL CAMPUS-LIFE UI CHECKS PASSED')
await vite.close(); process.exit(failures ? 1 : 0)
