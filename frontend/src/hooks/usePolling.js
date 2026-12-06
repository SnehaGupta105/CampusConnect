import { useEffect, useRef } from 'react'

/**
 * Calls `callback` immediately and then every `intervalMs` while the browser
 * tab is visible (and again as soon as the tab becomes visible). This is how
 * the Digital Queue stays "live" until real push notifications arrive in
 * Phase 8 — it is polling, not websockets.
 */
export function usePolling(callback, intervalMs, enabled = true) {
  const saved = useRef(callback)

  useEffect(() => {
    saved.current = callback
  })

  useEffect(() => {
    if (!enabled) return undefined
    const run = () => {
      if (!document.hidden) saved.current()
    }
    saved.current()
    const id = setInterval(run, intervalMs)
    document.addEventListener('visibilitychange', run)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', run)
    }
  }, [intervalMs, enabled])
}
