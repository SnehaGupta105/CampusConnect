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


const NewComplaintPage = await page('/src/pages/campus-fix/NewComplaintPage.jsx')
const SearchPage = await page('/src/pages/search/SearchPage.jsx')
const InsightsPage = await page('/src/pages/admin/InsightsPage.jsx')
const LostItemDetailPage = await page('/src/pages/lost-found/LostItemDetailPage.jsx')
const Topbar = await page('/src/components/layout/Topbar.jsx')
const RoleRoute = (await load('/src/routes/RoleRoute.jsx')).default
const { complaintService } = await load('/src/services/complaintService.js')
const { lostFoundService } = await load('/src/services/lostFoundService.js')
const R = React.createElement

// ===================== smart complaint suggestion =====================
await loginAs('stu@x.com')
await mount(NewComplaintPage, '/campus-fix/new')
await waitFor(() => byLabel('Title') && byLabel('Description'), 'complaint form renders (labels bound to fields)')
await typeInto(byLabel('Title'), 'Water')
await settle(1000)
ok(!container.querySelector('[data-testid="ai-suggestion"]'), 'no suggestion before enough text is written')
await typeInto(byLabel('Title'), 'No water in hostel bathroom')
await typeInto(byLabel('Description'), 'There has been no water since morning')
await waitFor(() => container.querySelector('[data-testid="ai-suggestion"]')?.textContent.includes('Category: Water'), 'suggestion appears and names the category')
const panel = () => container.querySelector('[data-testid="ai-suggestion"]').textContent
ok(panel().includes('Priority: high') && panel().includes('Where: Hostel'), 'suggestion shows priority and location')
ok(panel().includes('Why:'), 'suggestion explains its priority reasoning')
ok(byLabel('Category').value !== 'water', 'nothing is applied until the user chooses to')
await click(buttonByText('Apply suggestions'))
ok(byLabel('Category').value === 'water' && byLabel('Priority').value === 'high' && byLabel('Location').value === 'Hostel', 'Apply fills category, priority and location')
await typeInto(byLabel('Location'), 'Hostel Block A, 2nd floor')
await click(buttonByText('Submit complaint'))
await settle(1200)
const mine = (await complaintService.list({})).data.results
ok(mine.some((c) => c.title === 'No water in hostel bathroom' && c.category === 'water'), 'complaint was filed with the applied category')

await mount(NewComplaintPage, '/campus-fix/new')
await typeInto(byLabel('Title'), 'zzqx wvvk plmn'); await typeInto(byLabel('Description'), 'qqqq xxxx yyyy zzzz')
await waitFor(() => container.querySelector('[data-testid="ai-suggestion"]')?.textContent.includes('Category: not sure'), 'gibberish -> honest "not sure", no guess')
await click(buttonByText('Apply suggestions'))
ok(byLabel('Category').value === 'other', 'low-confidence suggestion never overwrites the category')
await click(container.querySelector('[aria-label="Dismiss suggestion"]'))
ok(!container.querySelector('[data-testid="ai-suggestion"]'), 'suggestion can be dismissed')

// ===================== smart search =====================
await mount(SearchPage, '/search?q=I%20need%20to%20talk%20to%20someone%20about%20fees')
await waitFor(() => text().includes('Fee or payment help') && text().includes('Take me there'), '"talk to someone about fees" routes to fee help')
await waitFor(() => text().includes('Offices & contacts') && text().includes('Account Office'), 'also lists the relevant office from the directory')
await mount(SearchPage, '/search?q=black%20wallet')
await waitFor(() => text().includes('Lost items') && text().includes('Black wallet') && text().includes('Found items'), 'search finds both the lost and the found report')
await mount(SearchPage, '/search?q=xqzv%20wplk')
await waitFor(() => text().includes('Nothing found'), 'nonsense query -> honest "Nothing found"')

await act(async () => { if (root) root.unmount() })
root = createRoot(container)
await act(async () => { root.render(R(MemoryRouter, { initialEntries: ['/'] }, R(Routes, null, R(Route, { path: '/', element: R(Topbar) }), R(Route, { path: '/search', element: R('div', null, 'SEARCH PAGE REACHED') })))) })
await typeInto(container.querySelector('input[aria-label="Search CampusConnect"]'), 'lost my wallet')
await act(async () => { container.querySelector('form[role="search"]').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })) })
await waitFor(() => text().includes('SEARCH PAGE REACHED'), 'top-bar search box submits to the search page')

// ===================== match explanations =====================
const lostId = (await lostFoundService.listLost({})).data.results.find((i) => i.item_name === 'Black wallet').id
await mount(LostItemDetailPage, `/lost-found/lost/${lostId}`, '/lost-found/lost/:id')
await waitFor(() => text().includes('Black leather walet') && text().includes('Strong match'), 'detail page shows the found report as a strong match')
ok(text().includes('Same category') && text().includes('Same colour') && text().includes('Same place'), 'and explains WHY (same category / colour / place)')

// ===================== admin insights + access control =====================
await loginAs('adm@x.com')
await mount(InsightsPage, '/admin/analytics')
await waitFor(() => text().includes('Campus insights') && text().includes('Water is the most common problem: 7 of 8 complaints'), 'admin sees generated insights with real counts')
ok(text().includes('Complaints by category') && text().includes('Where complaints come from'), 'and the supporting breakdowns')
await loginAs('stu@x.com')
await mount(InsightsPage, '/admin/analytics')
await waitFor(() => text().includes('Administrator'), 'a student calling the insights API gets a clear refusal')
const guarded = async (email) => {
  await loginAs(email)
  await act(async () => { root.unmount() }); root = createRoot(container)
  await act(async () => { root.render(R(MemoryRouter, { initialEntries: ['/admin/analytics'] }, R(Routes, null,
    R(Route, { element: R(RoleRoute, { allow: ['admin'] }) }, R(Route, { path: '/admin/analytics', element: R('div', null, 'ADMIN PAGE') })),
    R(Route, { path: '/dashboard', element: R('div', null, 'BACK TO DASHBOARD') })))) })
  await settle(300)
}
await guarded('stu@x.com'); ok(text().includes('BACK TO DASHBOARD') && !text().includes('ADMIN PAGE'), 'RoleRoute sends a student away from /admin/analytics')
await guarded('adm@x.com'); ok(text().includes('ADMIN PAGE'), 'RoleRoute lets the administrator in')

console.log(failures ? `\n${failures} UI CHECK(S) FAILED` : '\nALL AI UI CHECKS PASSED')
await vite.close(); process.exit(failures ? 1 : 0)
