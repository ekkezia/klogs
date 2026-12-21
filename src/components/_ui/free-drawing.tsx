"use client"

import React, { useEffect, useRef, useState } from "react"
import { Stage, Layer, Line } from "react-konva"
import Konva from "konva"
import { animate, motion, useDragControls, useMotionValue } from "framer-motion"
import { useThemeContext } from "@/contexts/theme-context"
import { Corner, cornerPos as cornerAt, cornerUnder as freeCornerUnder, dockStore, dropHighlightStyle, isFree, nearestFreeCorner, useDocks } from "@/lib/dock-store"

// Site-wide drawing layer. The canvas covers the whole window on every page and the drawing
// follows you across pages (and reloads, via localStorage). It only catches the mouse while the
// pen or eraser is selected — otherwise the page underneath works as usual.
// The toolbar floats and can be dragged anywhere by its handle; clicking the handle tucks it into
// the nearest empty corner square of the frame, and dragging it out of there opens it again.

type Tool = "pen" | "eraser"

interface LineProps {
  tool: Tool
  points: number[]
}

const STORAGE_KEY = "klogs-drawing"
const DOCK_KEY = "klogs-drawing-dock"
const PEN_WIDTH = 5
const ERASER_WIDTH = 28

const FreeDrawing: React.FC = () => {
  const { primaryColor } = useThemeContext()

  const [tool, setTool] = useState<Tool | null>(null) // null = not drawing, page is clickable
  const [lines, setLines] = useState<LineProps[]>([])
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight })

  const isDrawing = useRef(false)
  const linesRef = useRef<LineProps[]>([])
  linesRef.current = lines

  const save = (next: LineProps[]) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {}
  }

  // Bring back the drawing from last time
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) setLines(JSON.parse(saved))
    } catch {}
  }, [])

  // Canvas always matches the window
  useEffect(() => {
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener("resize", onResize)
    return () => window.removeEventListener("resize", onResize)
  }, [])

  // Esc puts the pen down
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setTool(null)
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const startStroke = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (!tool) return
    const pos = e.target.getStage()?.getPointerPosition()
    if (!pos) return
    isDrawing.current = true
    setLines((prev) => [...prev, { tool, points: [pos.x, pos.y] }])
  }

  const continueStroke = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (!isDrawing.current) return
    const point = e.target.getStage()?.getPointerPosition()
    if (!point) return
    setLines((prev) => {
      const last = prev[prev.length - 1]
      if (!last) return prev
      return [...prev.slice(0, -1), { ...last, points: last.points.concat([point.x, point.y]) }]
    })
  }

  const endStroke = () => {
    if (!isDrawing.current) return
    isDrawing.current = false
    save(linesRef.current)
  }

  // Minimised = tucked into one of the frame's empty corner squares (not bottom-right: colour picker)
  const [dock, setDock] = useState<Corner | null>(null)
  const [hoverCorner, setHoverCorner] = useState<Corner | null>(null) // drop target while dragging
  const pressAt = useRef<{ x: number; y: number } | null>(null)
  const toolbarRef = useRef<HTMLDivElement>(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const dragControls = useDragControls()
  const L = size.w >= 640 ? 48 : 36 // ruled-line size (matches Tailwind's sm breakpoint)

  const TOOLBAR_W = L * 4 + 2 // handle box + 3 buttons + borders
  const TOOLBAR_H = L + 2
  const docks = useDocks()
  const cornerPos = (c: Corner) => cornerAt(c, size.w, size.h)
  const cornerUnder = (e: MouseEvent | TouchEvent | PointerEvent) => freeCornerUnder(e, docks, "drawing")

  const clampToWindow = (w = TOOLBAR_W, h = TOOLBAR_H) => {
    x.set(Math.min(Math.max(x.get(), 0), window.innerWidth - w))
    y.set(Math.min(Math.max(y.get(), 0), window.innerHeight - h))
  }

  // Start where it used to be (left edge, half way down) — or in the corner it was left in
  useEffect(() => {
    let saved: Corner | null = null
    try {
      const v = localStorage.getItem(DOCK_KEY)
      if (v === "tl" || v === "tr" || v === "bl") saved = v
    } catch {}
    if (saved && isFree(dockStore.get(), saved, "drawing")) {
      setDock(saved)
      dockStore.set("drawing", saved)
    } else {
      x.set(L + 16)
      y.set(window.innerHeight / 2 - TOOLBAR_H / 2)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Stay glued to the corner when the window resizes
  useEffect(() => {
    if (!dock) return
    const p = cornerPos(dock)
    x.set(p.x)
    y.set(p.y)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dock, size.w, size.h])

  const saveDock = (c: Corner | null) => {
    dockStore.set("drawing", c)
    try {
      c ? localStorage.setItem(DOCK_KEY, c) : localStorage.removeItem(DOCK_KEY)
    } catch {}
  }

  const dockTo = (c: Corner) => {
    setTool(null) // tucking it away also puts the pen down
    setDock(c)
    saveDock(c)
    setHoverCorner(null)
    const p = cornerPos(c)
    animate(x, p.x, { duration: 0.25 })
    animate(y, p.y, { duration: 0.25 })
  }

  // Click on the handle: tuck into the nearest corner
  const minimise = () => {
    const r = toolbarRef.current?.getBoundingClientRect()
    if (!r) return
    const cx = r.left + r.width / 2
    const cy = r.top + r.height / 2
    const nearest = nearestFreeCorner(cx, cy, docks, "drawing")
    if (!nearest) return
    dockTo(nearest)
  }

  const onToolbarDrag = (e: MouseEvent | TouchEvent | PointerEvent) => setHoverCorner(cornerUnder(e))
  const onToolbarDragEnd = (e: MouseEvent | TouchEvent | PointerEvent) => {
    const c = cornerUnder(e)
    if (c) return dockTo(c) // dropped on a corner square → tuck in there
    setHoverCorner(null)
    clampToWindow()
  }

  // Open again: where it was dropped, or (on a click) just beside its corner
  const restore = (dropped: boolean) => {
    if (!dock) return
    if (!dropped) {
      x.set(dock === "tr" ? size.w - L - 8 - TOOLBAR_W : L + 8)
      y.set(dock === "bl" ? size.h - L - 8 - TOOLBAR_H : L + 8)
    }
    setDock(null)
    saveDock(null)
    clampToWindow()
  }

  const onDockedDragEnd = (e: MouseEvent | TouchEvent | PointerEvent) => {
    if (!dock) return
    const over = cornerUnder(e)
    if (over && over !== dock) return dockTo(over) // moved to another corner
    setHoverCorner(null)
    const p = cornerPos(dock)
    if (Math.hypot(x.get() - p.x, y.get() - p.y) > L) return restore(true) // dragged out → open
    animate(x, p.x, { duration: 0.2 }) // not far enough → back into the corner
    animate(y, p.y, { duration: 0.2 })
  }

  // The handle both drags and minimises: a press that barely moved counts as a click
  const onHandleDown = (e: React.PointerEvent) => {
    pressAt.current = { x: e.clientX, y: e.clientY }
    dragControls.start(e)
  }
  const onHandleUp = (e: React.PointerEvent) => {
    const p = pressAt.current
    pressAt.current = null
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) <= 4) minimise()
  }

  // ---- No instructions: hovering the tools shows what they do ----
  // Pen, with an empty page → a scribble draws itself. Eraser, with a drawing → it rubs some out.
  const demoRunning = useRef(false)

  const playStroke = (kind: Tool, pts: number[]) => {
    if (demoRunning.current || pts.length < 4) return
    demoRunning.current = true
    const idx = linesRef.current.length
    setLines((prev) => [...prev, { tool: kind, points: pts.slice(0, 2) }])
    let n = 2
    const step = () => {
      n = Math.min(n + 6, pts.length) // 3 points per frame
      setLines((prev) => {
        if (!prev[idx]) return prev // cleared meanwhile
        const next = prev.slice()
        next[idx] = { ...prev[idx], points: pts.slice(0, n) }
        return next
      })
      if (n < pts.length && linesRef.current[idx]) requestAnimationFrame(step)
      else {
        demoRunning.current = false
        requestAnimationFrame(() => save(linesRef.current))
      }
    }
    requestAnimationFrame(step)
  }

  // A wandering, curvy line starting somewhere around the toolbar
  const scribble = () => {
    const r = toolbarRef.current?.getBoundingClientRect()
    const W = window.innerWidth
    const H = window.innerHeight
    const m = 24
    const clampX = (v: number) => Math.min(Math.max(v, m), W - m)
    const clampY = (v: number) => Math.min(Math.max(v, m), H - m)
    let px = clampX((r ? r.left + r.width / 2 : W / 2) + (Math.random() - 0.5) * 360)
    let py = clampY((r ? r.top + r.height / 2 : H / 2) + (Math.random() - 0.5) * 360)
    let a = Math.random() * Math.PI * 2
    let turn = 0
    const pts: number[] = [px, py]
    for (let k = 0; k < 110; k++) {
      turn = (turn + (Math.random() - 0.5) * 0.3) * 0.9
      a += turn
      px += Math.cos(a) * 7
      py += Math.sin(a) * 7
      if (px <= m || px >= W - m) a = Math.PI - a // bounce off the edges
      if (py <= m || py >= H - m) a = -a
      px = clampX(px)
      py = clampY(py)
      pts.push(px, py)
    }
    return pts
  }

  // A rough rub along part of one of the existing strokes
  const rub = () => {
    const strokes = linesRef.current.filter((l) => l.tool === "pen" && l.points.length >= 4)
    if (!strokes.length) return []
    const src = strokes[Math.floor(Math.random() * strokes.length)].points
    const start = Math.floor((Math.random() * Math.max(0, src.length - 80)) / 2) * 2
    const part = src.slice(start, start + 80)
    return part.map((v) => v + (Math.random() - 0.5) * 14)
  }

  const onPenHover = () => {
    if (linesRef.current.length === 0) playStroke("pen", scribble())
  }
  const onEraserHover = () => {
    if (linesRef.current.some((l) => l.tool === "pen")) playStroke("eraser", rub())
  }

  const toggle = (t: Tool) => setTool((cur) => (cur === t ? null : t))

  const clearAll = () => {
    setLines([])
    save([])
  }

  const cell = (active: boolean) =>
    `flex h-line1 w-line1 items-center justify-center border-r border-primary text-[18px] last:border-r-0 duration-300 sm:h-line1-sm sm:w-line1-sm sm:text-[22px] ${
      active ? "bg-primary" : "bg-tertiary hover:bg-secondary"
    }`

  return (
    <>
      {/* Drawing layer — on top of everything, click-through unless a tool is selected */}
      <div
        className={`fixed inset-0 z-[50] ${tool ? "pointer-events-auto" : "pointer-events-none"}`}
        style={{ touchAction: tool ? "none" : "auto", cursor: tool === "pen" ? "crosshair" : tool === "eraser" ? "cell" : undefined }}
      >
        <Stage
          width={size.w}
          height={size.h}
          listening={!!tool}
          onMouseDown={startStroke}
          onMousemove={continueStroke}
          onMouseup={endStroke}
          onMouseLeave={endStroke}
          onTouchStart={startStroke}
          onTouchMove={continueStroke}
          onTouchEnd={endStroke}
        >
          <Layer>
            {lines.map((line, i) => (
              <Line
                key={i}
                points={line.points}
                stroke={primaryColor}
                strokeWidth={line.tool === "eraser" ? ERASER_WIDTH : PEN_WIDTH}
                tension={0.5}
                lineCap="round"
                lineJoin="round"
                globalCompositeOperation={line.tool === "eraser" ? "destination-out" : "source-over"}
              />
            ))}
          </Layer>
        </Stage>
      </div>

      {/* Drop target: the corner square under the pointer darkens while dragging */}
      {hoverCorner && hoverCorner !== dock && (
        <div
          aria-hidden
          className="pointer-events-none fixed z-[55] bg-primary opacity-30 duration-150"
          style={dropHighlightStyle(hoverCorner)}
        />
      )}

      {dock ? (
        // Minimised: a pen in the corner square. Drag it out (or click) to open the tools again.
          <motion.div
            drag
            dragMomentum={false}
            onDrag={(e) => setHoverCorner(cornerUnder(e))}
            onDragEnd={onDockedDragEnd}
            onTap={() => restore(false)}
            role="button"
            aria-label="Open drawing tools"
            style={{ x, y, width: L - 2, height: L - 2 }}
            className="pointer-events-auto fixed left-0 top-0 z-[60] flex cursor-grab touch-none select-none items-center justify-center text-[18px] hover:bg-secondary active:cursor-grabbing sm:text-[24px]"
          >
            🖋️
          </motion.div>
      ) : (
        // Floating toolbar — drag it by the ⋮⋮ handle, click the handle to tuck it into the nearest corner
        <motion.div
          ref={toolbarRef}
          drag
          dragControls={dragControls}
          dragListener={false}
          dragMomentum={false}
          onDrag={onToolbarDrag}
          onDragEnd={onToolbarDragEnd}
          style={{ x, y }}
          className="pointer-events-auto fixed left-0 top-0 z-[60] flex border border-primary bg-tertiary"
        >
            <div
              role="button"
              aria-label="Minimise drawing tools"
              onPointerDown={onHandleDown}
              onPointerUp={onHandleUp}
              className="body3 flex h-line1 w-line1 cursor-grab touch-none select-none items-center justify-center border-r border-primary !text-primary hover:bg-secondary active:cursor-grabbing sm:h-line1-sm sm:w-line1-sm"
            >
              ⋮⋮
            </div>
            <button type="button" aria-label="Pen" aria-pressed={tool === "pen"} onClick={() => toggle("pen")} onMouseEnter={onPenHover} className={cell(tool === "pen")}>
              🖋️
            </button>
            <button type="button" aria-label="Eraser" aria-pressed={tool === "eraser"} onClick={() => toggle("eraser")} onMouseEnter={onEraserHover} className={cell(tool === "eraser")}>
              🧽
            </button>
            <button type="button" aria-label="Clear drawing" onClick={clearAll} className={cell(false)}>
              🗑️
            </button>
        </motion.div>
      )}
    </>
  )
}

export default FreeDrawing
