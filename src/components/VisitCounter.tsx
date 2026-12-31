import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { isLoggedIn, recordVisit } from '../lib/api'

/** Holds only the UTC date of this browser's last visit, e.g. "2027-01-05". */
const LAST_VISIT_KEY = 'jsan_last_visit'

/**
 * Counts page views for Admin > Visitors. The browser works out for itself whether this is
 * its first view of the day, month or year, so nothing identifying is sent or stored.
 *
 * Not counted: local development (its /api is proxied to the live site), the admin portal,
 * anyone signed in to it, and automated browsers.
 */
export default function VisitCounter() {
  const { pathname } = useLocation()

  useEffect(() => {
    if (!import.meta.env.PROD || navigator.webdriver || pathname.startsWith('/admin')) return
    // The pause lets redirects such as /about -> /company settle on the final page.
    const timer = window.setTimeout(() => {
      try {
        if (isLoggedIn()) return
        const today = new Date().toISOString().slice(0, 10)
        const last = localStorage.getItem(LAST_VISIT_KEY) ?? ''
        localStorage.setItem(LAST_VISIT_KEY, today)
        recordVisit({
          path: pathname,
          newDay: last !== today,
          newMonth: last.slice(0, 7) !== today.slice(0, 7),
          newYear: last.slice(0, 4) !== today.slice(0, 4),
        })
      } catch { /* Storage is blocked: leave this browser uncounted. */ }
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [pathname])

  return null
}
