"use client"

import { useEffect } from "react"

// Home page: one scroll gesture on the clock screen jumps straight to the logs (no slow scrolling
// through the gap), and one scroll up from the top of the logs jumps back to the clock.
// Wheel, trackpad, keyboard and touch. Touches that start on the drawing canvas are left alone,
// so finger-drawing still works.
// Opened from a link to the logs (/#logs, ?category=… or ?q=…): shows the clock for a moment, then
// makes that same jump by itself.

const LOCK_MS = 800 // swallow trackpad inertia while the jump animates
const SWIPE_PX = 12
const ARRIVE_MS = 400 // how long the clock shows before a direct link moves on to the logs

const HomeScrollReveal: React.FC<{ targetId?: string }> = ({ targetId = "logs" }) => {
  useEffect(() => {
    const target = document.getElementById(targetId)
    if (!target) return

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const behavior: ScrollBehavior = reduceMotion ? "auto" : "smooth"
    let lockedUntil = 0
    let touchStartY: number | null = null

    // Scroll position where the logs sit right under the top bar (honours the section's scroll-margin)
    const logsTop = () => {
      const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0
      return target.getBoundingClientRect().top + window.scrollY - margin
    }

    const jump = (dir: 1 | -1) => {
      lockedUntil = performance.now() + LOCK_MS
      if (dir > 0) target.scrollIntoView({ behavior, block: "start" })
      else window.scrollTo({ top: 0, behavior })
    }

    // true = we handled it, so the native scroll should be cancelled
    const handle = (dir: 1 | -1) => {
      if (performance.now() < lockedUntil) return true
      const y = window.scrollY
      const top = logsTop()
      if (dir > 0 && y < top - 2) {
        jump(1)
        return true
      }
      if (dir < 0 && y > 2 && y <= top + 2) {
        jump(-1)
        return true
      }
      return false // inside the logs: scroll normally
    }

    const params = new URLSearchParams(window.location.search)
    const wantsLogs = window.location.hash === `#${targetId}` || params.has("category") || params.has("q")
    const arrive = wantsLogs
      ? setTimeout(() => {
          if (window.scrollY < logsTop() - 2) jump(1) // not if the browser already put us there
        }, ARRIVE_MS)
      : undefined

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) < 1 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return // pinch-zoom / sideways
      if (handle(e.deltaY > 0 ? 1 : -1)) e.preventDefault()
    }

    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return
      const down = e.key === "ArrowDown" || e.key === "PageDown" || (e.key === " " && !e.shiftKey)
      const up = e.key === "ArrowUp" || e.key === "PageUp" || (e.key === " " && e.shiftKey)
      if (!down && !up) return
      if (handle(down ? 1 : -1)) e.preventDefault()
    }

    const onTouchStart = (e: TouchEvent) => {
      const el = e.target as HTMLElement | null
      const onCanvas = el?.tagName === "CANVAS"
      // Dragging a ⋮⋮ box / tucked corner icon / the drawing toolbar is not a swipe
      const onDraggable = !!el?.closest("[data-no-reveal]")
      touchStartY = onCanvas || onDraggable || e.touches.length > 1 ? null : e.touches[0].clientY
    }
    const onTouchMove = (e: TouchEvent) => {
      if (touchStartY === null) return
      const dy = touchStartY - e.touches[0].clientY
      if (Math.abs(dy) < SWIPE_PX) return
      if (handle(dy > 0 ? 1 : -1)) e.preventDefault()
      touchStartY = null // one jump per swipe
    }

    window.addEventListener("wheel", onWheel, { passive: false })
    window.addEventListener("keydown", onKeyDown)
    window.addEventListener("touchstart", onTouchStart, { passive: true })
    window.addEventListener("touchmove", onTouchMove, { passive: false })
    return () => {
      clearTimeout(arrive)
      window.removeEventListener("wheel", onWheel)
      window.removeEventListener("keydown", onKeyDown)
      window.removeEventListener("touchstart", onTouchStart)
      window.removeEventListener("touchmove", onTouchMove)
    }
  }, [targetId])

  return null
}

export default HomeScrollReveal
