"use client"

import Link from "next/link"
import React, { useEffect, useRef, useState } from "react"
import { motion, useDragControls } from "framer-motion"
import { Corner, CORNERS, cornerPos, DockOwner, dockStore, dropHighlightStyle, isFree, lineSize, nearestFreeCorner, useDocks } from "@/lib/dock-store"

// A list of boxes you can move around the page — used for the logs' category filter (home) and the
// section index (log posts). Its first box carries a small ⋮⋮ and is the grip: drag it and the list
// follows the cursor. Where you let go decides its shape:
//   - a free corner square → tucked in, showing the active item's emoji
//   - the top row of the page → horizontal, stuck under the top bar
//   - the left or right edge of the middle window → a vertical list that stays put while you scroll
//   - anywhere else → a floating vertical list, right where you dropped it
// Clicking the little ⋮⋮ tucks it into the nearest free corner; clicking it in a corner opens it again.
// Phones keep it simple: a one-line bar with a fold-down list, or tucked into a corner.

export type NavMode =
  | { kind: "inline" }
  | { kind: "left" }
  | { kind: "right" }
  | { kind: "float"; x: number; y: number }
  | { kind: "corner"; c: Corner }
type Zone = Corner | "left" | "right" | "top"

export type NavItem = {
  key: string
  emoji: string // shown in the square box; `mono` for short text like "01"
  label: string
  meta?: string | number // small text after the label (a count)
  href: string
  disabled?: boolean // faded and not clickable, but keeps its place
}

const SIDE_ZONE = 100 // px from the middle window's left/right edge that snaps to a side
const TOP_ZONE = 80 // px below the top bar that snaps back to the top row

const point = (e: MouseEvent | TouchEvent | PointerEvent) => {
  const pt = "touches" in e ? e.touches[0] ?? e.changedTouches[0] : e
  return pt ? { x: pt.clientX, y: pt.clientY } : null
}

const DockableNav: React.FC<{
  items: NavItem[]
  activeKey?: string // defaults to the first item
  owner: DockOwner
  storageKey: string
  defaultMode?: "inline" | "left" // desktop default; phones always start inline
  name: string // for screen readers, e.g. "categories"
  mono?: boolean // the square boxes hold short text, not emoji
  inlineClassName?: string // extra classes for the top-row bar (e.g. spacing to fit another ruled grid)
  /** Plain click on an item (not a drag, no modifier keys). Call e.preventDefault() to handle it yourself. */
  onPick?: (item: NavItem, e: React.MouseEvent) => void
}> = ({ items, activeKey, owner, storageKey, defaultMode = "inline", name, mono, inlineClassName, onPick }) => {
  const docks = useDocks()
  const [mode, setMode] = useState<NavMode | null>(null) // null until the saved/default position is known
  const [lastOpen, setLastOpen] = useState<NavMode>({ kind: defaultMode }) // where a click brings it back from a corner
  const [nonce, setNonce] = useState(0) // remounts the list after each drop so drag offsets never pile up
  const [zone, setZone] = useState<Zone | null>(null)
  const [dragging, setDragging] = useState(false)
  const [open, setOpen] = useState(false) // phones: the fold-down list
  const [peek, setPeek] = useState(false) // tucked in a corner: hovering shows the whole list there
  const dragControls = useDragControls()
  const grab = useRef({ x: 0, y: 0 }) // where in the grip box you took hold
  const pressAt = useRef<{ x: number; y: number } | null>(null)
  const justDragged = useRef(false)

  const active = items.find((i) => i.key === activeKey) ?? items[0]

  // Restore where it was left (or the default); give up its corner and side layout when leaving the page
  useEffect(() => {
    const small = window.innerWidth < 640
    let next: NavMode = small ? { kind: "inline" } : { kind: defaultMode }
    try {
      const m = JSON.parse(localStorage.getItem(storageKey) ?? "null") as NavMode | null
      if (m?.kind === "corner" && CORNERS.includes(m.c) && isFree(dockStore.get(), m.c, owner)) next = m
      else if (!small && (m?.kind === "left" || m?.kind === "right" || m?.kind === "inline")) next = m
      else if (!small && m?.kind === "float")
        next = { kind: "float", x: Math.min(Math.max(m.x, 0), window.innerWidth - 200), y: Math.min(Math.max(m.y, 0), window.innerHeight - 100) }
    } catch {}
    setMode(next)
    return () => {
      dockStore.set(owner, null)
      delete document.documentElement.dataset.logsCats
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!mode) return
    // Side modes reflow the page next to the list (see [data-logs-layout] in globals.css)
    if (mode.kind === "left" || mode.kind === "right") document.documentElement.dataset.logsCats = mode.kind
    else delete document.documentElement.dataset.logsCats
    dockStore.set(owner, mode.kind === "corner" ? mode.c : null)
    if (mode.kind !== "corner") setLastOpen(mode)
    // Phones always start as the one-line bar, so don't let that overwrite a desktop choice
    if (mode.kind === "inline" && window.innerWidth < 640) return
    try {
      localStorage.setItem(storageKey, JSON.stringify(mode))
    } catch {}
  }, [mode]) // eslint-disable-line react-hooks/exhaustive-deps

  const go = (m: NavMode) => {
    setZone(null)
    setNonce((n) => n + 1)
    setMode(m)
  }

  // Which drop target is under the pointer
  const zoneAt = (x: number, y: number): Zone | null => {
    const L = lineSize()
    const W = window.innerWidth
    const H = window.innerHeight
    const c = CORNERS.find((k) => {
      if (!isFree(docks, k, owner)) return false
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

  // ---- Dragging ----
  // Any part of the list starts a drag (a plain click still picks the item).
  // On touch screens only the first box drags, so the rest can still scroll and tap normally.
  const startDrag = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement
    const isGrip = mode?.kind === "corner" || !!target.closest("[data-grip]")
    if (e.pointerType === "touch" && !isGrip) return
    // Phones: corners on the left edge are tap-only (a drag from there is iPhone's swipe-back)
    if (e.pointerType === "touch" && mode?.kind === "corner" && mode.c !== "tr") return
    // Where you took hold, so a dropped (vertical) list lands with that spot under the cursor
    const bar = target.closest("[data-cat-bar]") as HTMLElement | null
    const cellEl = target.closest("a, button, [data-grip]") as HTMLElement | null
    const L = lineSize()
    if (mode?.kind === "inline" && cellEl) {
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
    if (mode?.kind === "corner") return go(lastOpen)
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const c = nearestFreeCorner(r.left, r.top, docks, owner)
    if (c) go({ kind: "corner", c })
  }

  const dragProps = {
    drag: true,
    dragControls,
    dragListener: false,
    dragMomentum: false,
    onDragStart: () => {
      justDragged.current = true
      setOpen(false)
      setPeek(false)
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
      aria-label={mode?.kind === "corner" ? `Open ${name}` : `Tuck ${name} into a corner`}
      onClick={onDots}
      className="absolute left-0 top-0 z-[1] flex h-4 w-4 cursor-pointer items-center justify-center text-[10px] leading-none opacity-70 hover:opacity-100" // colour follows its box (white on the selected one)
    >
      ⋮⋮
    </span>
  )

  const emojiText = mono ? "body3 font-bold" : "text-[20px] leading-none sm:text-[26px]"

  // One item. `grip` = the first box: drag it to move the list.
  const cell = (item: NavItem, row: boolean, grip = false) => {
    const isActive = item.key === active?.key
    const off = !!item.disabled && !isActive
    const fade = off ? "opacity-30" : "" // on the contents only, so the lines between boxes stay crisp
    return (
      <Link
        key={item.key}
        href={item.href}
        scroll={false}
        onClickCapture={(e) => {
          if (off) {
            e.preventDefault()
            e.stopPropagation()
          }
          if (justDragged.current) e.preventDefault() // a drag that ends on a link isn't a click
        }}
        onClick={(e) => {
          setOpen(false)
          setPeek(false)
          if (!(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) && !justDragged.current) onPick?.(item, e)
        }}
        onPointerDown={startDrag}
        draggable={false}
        aria-current={isActive ? "true" : undefined}
        aria-disabled={off || undefined}
        tabIndex={off ? -1 : undefined}
        className={`flex items-stretch justify-start duration-300 ${
          row ? "h-line1 w-full border-b border-primary last:border-b-0 sm:h-line1-sm" : "h-full min-w-max flex-1 border-r border-primary last:border-r-0"
        } ${isActive ? "bg-primary" : off ? "cursor-default" : "hover:bg-secondary"}`}
      >
        <span
          data-grip={grip || undefined}
          className={`relative flex w-line1 shrink-0 items-center justify-center border-r border-primary sm:w-line1-sm ${emojiText} ${
            isActive ? "!text-tertiary" : "!text-primary"
          } ${grip ? "cursor-grab touch-none active:cursor-grabbing" : ""}`}
        >
          {grip && <Dots />}
          <span className={fade}>{item.emoji}</span>
        </span>
        <span className={`flex items-center gap-2 px-3 ${fade}`}>
          <span className={`body3 whitespace-nowrap ${isActive ? "!text-tertiary" : ""}`}>{item.label}</span>
          {item.meta !== undefined && <span className={`body4 ${isActive ? "!text-tertiary" : "!text-primary"}`}>{item.meta}</span>}
        </span>
      </Link>
    )
  }

  const allCells = (row: boolean) => items.map((item, i) => cell(item, row, i === 0))

  // Where the hover list opens from a corner: over the corner square, growing into the page
  const peekStyle = (c: Corner): React.CSSProperties => {
    const p = cornerPos(c)
    const L = lineSize()
    const W = window.innerWidth
    const H = window.innerHeight
    return {
      ...(c === "tr" ? { right: W - (p.x + L - 1) } : { left: p.x - 1 }),
      ...(c === "bl" ? { bottom: H - (p.y + L - 1) } : { top: p.y - 1 }),
    }
  }

  if (!mode) return null
  const k = `${mode.kind}-${nonce}`

  return (
    <>
      {/* Drop target under the pointer while dragging */}
      {zone && !(mode.kind === "corner" && zone === mode.c) && (
        <div aria-hidden className="pointer-events-none fixed z-[55] bg-primary opacity-20" style={zoneStyle(zone)} />
      )}

      {mode.kind === "corner" && peek && (
        // Hovering the tucked square: the whole list, opened right there; leaving it tucks it back
        <nav
          aria-label={name}
          data-no-reveal
          onMouseLeave={() => setPeek(false)}
          style={peekStyle(mode.c)}
          className="pointer-events-auto fixed z-[61] flex w-max flex-col border border-primary bg-tertiary"
        >
          {allCells(true)}
        </nav>
      )}

      {mode.kind === "corner" ? (
        // Tucked away: the active item in a corner square; click to open again
        <motion.div
          key={k}
          {...dragProps}
          data-grip
          role="button"
          aria-label={`Open ${name}`}
          onPointerDown={startDrag}
          onPointerUp={(e) => {
            if (wasClick(e)) go(lastOpen)
          }}
          onPointerEnter={(e) => e.pointerType === "mouse" && setPeek(true)}
          style={dropHighlightStyle(mode.c)}
          className={`pointer-events-auto fixed z-[60] flex cursor-grab touch-none select-none items-center justify-center !text-primary hover:bg-secondary active:cursor-grabbing ${
            mono ? "body3 font-bold" : "text-[18px] sm:text-[24px]"
          }`}
        >
          <Dots />
          {active?.emoji}
        </motion.div>
      ) : mode.kind === "inline" ? (
        <motion.nav
          key={k}
          {...dragProps}
          aria-label={name}
          // Sticks under the top bar while the page scrolls past
          className={`sticky top-[calc(var(--h-line1)-1px)] -mt-px flex h-[calc(var(--h-line1)+1px)] w-full border-y border-primary bg-tertiary sm:top-[calc(var(--h-line1-sm)-1px)] sm:h-[calc(var(--h-line1-sm)+1px)] ${
            dragging ? "z-[70]" : "z-[30]"
          } ${inlineClassName ?? ""}`}
        >
          {/* Desktop: every item side by side */}
          <div className="hidden min-w-0 flex-1 overflow-x-auto sm:flex">{allCells(false)}</div>

          {/* Phones: just the active item; tap to fold the full list down */}
          <button
            type="button"
            aria-expanded={open}
            onClick={() => !justDragged.current && setOpen((o) => !o)}
            onPointerDown={startDrag}
            className="flex min-w-0 flex-1 items-stretch hover:bg-secondary sm:hidden"
          >
            <span data-grip className={`relative flex w-line1 shrink-0 cursor-grab touch-none items-center justify-center border-r border-primary !text-primary ${emojiText}`}>
              <Dots />
              {active?.emoji}
            </span>
            <span className="flex min-w-0 flex-1 items-center gap-2 px-3">
              <span className="body3 truncate">{active?.label}</span>
              {active?.meta !== undefined && <span className="body4 !text-primary">{active.meta}</span>}
            </span>
            <span className={`body3 flex w-line1 shrink-0 items-center justify-center border-l border-primary !text-primary duration-300 ${open ? "rotate-180" : ""}`}>
              ▾
            </span>
          </button>

          {/* Phones: the fold-down list — drops down from the (stuck) bar, one item per ruled row */}
          {open && <div className="absolute left-0 top-full w-full border-b border-primary bg-tertiary sm:hidden">{allCells(true)}</div>}
        </motion.nav>
      ) : (
        // Vertical list: floating where dropped, or snapped to a side — then it sits in a
        // full-height column (its divider line runs top to bottom) and stays put while you scroll
        (() => {
          const list = (
            <motion.nav
              key={k}
              {...dragProps}
              aria-label={name}
              style={mode.kind === "float" ? { left: mode.x, top: mode.y } : undefined}
              className={`flex w-max flex-col bg-tertiary ${
                mode.kind === "float"
                  ? "pointer-events-auto fixed z-[60] border border-primary"
                  : "sticky top-[var(--h-line1)] border-b border-primary sm:top-[var(--h-line1-sm)]"
              }`}
            >
              {allCells(true)}
            </motion.nav>
          )
          if (mode.kind === "float") return list
          return (
            // z-10: above the page, below the fixed top bar (z-11) so the column never covers the title
            <div
              className={`relative z-[10] shrink-0 self-stretch border-primary bg-tertiary ${mode.kind === "left" ? "border-r" : "border-l"}`}
            >
              {list}
            </div>
          )
        })()
      )}
    </>
  )
}

export default DockableNav
