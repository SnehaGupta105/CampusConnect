/** Value for <input type="datetime-local"> in the user's LOCAL timezone
 * (toISOString() would give UTC and shift the displayed time). */
export function toLocalInputValue(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** Human friendly "time left" for an ISO timestamp, e.g. "2h 15m left" / "Expired". */
export function timeLeft(iso) {
  const ms = new Date(iso).getTime() - Date.now()
  if (ms <= 0) return 'Expired'
  const mins = Math.floor(ms / 60000)
  if (mins < 60) return `${mins}m left`
  const hrs = Math.floor(mins / 60)
  return `${hrs}h ${mins % 60}m left`
}

/** "Tue 13 Oct, 10:00 AM – 1:00 PM" (adds the end date when the event spans days). */
export function formatRange(startIso, endIso) {
  const s = new Date(startIso), e = new Date(endIso)
  const day = { weekday: 'short', day: 'numeric', month: 'short' }
  const time = { hour: 'numeric', minute: '2-digit' }
  const sameDay = s.toDateString() === e.toDateString()
  return sameDay
    ? `${s.toLocaleDateString(undefined, day)}, ${s.toLocaleTimeString(undefined, time)} – ${e.toLocaleTimeString(undefined, time)}`
    : `${s.toLocaleDateString(undefined, day)} ${s.toLocaleTimeString(undefined, time)} → ${e.toLocaleDateString(undefined, day)} ${e.toLocaleTimeString(undefined, time)}`
}

/** Local YYYY-MM-DD (not UTC) for date-only API params. */
export function toLocalDate(d) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** "just now", "5 min ago", "3 h ago", "2 days ago", else a short date. */
export function timeAgo(iso) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 45) return 'just now'
  if (s < 3600) return `${Math.round(s / 60)} min ago`
  if (s < 86400) return `${Math.round(s / 3600)} h ago`
  if (s < 7 * 86400) return `${Math.round(s / 86400)} day${Math.round(s / 86400) === 1 ? '' : 's'} ago`
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}
