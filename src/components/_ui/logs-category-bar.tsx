"use client"

import Link from "next/link"
import React, { useEffect, useRef, useState } from "react"
import { motion, useDragControls } from "framer-motion"
import { TLogCategory } from "@/types/log-types"
import { Corner, CORNERS, cornerPos, dockStore, dropHighlightStyle, isFree, lineSize, nearestFreeCorner, useDocks } from "@/lib/dock-store"

// The logs' category filter. Its first box (All, or the active category) carries a small ⋮⋮ and
// is the grip: drag it and the bar follows the cursor. Where you let go decides its shape:
//   - a free corner square → tucked in, showing the active category's emoji
//   - the top row of the page → back to its horizontal place above the logs
//   - the left or right edge of the middle window → a vertical list that stays put while you scroll
//   - anywhere else → a floating vertical list, right where you dropped it
// Clicking the little ⋮⋮ tucks it into the nearest free corner; clicking it in a corner opens it again.
// Phones keep it simple: horizontal (with a fold-down list) or tucked into a corner.

type Mode =
  | { kind: "inline" }
  | { kind: "left" }
  | { kind: "right" }
  | { kind: "float"; x: number; y: number }
  | { kind: "corner"; c: Corner }
type Zone = Corner | "left" | "right" | "top"

const MODE_KEY = "klogs-categories-mode"
const ALL_EMOJI = "🗂️"
const SIDE_ZONE = 100 // px from the middle window's left/right edge that snaps to a side
const TOP_ZONE = 80 // px below the top bar that snaps back to the top row

const point = (e: MouseEvent | TouchEvent | PointerEvent) => {
  const pt = "touches" in e ? e.touches[0] ?? e.changedTouches[0] : e
  return pt ? { x: pt.clientX, y: pt.clientY } : null
}

const LogsCategoryBar: React.FC<{
  categories: (TLogCategory & { count: number })[]
  active?: string
  total: number
  q?: string // current search, kept when switching category
}> = ({ categories, active, total, q }) => {
  const docks = useDocks()
  const [mode, setMode] = useState<Mode>({ kind: "inline" })
  const [lastOpen, setLastOpen] = useState<Mode>({ kind: "inline" }) // where a click brings it back from a corner
  const [nonce, setNonce] = useState(0) // remounts the bar after each drop so drag offsets never pile up
  const [zone, setZone] = useState<Zone | null>(null)
  const [dragging, setDragging] = useState(false)
  const [open, setOpen] = useState(false) // phones: the fold-down list
  const dragControls = useDragControls()
  const grab = useRef({ x: 0, y: 0 }) // where in the grip box you took hold
  const pressAt = useRef<{ x: number; y: number } | null>(null)
  const justDragged = useRef(false)
  const loaded = useRef(false)

  const activeCat = active ? categories.find((c) => (c.slug ?? c.title) === active) : undefined
  const activeEmoji = active ? (activeCat?.emoji ?? "•") : ALL_EMOJI
  const activeLabel = activeCat?.title ?? "All"
  const activeCount = activeCat?.count ?? total
  const hrefFor = (key: string | null) => {
    const params = new URLSearchParams()
    if (key) params.set("category", key)
    if (q) params.set("q", q)
    const qs = params.toString()
    return `/${qs ? `?${qs}` : ""}#logs`
  }

  // Restore where it was left; give up its corner and side layout when leaving the page
  useEffect(() => {
    try {
      const m = JSON.parse(localStorage.getItem(MODE_KEY) ?? "null") as Mode | null
      const small = window.innerWidth < 640
      if (m?.kind === "corner" && CORNERS.includes(m.c) && isFree(dockStore.get(), m.c, "categories")) setMode(m)
      else if (!small && (m?.kind === "left" || m?.kind === "right")) setMode(m)
      else if (!small && m?.kind === "float")
        setMode({ kind: "float", x: Math.min(Math.max(m.x, 0), window.innerWidth - 200), y: Math.min(Math.max(m.y, 0), window.innerHeight - 100) })
    } catch {}
    loaded.current = true
    return () => {
      dockStore.set("categories", null)
      delete document.documentElement.dataset.logsCats
    }
  }, [])

  useEffect(() => {
    // Side modes reflow the logs next to the bar (see [data-logs-layout] in globals.css)
    if (mode.kind === "left" || mode.kind === "right") document.documentElement.dataset.logsCats = mode.kind
    else delete document.documentElement.dataset.logsCats
    dockStore.set("categories", mode.kind === "corner" ? mode.c : null)
    if (mode.kind !== "corner") setLastOpen(mode)
    if (loaded.current)
      try {
        localStorage.setItem(MODE_KEY, JSON.stringify(mode))
      } catch {}
  }, [mode])

  const go = (m: Mode) => {
    setZone(null)
    setNonce((n) => n + 1)
    setMode(m)
    if (m.kind === "inline")
      requestAnimationFrame(() => document.getElementById("logs")?.scrollIntoView({ behavior: "smooth", block: "start" }))
  }

  // Which drop target is under the pointer
  const zoneAt = (x: number, y: number): Zone | null => {
    const L = lineSize()
    const W = window.innerWidth
    const H = window.innerHeight
    const c = CORNERS.find((k) => {
      if (!isFree(docks, k, "categories")) return false
      const p = cornerPos(k)
      return x > p.x - L / 2 && x < p.x + L * 1.5 && y > p.y - L / 2 && y < p.y + L * 1.5
    })
    if (c) return c
    if (W < 640) return null
    if (y > L && y < H - L && x >= L && x <= L + SIDE_ZONE) return "left"
    if (y > L && y < H - L && x <= W - L && x >= W - L - SIDE_ZONE) return "right"
    if (x > L && x < W - L && y >= L && y <= L + TOP_ZONE) return "top"
    return null
  }

  const zoneStyle = (z: Zone): React.CSSProperties => {
    const L = lineSize()
    const W = window.innerWidth
    const H = window.innerHeight
    if (z === "left") return { left: L, top: L, width: SIDE_ZONE, height: H - 2 * L }
    if (z === "right") return { left: W - L - SIDE_ZONE, top: L, width: SIDE_ZONE, height: H - 2 * L }
    if (z === "top") return { left: L, top: L, width: W - 2 * L, height: TOP_ZONE }
    return dropHighlightStyle(z)
  }

  // ---- The grip: the first box ----
  // Any part of the bar starts a drag (a plain click still picks the category).
  // On touch screens only the first box drags, so the rest can still scroll and tap normally.
  const startDrag = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement
    const isGrip = mode.kind === "corner" || !!target.closest("[data-grip]")
    if (e.pointerType === "touch" && !isGrip) return
    // Phones: corners on the left edge are tap-only (a drag from there is iPhone's swipe-back)
    if (e.pointerType === "touch" && mode.kind === "corner" && mode.c !== "tr") return
    // Where you took hold, so a dropped (vertical) list lands with that spot under the cursor
    const bar = target.closest("[data-cat-bar]") as HTMLElement | null
    const cellEl = target.closest("a, button, [data-grip]") as HTMLElement | null
    const L = lineSize()
    if (mode.kind === "inline" && cellEl) {
      const r = cellEl.getBoundingClientRect()
      grab.current = { x: Math.min(e.clientX - r.left, L - 4), y: e.clientY - r.top }
    } else {
      const r = (bar ?? target).getBoundingClientRect()
      grab.current = { x: e.clientX - r.left, y: e.clientY - r.top }
    }
    pressAt.current = { x: e.clientX, y: e.clientY }
    dragControls.start(e)
  }

  const wasClick = (e: React.PointerEvent) => {
    const p = pressAt.current
    pressAt.current = null
    return !!p && Math.hypot(e.clientX - p.x, e.clientY - p.y) <= 4
  }

  // Small ⋮⋮: tuck into the nearest free corner (or, from a corner, open again)
  const onDots = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (justDragged.current) return
    if (mode.kind === "corner") return go(lastOpen)
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const c = nearestFreeCorner(r.left, r.top, docks, "categories")
    if (c) go({ kind: "corner", c })
  }

  const dragProps = {
    drag: true,
    dragControls,
    dragListener: false,
    dragMomentum: false,
    onDragStart: () => {
      justDragged.current = true
      setDragging(true)
    },
    onDrag: (e: MouseEvent | TouchEvent | PointerEvent) => {
      const p = point(e)
      setZone(p ? zoneAt(p.x, p.y) : null)
    },
    onDragEnd: (e: MouseEvent | TouchEvent | PointerEvent) => {
      setDragging(false)
      setTimeout(() => (justDragged.current = false), 50)
      const p = point(e)
      const z = p ? zoneAt(p.x, p.y) : null
      if (z === "left" || z === "right") return go({ kind: z })
      if (z === "top") return go({ kind: "inline" })
      if (z) return go({ kind: "corner", c: z })
      if (!p || window.innerWidth < 640) return go({ kind: "inline" })
      // Anywhere else: float, with the grip box still under the cursor
      go({ kind: "float", x: Math.max(0, p.x - grab.current.x - 1), y: Math.max(0, p.y - grab.current.y - 1) })
    },
    "data-no-reveal": true,
    "data-cat-bar": true,
  }

  const Dots = () => (
    <span
      data-no-reveal
      role="button"
      aria-label={mode.kind === "corner" ? "Open categories" : "Tuck categories into a corner"}
      onClick={onDots}
      className="absolute left-0 top-0 z-[1] flex h-4 w-4 cursor-pointer items-center justify-center text-[10px] leading-none opacity-70 hover:opacity-100" // colour follows its box (white on the selected one)
    >
      ⋮⋮
    </span>
  )

  // One category. `grip` = the first box: drag it to move the bar.
  const cell = (key: string, href: string, emoji: string, label: string, count: number, isActive: boolean, row: boolean, grip = false) => (
    <Link
      key={key}
      href={href}
      scroll={false}
      onClickCapture={(e) => {
        if (justDragged.current) e.preventDefault() // a drag that ends on a link isn't a click
      }}
      onClick={() => setOpen(false)}
      onPointerDown={startDrag}
      draggable={false}
      aria-current={isActive ? "page" : undefined}
      className={`flex items-stretch justify-start duration-300 ${
        row ? "h-line1 w-full border-b border-primary last:border-b-0 sm:h-line1-sm" : "h-full min-w-max flex-1 border-r border-primary last:border-r-0"
      } ${isActive ? "bg-primary" : "hover:bg-secondary"}`}
    >
      <span
        data-grip={grip || undefined}
        className={`relative flex w-line1 shrink-0 items-center justify-center border-r border-primary text-[20px] leading-none sm:w-line1-sm sm:text-[26px] ${
          isActive ? "!text-tertiary" : "!text-primary"
        } ${grip ? "cursor-grab touch-none active:cursor-grabbing" : ""}`}
      >
        {grip && <Dots />}
        {emoji}
      </span>
      <span className="flex items-center gap-2 px-3">
        <span className={`body3 whitespace-nowrap ${isActive ? "!text-tertiary" : ""}`}>{label}</span>
        <span className={`body4 ${isActive ? "!text-tertiary" : "!text-primary"}`}>{count}</span>
      </span>
    </Link>
  )

  const allCells = (row: boolean) => [
    cell("all", hrefFor(null), ALL_EMOJI, "All", total, !active, row, true),
    ...categories.map((c) => {
      const key = c.slug ?? c.title
      return cell(key, hrefFor(key), c.emoji ?? "•", c.title, c.count, active === key, row)
    }),
  ]

  const k = `${mode.kind}-${nonce}`

  return (
    <>
      {/* Drop target under the pointer while dragging */}
      {zone && !(mode.kind === "corner" && zone === mode.c) && (
        <div aria-hidden className="pointer-events-none fixed z-[55] bg-primary opacity-20" style={zoneStyle(zone)} />
      )}

      {mode.kind === "corner" ? (
        // Tucked away: the active category's emoji in a corner square; click to open again
        <motion.div
          key={k}
          {...dragProps}
          data-grip
          role="button"
          aria-label="Open categories"
          onPointerDown={startDrag}
          onPointerUp={(e) => {
            if (wasClick(e)) go(lastOpen)
          }}
          style={dropHighlightStyle(mode.c)}
          className="pointer-events-auto fixed z-[60] flex cursor-grab touch-none select-none items-center justify-center text-[18px] !text-primary hover:bg-secondary active:cursor-grabbing sm:text-[24px]"
        >
          <Dots />
          {activeEmoji}
        </motion.div>
      ) : mode.kind === "inline" ? (
        <>
          <motion.nav
            key={k}
            {...dragProps}
            // Sticks under the top bar while the logs scroll past
            className={`sticky top-[var(--h-line1)] flex h-line1 w-full border-b border-primary bg-tertiary sm:top-[var(--h-line1-sm)] sm:h-line1-sm ${
              dragging ? "z-[70] border-t" : "z-[30]"
            }`}
          >
            {/* Desktop: every category side by side */}
            <div className="hidden min-w-0 flex-1 overflow-x-auto sm:flex">{allCells(false)}</div>

            {/* Phones: just the active category; tap to fold the full list down */}
            <button
              type="button"
              aria-expanded={open}
              onClick={() => !justDragged.current && setOpen((o) => !o)}
              onPointerDown={startDrag}
              className="flex min-w-0 flex-1 items-stretch hover:bg-secondary sm:hidden"
            >
              <span
                data-grip
                className="relative flex w-line1 shrink-0 cursor-grab touch-none items-center justify-center border-r border-primary text-[20px] leading-none !text-primary"
              >
                <Dots />
                {activeEmoji}
              </span>
              <span className="flex min-w-0 flex-1 items-center gap-2 px-3">
                <span className="body3 truncate">{activeLabel}</span>
                <span className="body4 !text-primary">{activeCount}</span>
              </span>
              <span className={`body3 flex w-line1 shrink-0 items-center justify-center border-l border-primary !text-primary duration-300 ${open ? "rotate-180" : ""}`}>
                ▾
              </span>
            </button>

            {/* Phones: the fold-down list — drops down from the (stuck) bar, one category per ruled row */}
            {open && (
              <div className="absolute left-0 top-full w-full border-b border-primary bg-tertiary sm:hidden">{allCells(true)}</div>
            )}
          </motion.nav>
        </>
      ) : (
        // Vertical list: floating where dropped, or snapped to a side of the logs — then it sits in a
        // full-height column (its divider line runs top to bottom) and stays put while you scroll
        (() => {
          const list = (
            <motion.div
              key={k}
              {...dragProps}
              style={mode.kind === "float" ? { left: mode.x, top: mode.y } : undefined}
              className={`flex w-max flex-col bg-tertiary ${
                mode.kind === "float"
                  ? "pointer-events-auto fixed z-[60] border border-primary"
                  : "sticky top-[var(--h-line1)] z-[30] border-b border-primary sm:top-[var(--h-line1-sm)]"
              }`}
            >
              {allCells(true)}
            </motion.div>
          )
          if (mode.kind === "float") return list
          return (
            <div className={`relative z-[30] shrink-0 self-stretch border-primary bg-tertiary ${mode.kind === "left" ? "border-r" : "border-l"}`}>{list}</div>
          )
        })()
      )}
    </>
  )
}

export default LogsCategoryBar
