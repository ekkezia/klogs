"use client"

import React, { useRef } from "react"
import { L } from "./grid"

// Horizontal scroller for large media. The scrollbar is hidden (a visible one would add a few
// pixels and push everything below off the ruled lines); arrows in the caption row scroll it.
export const Carousel: React.FC<{ caption?: string | null; count: number; children: React.ReactNode }> = ({ caption, count, children }) => {
  const ref = useRef<HTMLDivElement>(null)
  const go = (dir: 1 | -1) => {
    const el = ref.current
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" })
  }
  return (
    <figure>
      <div
        ref={ref}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 [scroll-padding-inline:1rem] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
      <div className="flex items-center justify-between gap-4 px-4" style={{ height: L(1) }}>
        <p className="body4 truncate uppercase tracking-wide !text-primary">{caption}</p>
        {count > 1 && (
          <div className="flex shrink-0 items-center gap-2">
            <span className="body4 uppercase tracking-wide !text-primary">{count} items</span>
            {([-1, 1] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => go(d)}
                aria-label={d < 0 ? "Scroll back" : "Scroll forward"}
                className="body4 border border-primary px-2 py-[2px] !text-primary hover:bg-secondary"
              >
                {d < 0 ? "←" : "→"}
              </button>
            ))}
          </div>
        )}
      </div>
    </figure>
  )
}
