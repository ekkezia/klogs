"use client"

import { useLayoutEffect, useRef, useState } from "react"
import { twMerge } from "tailwind-merge"

// Ruled-paper background. It stretches to the height of its (relative) parent — i.e. exactly as
// long as the content — plus the 2-line bottom padding from Layout, and at least to the bottom of
// the viewport.
//
// Lines are drawn as one block per row (like the original version), so the browser lays them out
// exactly like the content and they can't drift at fractional zoom levels. Only as many rows as
// the page needs are rendered, recounted whenever the page height changes.
//
// size="line1" → 36px rows (48px ≥ sm), size="line2" → 27px rows (36px ≥ sm)

const sizeClass = {
  line1: "[--lines-h:var(--h-line1)] sm:[--lines-h:var(--h-line1-sm)]",
  line2: "[--lines-h:var(--h-line2)] sm:[--lines-h:var(--h-line2-sm)]",
} as const

const useIsoLayoutEffect = typeof window === "undefined" ? () => {} : useLayoutEffect

const LinesBackground: React.FC<{ size?: keyof typeof sizeClass; className?: string }> = ({
  size = "line1",
  className,
}) => {
  const ref = useRef<HTMLDivElement>(null)
  const [count, setCount] = useState(60)

  useIsoLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const row = parseFloat(getComputedStyle(el).getPropertyValue("--lines-h")) || 36
      setCount(Math.ceil(el.getBoundingClientRect().height / row) + 1)
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      aria-hidden
      className={twMerge(
        "lines-background pointer-events-none absolute inset-x-0 top-0 h-[calc(100%+var(--h-line1)*2)] sm:h-[calc(100%+var(--h-line1-sm)*2)] min-h-[calc(100vh-var(--h-line1)*2)] sm:min-h-[calc(100vh-var(--h-line1-sm)*2)]",
        sizeClass[size],
        className
      )}
    >
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="lines-row" />
      ))}
    </div>
  )
}

export default LinesBackground
