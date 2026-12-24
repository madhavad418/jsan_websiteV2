import { useEffect } from 'react'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'

declare global {
  interface Window {
    /** The page's smooth scroller, when one is running (desktop, motion allowed). */
    __lenis?: Lenis
  }
}

/**
 * Eases mouse-wheel and trackpad scrolling so the page glides instead of jumping
 * a notch at a time.
 *
 * Touch screens keep the phone's own scrolling, which is already smooth, and nothing
 * changes for visitors who ask for reduced motion. Scrollable panels inside the page
 * (the chatbot list, menus, dropdowns) keep their own native scrolling, and the page
 * stops gliding while a modal or the mobile menu has locked it.
 */
export default function SmoothScroll() {
  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const finePointer = window.matchMedia?.('(pointer: fine)').matches
    if (reduced || !finePointer) return

    const lenis = new Lenis({
      lerp: 0.1,
      wheelMultiplier: 1,
      smoothWheel: true,
      allowNestedScroll: true,
      stopInertiaOnNavigate: true,
      // Maps and anything marked data-lenis-prevent handle the wheel themselves.
      prevent: (node) => !!node.closest?.('.maplibregl-map, [data-lenis-prevent]'),
    })
    window.__lenis = lenis

    let frame = 0
    let locked = false
    const raf = (time: number) => {
      // Header, modals and the expanded map lock the page by hiding body overflow.
      const isLocked = document.body.style.overflow === 'hidden'
      if (isLocked !== locked) {
        locked = isLocked
        if (locked) lenis.stop()
        else lenis.start()
      }
      lenis.raf(time)
      frame = requestAnimationFrame(raf)
    }
    frame = requestAnimationFrame(raf)

    return () => {
      cancelAnimationFrame(frame)
      lenis.destroy()
      delete window.__lenis
    }
  }, [])

  return null
}
