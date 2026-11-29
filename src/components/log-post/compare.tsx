"use client"

import React, { useCallback, useRef, useState } from "react"
import { TCompareImage } from "@/types/log-sections"
import { imgSrc } from "./media"
import { L } from "./grid"

// Before / after images with a draggable vertical divider. The frame is a whole number of ruled
// lines (10 on phones, 14 from sm up); the images keep the "before" image's aspect ratio inside it.
// The divider is a keyboard slider: ←/→ 2 %, Shift 10 %, Home/End.
export const CompareBlock: React.FC<{ before: TCompareImage; after: TCompareImage; caption?: string | null }> = ({ before, after, caption }) => {
  const [pos, setPos] = useState(50)
  const box = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  const ratio = before.dims?.aspectRatio ?? after.dims?.aspectRatio ?? 4 / 3

  const fromPointer = useCallback((clientX: number) => {
    const r = box.current?.getBoundingClientRect()
    if (!r || !r.width) return
    setPos(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)))
  }, [])

  const onKey = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 2
    const next =
      e.key === "ArrowLeft" || e.key === "ArrowDown"
        ? pos - step
        : e.key === "ArrowRight" || e.key === "ArrowUp"
          ? pos + step
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? 100
              : null
    if (next === null) return
    e.preventDefault()
    setPos(Math.max(0, Math.min(100, next)))
  }

  const label = (t: string | null | undefined, side: "left" | "right") =>
    t ? (
      <span
        className={`body4 pointer-events-none absolute top-0 flex items-center bg-tertiary px-2 uppercase tracking-wide !text-primary ${side === "left" ? "left-0" : "right-0"}`}
        style={{ height: L(1) }}
      >
        {t}
      </span>
    ) : null

  return (
    <figure className="px-4">
      <div className="flex h-[calc(var(--L)*10)] items-center justify-center sm:h-[calc(var(--L)*14)]">
        <div
          ref={box}
          className="relative h-full max-h-full touch-none select-none overflow-hidden border border-primary"
          style={{ aspectRatio: ratio, maxWidth: "100%" }}
          onPointerDown={(e) => {
            dragging.current = true
            e.currentTarget.setPointerCapture(e.pointerId)
            fromPointer(e.clientX)
          }}
          onPointerMove={(e) => dragging.current && fromPointer(e.clientX)}
          onPointerUp={() => (dragging.current = false)}
          onPointerCancel={() => (dragging.current = false)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imgSrc(before, 2000)} alt={before.alt ?? before.label ?? "before"} className="absolute inset-0 h-full w-full object-cover" draggable={false} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imgSrc(after, 2000)}
            alt={after.alt ?? after.label ?? "after"}
            className="absolute inset-0 h-full w-full object-cover"
            style={{ clipPath: `inset(0 0 0 ${pos}%)` }}
            draggable={false}
          />
          {label(before.label, "left")}
          {label(after.label, "right")}
          <div
            role="slider"
            tabIndex={0}
            aria-label="Divider between before and after"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(pos)}
            aria-valuetext={`${Math.round(pos)}% ${before.label ?? "before"}`}
            onKeyDown={onKey}
            className="group absolute inset-y-0 -ml-4 flex w-8 cursor-ew-resize justify-center outline-none"
            style={{ left: `${pos}%` }}
          >
            <span className="h-full w-[2px] bg-primary" />
            <span className="body4 absolute top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-primary font-bold !text-tertiary shadow-[0_2px_6px_rgba(0,0,0,0.35)] group-focus-visible:outline group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-primary">
              ↔
            </span>
          </div>
        </div>
      </div>
      {caption && (
        <p className="body4 truncate uppercase tracking-wide !text-primary" style={{ height: L(1), lineHeight: L(1) }}>
          {caption}
        </p>
      )}
    </figure>
  )
}
