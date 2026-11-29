"use client"

import React, { useRef, useState } from "react"
import { L, SnapBox } from "./grid"

// One item at a time, each filling the full width of the column (kept whole: object-contain).
// The box takes the first item's aspect ratio (rounded to whole lines); arrows and the counter
// sit in the line under it, so nothing covers the media. Swiping/trackpad scrolling also works.
export const Carousel: React.FC<{
  ratio: number
  caption?: string | null
  captions: (string | null | undefined)[]
  children: React.ReactNode[]
}> = ({ ratio, caption, captions, children }) => {
  const ref = useRef<HTMLDivElement>(null)
  const [i, setI] = useState(0)
  const n = children.length

  const go = (to: number) => {
    const el = ref.current
    if (!el) return
    const next = Math.max(0, Math.min(n - 1, to))
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" })
    setI(next)
  }
  const onScroll = () => {
    const el = ref.current
    if (el) setI(Math.round(el.scrollLeft / el.clientWidth))
  }
  const text = captions[i] || caption

  return (
    <figure className="px-4">
      <SnapBox ratio={ratio} maxLines={20}>
        <div
          ref={ref}
          onScroll={onScroll}
          className="flex h-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {children.map((c, k) => (
            <div key={k} className="h-full w-full shrink-0 snap-center">
              {c}
            </div>
          ))}
        </div>
      </SnapBox>
      <div className="flex items-center justify-between gap-4" style={{ height: L(1) }}>
        <p className="body4 truncate uppercase tracking-wide !text-primary">{text}</p>
        {n > 1 && (
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => go(i - 1)}
              disabled={i === 0}
              aria-label="Previous"
              className="body4 border border-primary px-2 py-[2px] !text-primary hover:bg-secondary disabled:opacity-30"
            >
              ←
            </button>
            <span className="body4 w-12 text-center tabular-nums !text-primary">
              {i + 1} / {n}
            </span>
            <button
              type="button"
              onClick={() => go(i + 1)}
              disabled={i === n - 1}
              aria-label="Next"
              className="body4 border border-primary px-2 py-[2px] !text-primary hover:bg-secondary disabled:opacity-30"
            >
              →
            </button>
          </div>
        )}
      </div>
    </figure>
  )
}
