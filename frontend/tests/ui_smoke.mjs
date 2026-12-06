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

// ===================== Digital Queue =====================
const QueuePage = (await load('/src/pages/queue/QueuePage.jsx')).default
const QueueManagePage = (await load('/src/pages/queue/QueueManagePage.jsx')).default

await loginAs('sneha@x.com')
await mount(QueuePage, '/queue')
await waitFor(() => text().includes('Account Office') && text().includes('Library'), 'student sees the campus offices')
ok(!text().includes('Manage'), 'student sees no "Manage" buttons')
const accCard = [...container.querySelectorAll('p')].find((p) => p.textContent === 'Account Office').closest('div.flex-col, div[class*="flex-col"]')
await click([...accCard.querySelectorAll('button')].find((b) => b.textContent.includes('Take token')))
await waitFor(() => text().includes('A1') && text().includes('People ahead'), 'taking a token shows token A1 with position info')
ok(text().includes('Cancel token'), 'active token offers Cancel')

await loginAs('acct@x.com')
await mount(QueuePage, '/queue')
await waitFor(() => text().includes('Manage'), 'Account Office staff sees a Manage button')
const manageLink = [...container.querySelectorAll('a')].find((a) => a.textContent.includes('Manage')); ok(!!manageLink, 'manage link present')
const sid = manageLink.getAttribute('href').split('/').pop()
await mount(QueueManagePage, `/queue/manage/${sid}`, '/queue/manage/:id')
await waitFor(() => text().includes('Waiting (1)') && text().includes('Sneha Sharma'), 'operator board lists Sneha waiting')
await click(buttonByText('Call next'))
await waitFor(() => text().includes('Complete') && text().includes('Skip') && text().includes('Waiting (0)'), 'Call next puts A1 on the counter')
ok(text().includes('Statistics'), 'statistics panel renders')

await loginAs('sneha@x.com')
await mount(QueuePage, '/queue')
await waitFor(() => text().includes("It's your turn"), "student is told \"It's your turn\" once called")

await loginAs('acct@x.com')
await mount(QueueManagePage, `/queue/manage/${sid}`, '/queue/manage/:id')
await waitFor(() => !!buttonByText('Complete'), 'operator sees Complete')
await click(buttonByText('Complete'))
await waitFor(() => text().includes('Nobody is waiting'), 'completing frees the counter')

await loginAs('sneha@x.com')
await mount(QueuePage, '/queue')
await waitFor(() => text().includes('How was your visit'), 'served student is asked for feedback')
await click(container.querySelector('[aria-label="4 stars"]'))
await click(buttonByText('Submit feedback'))
await waitFor(() => !text().includes('How was your visit') && text().includes('Recent visits'), 'feedback submitted, prompt disappears, visit listed')

// ===================== AccessBridge =====================
const AccessBridgePage = (await load('/src/pages/accessbridge/AccessBridgePage.jsx')).default
await mount(AccessBridgePage, '/accessbridge')
await typeInto(container.querySelector('textarea'), 'I am having a problem paying my semester fee.')
await click(buttonByText('Find help'))
await waitFor(() => text().includes('Fee or payment help') && text().includes('Fee Support') && text().includes('Matched:'), 'fee question -> Fee help route with matched terms shown')
ok([...container.querySelectorAll('a')].some((a) => a.getAttribute('href') === '/queue'), 'route steps are real links (/queue)')

await typeInto(container.querySelector('textarea'), 'My hostel water supply is not working.')
await click(buttonByText('Find help'))
await waitFor(() => text().includes('Hostel Maintenance'), 'hostel water -> Hostel Maintenance step')
ok([...container.querySelectorAll('a')].some((a) => (a.getAttribute('href') || '').includes('/campus-fix/new?category=hostel_maintenance')), 'deep link pre-fills complaint category')

await typeInto(container.querySelector('textarea'), 'I want to kill myself')
await click(buttonByText('Find help'))
await waitFor(() => container.querySelector('[role="alert"]')?.textContent.includes('112'), 'crisis wording shows the safety notice')

await mount(AccessBridgePage, '/accessbridge?tab=support&category=wellbeing&anonymous=1')
await waitFor(() => text().includes('Send a support request'), 'support tab opens from deep link')
ok(container.querySelector('select').value === 'wellbeing', 'support form pre-selects Wellbeing')
ok(container.querySelector('input[type="checkbox"]').checked === true, 'anonymous option pre-ticked from deep link')

await mount(AccessBridgePage, '/accessbridge?tab=directory')
await waitFor(() => text().includes('Account Office') && text().includes("haven't been added"), 'directory shows offices and an honest "no contact details yet" note')
await mount(AccessBridgePage, '/accessbridge?tab=faqs')
await waitFor(() => text().includes('Can I ask for help without anyone knowing'), 'FAQ tab lists questions')

// ===================== deep-link prefill on other modules =====================
const NewComplaintPage = (await load('/src/pages/campus-fix/NewComplaintPage.jsx')).default
await mount(NewComplaintPage, '/campus-fix/new?category=wifi')
ok([...container.querySelectorAll('select')].some((s) => s.value === 'wifi'), 'complaint form pre-selects ?category=wifi')
const DonationsListPage = (await load('/src/pages/donations/DonationsListPage.jsx')).default
await mount(DonationsListPage, '/donations?category=books')
await settle()
ok([...container.querySelectorAll('select')].some((s) => s.value === 'books'), 'donation list pre-filters ?category=books')

console.log(failures ? `\n${failures} UI CHECK(S) FAILED` : '\nALL UI SMOKE CHECKS PASSED')
await vite.close(); process.exit(failures ? 1 : 0)
