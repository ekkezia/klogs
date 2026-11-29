"use client"

import React, { useLayoutEffect, useRef, useState } from "react"
import { twMerge } from "tailwind-merge"

const useIsoLayoutEffect = typeof window === "undefined" ? () => {} : useLayoutEffect

/**
 * A media box that keeps the media's aspect ratio (nothing is cropped) but rounds its height to
 * whole ruled lines, so everything after it stays on the grid. Measured in JS (not CSS round(),
 * which Safari doesn't apply reliably here). Before hydration it uses the exact aspect ratio.
 */
export const SnapBox: React.FC<{ ratio: number; maxLines?: number; className?: string; children: React.ReactNode }> = ({
  ratio,
  maxLines = 20,
  className,
  children,
}) => {
  const ref = useRef<HTMLDivElement>(null)
  const [h, setH] = useState<number | null>(null)
  const r = ratio || 1

  useIsoLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const L = parseFloat(getComputedStyle(el).getPropertyValue("--L")) || 36
      const lines = Math.min(maxLines, Math.max(1, Math.round(el.clientWidth / r / L)))
      setH(lines * L)
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [r, maxLines])

  return (
    <div ref={ref} className={twMerge("relative w-full", className)} style={h === null ? { aspectRatio: r } : { height: h }}>
      {children}
    </div>
  )
}
