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
// The toolbar is a vertical column that floats and can be dragged anywhere by its ⋮⋮ box; clicking
// ⋮⋮ tucks it into the nearest free corner square. In a corner, hovering unfolds the tools in place,
// clicking ⋮⋮ brings it out, and dragging ⋮⋮ out leaves it wherever you let go.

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
  const toolbarRef = useRef<HTMLDivElement>(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const dragControls = useDragControls()
  const L = size.w >= 640 ? 48 : 36 // ruled-line size (matches Tailwind's sm breakpoint)

  // A vertical column of 3 tool boxes, each one ruled line square; the pen box (with a small ⋮⋮) is the grip
  const TOOLBAR_W = L + 2
  const TOOLBAR_H = L * 3 + 2
  const [hovering, setHovering] = useState(false) // docked: hover unfolds the tools in place
  const ox = useMotionValue(0) // docked: drag offset from the corner
  const oy = useMotionValue(0)
  const dockDrag = useDragControls()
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

  // Out of the corner: a click on ⋮⋮ puts it just beside the corner; a drag leaves it where it was dropped
  const restore = (dropped: boolean) => {
    if (!dock) return
    const p = cornerPos(dock)
    if (dropped) {
      x.set(p.x + ox.get())
      y.set(p.y + oy.get())
    } else {
      x.set(dock === "tr" ? size.w - L - 8 - TOOLBAR_W : L + 8)
      y.set(dock === "bl" ? size.h - L - 8 - TOOLBAR_H : L + 8)
    }
    ox.set(0)
    oy.set(0)
    setHovering(false)
    setDock(null)
    saveDock(null)
    clampToWindow()
  }

  const onDockedDragEnd = (e: MouseEvent | TouchEvent | PointerEvent) => {
    if (!dock) return
    const over = cornerUnder(e)
    if (over && over !== dock) {
      ox.set(0)
      oy.set(0)
      return dockTo(over) // moved to another corner
    }
    setHoverCorner(null)
    if (Math.hypot(ox.get(), oy.get()) > L) return restore(true) // dragged out → stays where you let go
    animate(ox, 0, { duration: 0.2 }) // not far enough → back into the corner
    animate(oy, 0, { duration: 0.2 })
  }

  // ---- Dragging: any box moves the toolbar; a plain click still uses the tool ----
  // The pen box carries the small ⋮⋮. Its small ⋮⋮ tucks the toolbar
  // into the nearest free corner — or, in a corner, brings it back out.
  // On phones the left-edge corners are tap-only: a drag starting at the left edge is the
  // browser's swipe-back gesture on iPhone, which a page can't switch off.
  const gripPress = useRef<{ x: number; y: number } | null>(null)
  const gripMoved = useRef(false)
  const onGripDown = (e: React.PointerEvent) => {
    gripPress.current = { x: e.clientX, y: e.clientY }
    gripMoved.current = false
    if (dock) {
      if (!(e.pointerType === "touch" && dock !== "tr")) dockDrag.start(e)
    } else {
      dragControls.start(e)
    }
  }
  const onGripUp = (e: React.PointerEvent) => {
    const p = gripPress.current
    gripPress.current = null
    gripMoved.current = !p || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 4
  }
  const onPenClick = () => {
    if (!gripMoved.current) toggle("pen")
  }
  const onDotsClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (gripMoved.current) return
    if (dock) restore(false)
    else minimise()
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
    `flex h-line1 w-line1 items-center justify-center border-b border-primary text-[18px] last:border-b-0 duration-300 sm:h-line1-sm sm:w-line1-sm sm:text-[22px] ${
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
        // Tucked into a corner: the pen box (with its little ⋮⋮) sits in the corner square.
        // Hover unfolds the eraser and bin in place along the side bar — downwards from a top corner,
        // upwards from the bottom one — and they stay open while a tool is on.
        <motion.div
          key="docked" // separate element from the floating one, so their positions don't mix
          ref={toolbarRef}
          data-no-reveal
          drag
          dragControls={dockDrag}
          dragListener={false}
          dragMomentum={false}
          onDrag={(e) => setHoverCorner(cornerUnder(e))}
          onDragEnd={onDockedDragEnd}
          onMouseEnter={() => setHovering(true)}
          onMouseLeave={() => setHovering(false)}
          style={{ left: cornerPos(dock).x, top: cornerPos(dock).y, x: ox, y: oy }}
          className="pointer-events-auto fixed z-[60]"
        >
          <div
              role="button"
              tabIndex={0}
              aria-label="Pen"
              aria-pressed={tool === "pen"}
              onPointerDown={onGripDown}
              onPointerUp={onGripUp}
              onClick={onPenClick}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), toggle("pen"))}
              onMouseEnter={onPenHover}
              style={{ width: L - 2, height: L - 2 }}
              className={`relative !border-0 cursor-grab touch-none select-none active:cursor-grabbing ${cell(tool === "pen")}`}
            >
              <span
                role="button"
                aria-label={dock ? "Bring out the drawing tools" : "Tuck the drawing tools into a corner"}
                onClick={onDotsClick}
                className={`absolute left-0 top-0 z-[1] flex h-4 w-4 cursor-pointer items-center justify-center text-[10px] leading-none opacity-70 hover:opacity-100 ${tool === "pen" ? "!text-tertiary" : "!text-primary"}`}
              >
                ⋮⋮
              </span>
              🖋️
            </div>
          {(hovering || tool) && (
            <div className={`absolute -left-px flex flex-col border border-primary bg-tertiary ${dock === "bl" ? "bottom-full" : "top-full"}`}>
            <button type="button" aria-label="Eraser" aria-pressed={tool === "eraser"} onPointerDown={onGripDown} onPointerUp={onGripUp} onClick={() => !gripMoved.current && toggle("eraser")} onMouseEnter={onEraserHover} className={`cursor-grab touch-none active:cursor-grabbing ${cell(tool === "eraser")}`}>
              🧽
            </button>
            <button type="button" aria-label="Clear drawing" onPointerDown={onGripDown} onPointerUp={onGripUp} onClick={() => !gripMoved.current && clearAll()} className={`cursor-grab touch-none active:cursor-grabbing ${cell(false)}`}>
              🗑️
            </button>
            </div>
          )}
        </motion.div>
      ) : (
        // Floating: a column whose pen box is the grip — drag it anywhere; its little ⋮⋮ tucks it into the nearest corner
        <motion.div
          key="floating"
          ref={toolbarRef}
          data-no-reveal
          drag
          dragControls={dragControls}
          dragListener={false}
          dragMomentum={false}
          onDrag={onToolbarDrag}
          onDragEnd={onToolbarDragEnd}
          style={{ x, y }}
          className="pointer-events-auto fixed left-0 top-0 z-[60] flex flex-col border border-primary bg-tertiary"
        >
            <div
              role="button"
              tabIndex={0}
              aria-label="Pen"
              aria-pressed={tool === "pen"}
              onPointerDown={onGripDown}
              onPointerUp={onGripUp}
              onClick={onPenClick}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), toggle("pen"))}
              onMouseEnter={onPenHover}
              className={`relative cursor-grab touch-none select-none active:cursor-grabbing ${cell(tool === "pen")}`}
            >
              <span
                role="button"
                aria-label={dock ? "Bring out the drawing tools" : "Tuck the drawing tools into a corner"}
                onClick={onDotsClick}
                className={`absolute left-0 top-0 z-[1] flex h-4 w-4 cursor-pointer items-center justify-center text-[10px] leading-none opacity-70 hover:opacity-100 ${tool === "pen" ? "!text-tertiary" : "!text-primary"}`}
              >
                ⋮⋮
              </span>
              🖋️
            </div>
            <button type="button" aria-label="Eraser" aria-pressed={tool === "eraser"} onPointerDown={onGripDown} onPointerUp={onGripUp} onClick={() => !gripMoved.current && toggle("eraser")} onMouseEnter={onEraserHover} className={`cursor-grab touch-none active:cursor-grabbing ${cell(tool === "eraser")}`}>
              🧽
            </button>
            <button type="button" aria-label="Clear drawing" onPointerDown={onGripDown} onPointerUp={onGripUp} onClick={() => !gripMoved.current && clearAll()} className={`cursor-grab touch-none active:cursor-grabbing ${cell(false)}`}>
              🗑️
            </button>
        </motion.div>
      )}
    </>
  )
}

export default FreeDrawing
