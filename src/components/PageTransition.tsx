import type { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'

/**
 * Fades each new page in, so moving between pages feels like one continuous site
 * rather than a hard cut. Only opacity animates: a transform here would trap the
 * fixed header, chatbot and modals inside the page. Off under reduced motion (CSS).
 */
export default function PageTransition({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  return (
    <div key={pathname} className="page-transition">
      {children}
    </div>
  )
}
