"use client"

import Link from "next/link"
import React, { useEffect, useRef, useState } from "react"
import { motion, useDragControls } from "framer-motion"
import { TLogCategory } from "@/types/log-types"
import { Corner, cornerUnder, dockStore, dropHighlightStyle, isFree, lineSize, nearestFreeCorner, useDocks } from "@/lib/dock-store"

// Full-width row of cells, styled like the side menu: each cell is one ruled line tall,
// split by vertical borders, emoji + label. Single-select; "All" clears the filter.
//
// Like the drawing toolbar, it starts with a square ⋮⋮ box the size of the frame's corner squares:
// drag it (or click it) to tuck the bar into a free corner, where it shows the active category's
// emoji. Drag it out of the corner, or click it, to bring the full bar back.

const DOCK_KEY = "klogs-categories-dock"
const ALL_EMOJI = "🗂️"

const LogsCategoryBar: React.FC<{
  categories: (TLogCategory & { count: number })[]
  active?: string
  total: number
  q?: string // current search, kept when switching category
}> = ({ categories, active, total, q }) => {
  const docks = useDocks()
  const [dock, setDock] = useState<Corner | null>(null)
  const [hoverCorner, setHoverCorner] = useState<Corner | null>(null)
  const [dragging, setDragging] = useState(false)
  const pressAt = useRef<{ x: number; y: number } | null>(null)
  const handleRef = useRef<HTMLDivElement>(null)
  const dragControls = useDragControls()

  const activeEmoji = active ? (categories.find((c) => (c.slug ?? c.title) === active)?.emoji ?? "•") : ALL_EMOJI

  // Back into the corner it was left in (if the drawing tools aren't there); give it up when leaving the page
  useEffect(() => {
    try {
      const v = localStorage.getItem(DOCK_KEY)
      if ((v === "tl" || v === "tr" || v === "bl") && isFree(dockStore.get(), v, "categories")) {
        setDock(v)
        dockStore.set("categories", v)
      }
    } catch {}
    return () => dockStore.set("categories", null)
  }, [])

  const remember = (c: Corner | null) => {
    try {
      c ? localStorage.setItem(DOCK_KEY, c) : localStorage.removeItem(DOCK_KEY)
    } catch {}
  }

  const dockTo = (c: Corner) => {
    setHoverCorner(null)
    setDock(c)
    dockStore.set("categories", c)
    remember(c)
  }

  const undock = () => {
    setHoverCorner(null)
    setDock(null)
    dockStore.set("categories", null)
    remember(null)
    // Show the bar where it lives: the top of the logs
    requestAnimationFrame(() => document.getElementById("logs")?.scrollIntoView({ behavior: "smooth", block: "start" }))
  }

  const under = (e: MouseEvent | TouchEvent | PointerEvent) => cornerUnder(e, docks, "categories")

  // ⋮⋮ box: drags the bar; a press that barely moved counts as a click → nearest free corner
  const onHandleDown = (e: React.PointerEvent) => {
    pressAt.current = { x: e.clientX, y: e.clientY }
    dragControls.start(e)
  }
  const onHandleUp = (e: React.PointerEvent) => {
    const p = pressAt.current
    pressAt.current = null
    if (!p || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 4) return
    const r = handleRef.current?.getBoundingClientRect()
    const c = r ? nearestFreeCorner(r.left + r.width / 2, r.top + r.height / 2, docks, "categories") : null
    if (c) dockTo(c)
  }

  const cell = (key: string, href: string, emoji: string, label: string, count: number, isActive: boolean) => (
    <Link
      key={key}
      href={href}
      scroll={false}
      aria-current={isActive ? "page" : undefined}
      className={`flex h-full min-w-max flex-1 items-stretch justify-start border-r border-primary last:border-r-0 duration-300 ${
        isActive ? "bg-primary" : "hover:bg-secondary"
      }`}
    >
      {/* Emoji gets its own square cell, like the side menu */}
      <span
        className={`flex w-line1 shrink-0 items-center justify-center border-r border-primary text-[20px] leading-none sm:w-line1-sm sm:text-[26px] ${
          isActive ? "!text-tertiary" : "!text-primary"
        }`}
      >
        {emoji}
      </span>
      <span className="flex items-center gap-2 px-3">
        <span className={`body3 whitespace-nowrap ${isActive ? "!text-tertiary" : ""}`}>{label}</span>
        <span className={`body4 ${isActive ? "!text-tertiary" : "!text-primary"}`}>{count}</span>
      </span>
    </Link>
  )

  return (
    <>
      {/* Drop target: the free corner square under the pointer darkens while dragging */}
      {hoverCorner && hoverCorner !== dock && (
        <div aria-hidden className="pointer-events-none fixed z-[55] bg-primary opacity-30" style={dropHighlightStyle(hoverCorner)} />
      )}

      {dock ? (
        // Tucked away: the active category's emoji in a corner square
        <motion.div
          drag
          dragSnapToOrigin
          dragMomentum={false}
          onDrag={(e) => setHoverCorner(under(e))}
          onDragEnd={(e, info) => {
            const c = under(e)
            if (c && c !== dock) return dockTo(c) // moved to another free corner
            setHoverCorner(null)
            if (Math.hypot(info.offset.x, info.offset.y) > lineSize()) undock() // dragged out → full bar
          }}
          onTap={undock}
          role="button"
          aria-label="Show categories"
          style={dropHighlightStyle(dock)}
          className="pointer-events-auto fixed z-[60] flex cursor-grab touch-none select-none items-center justify-center text-[18px] !text-primary hover:bg-secondary active:cursor-grabbing sm:text-[24px]"
        >
          {activeEmoji}
        </motion.div>
      ) : (
        <motion.nav
          drag
          dragControls={dragControls}
          dragListener={false}
          dragSnapToOrigin
          dragMomentum={false}
          onDragStart={() => setDragging(true)}
          onDrag={(e) => setHoverCorner(under(e))}
          onDragEnd={(e) => {
            setDragging(false)
            const c = under(e)
            if (c) dockTo(c) // dropped on a free corner → tuck in there
            else setHoverCorner(null) // anywhere else → slides back into place
          }}
          className={`relative flex h-line1 w-full border-b border-primary bg-tertiary sm:h-line1-sm ${dragging ? "z-[70] border-t" : ""}`}
        >
          {/* ⋮⋮ box — same size as the corner squares it can go into */}
          <div
            ref={handleRef}
            role="button"
            aria-label="Tuck categories into a corner"
            onPointerDown={onHandleDown}
            onPointerUp={onHandleUp}
            className="body3 flex h-full w-line1 shrink-0 cursor-grab touch-none select-none items-center justify-center border-r border-primary !text-primary hover:bg-secondary active:cursor-grabbing sm:w-line1-sm"
          >
            ⋮⋮
          </div>

          <div className="flex min-w-0 flex-1 overflow-x-auto">
            {cell("all", q ? `/?q=${encodeURIComponent(q)}#logs` : "/#logs", ALL_EMOJI, "All", total, !active)}
            {categories.map((c) => {
              const key = c.slug ?? c.title
              const qs = `category=${encodeURIComponent(key)}${q ? `&q=${encodeURIComponent(q)}` : ""}`
              return cell(key, `/?${qs}#logs`, c.emoji ?? "•", c.title, c.count, active === key)
            })}
          </div>
        </motion.nav>
      )}
    </>
  )
}

export default LogsCategoryBar
