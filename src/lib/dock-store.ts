"use client"

import { useSyncExternalStore } from "react"

// The frame's empty corner squares (bottom-right holds the colour picker) and who is tucked into
// each one. Shared by the drawing toolbar and the logs category bar so they never share a square.

export type Corner = "tl" | "tr" | "bl"
export type DockOwner = "drawing" | "categories" | "index"
export const CORNERS: Corner[] = ["tl", "tr", "bl"]

type Docks = Partial<Record<Corner, DockOwner>>

let docks: Docks = {}
const EMPTY: Docks = {}
const listeners = new Set<() => void>()

export const dockStore = {
  get: () => docks,
  // Put `owner` in `corner` (or take it out of every corner with null)
  set(owner: DockOwner, corner: Corner | null) {
    const next: Docks = {}
    for (const c of CORNERS) if (docks[c] && docks[c] !== owner) next[c] = docks[c]
    if (corner) next[corner] = owner
    docks = next
    listeners.forEach((l) => l())
  },
  subscribe(l: () => void) {
    listeners.add(l)
    return () => {
      listeners.delete(l)
    }
  },
}

export const useDocks = () => useSyncExternalStore(dockStore.subscribe, dockStore.get, () => EMPTY)

export const isFree = (d: Docks, c: Corner, owner: DockOwner) => !d[c] || d[c] === owner

// ---- Geometry (viewport px) ----

// Ruled-line size: 36px, 48px from Tailwind's sm breakpoint
export const lineSize = (w = window.innerWidth) => (w >= 640 ? 48 : 36)

// Top-left of a corner square's inside (1px in from its borders)
export const cornerPos = (c: Corner, w = window.innerWidth, h = window.innerHeight) => {
  const L = lineSize(w)
  return { x: c === "tr" ? w - L + 1 : 1, y: c === "bl" ? h - L + 1 : 1 }
}

// The free corner square under the pointer, a little forgiving around its edges
export const cornerUnder = (e: MouseEvent | TouchEvent | PointerEvent, d: Docks, owner: DockOwner): Corner | null => {
  const pt = "touches" in e ? e.touches[0] ?? e.changedTouches[0] : e
  if (!pt) return null
  const L = lineSize()
  const pad = L / 2
  return (
    CORNERS.find((c) => {
      if (!isFree(d, c, owner)) return false
      const p = cornerPos(c)
      return pt.clientX > p.x - pad && pt.clientX < p.x + L + pad && pt.clientY > p.y - pad && pt.clientY < p.y + L + pad
    }) ?? null
  )
}

// The nearest free corner to a point
export const nearestFreeCorner = (cx: number, cy: number, d: Docks, owner: DockOwner): Corner | null => {
  const L = lineSize()
  let best: Corner | null = null
  let bestD = Infinity
  for (const c of CORNERS) {
    if (!isFree(d, c, owner)) continue
    const p = cornerPos(c)
    const dist = Math.hypot(p.x + L / 2 - cx, p.y + L / 2 - cy)
    if (dist < bestD) {
      bestD = dist
      best = c
    }
  }
  return best
}

// Darkened square shown over the corner you're about to drop into
export const dropHighlightStyle = (c: Corner) => {
  const p = cornerPos(c)
  const L = lineSize()
  return { left: p.x, top: p.y, width: L - 2, height: L - 2 }
}
