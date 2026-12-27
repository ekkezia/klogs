"use client"

import React, { useEffect, useRef, useState } from "react"

// Circles its content with a hand-drawn marker stroke while the surrounding card (the nearest
// `.group`) is hovered or focused with the keyboard — a new random loop every time, like circling
// something in a notebook. Mouse only: a touch opens the card straight away.

const rnd = (a: number, b: number) => a + Math.random() * (b - a)

// A slightly wobbly, tilted oval that overshoots its own start, as an SVG path
const loop = (cx: number, cy: number, rx: number, ry: number) => {
  const N = 34
  const start = rnd(-2.7, -1.9)
  const turn = Math.PI * 2 + rnd(0.25, 0.7)
  const grow = rnd(-0.02, 0.05)
  const tilt = rnd(-0.025, 0.025)
  const [a, b] = [rnd(0, 6.3), rnd(0, 6.3)]
  const SQUARE = 0.8 // below 1 = a bit boxier than an ellipse, so it clears the first and last letters
  const at = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), SQUARE)
  const pts = Array.from({ length: N + 1 }, (_, i) => {
    const u = i / N
    const t = start + turn * u
    const x = at(Math.cos(t)) * rx * (1 + grow * u) + Math.sin(t * 2 + a) * 1.6
    const y = at(Math.sin(t)) * ry * (1 + grow * u) + Math.sin(t * 3 + b) * 1.1
    return [cx + x - y * tilt, cy + y + x * tilt]
  })
  // Smooth curve through the points (Catmull-Rom → Bézier)
  let d = `M${pts[0].map((v) => v.toFixed(1))}`
  for (let i = 0; i < N; i++) {
    const [p0, p1, p2, p3] = [pts[i - 1] ?? pts[i], pts[i], pts[i + 1], pts[i + 2] ?? pts[i + 1]]
    const c = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]]
    d += `C${c.map((v) => v.toFixed(1)).join(" ")}`
  }
  return d
}

const PenCircle: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const ref = useRef<HTMLSpanElement>(null)
  const [paths, setPaths] = useState<string[]>([])

  useEffect(() => {
    const el = ref.current
    const card = el?.closest(".group")
    if (!el || !card) return
    let raf = 0
    const draw = () => {
      cancelAnimationFrame(raf)
      // next frame: the category names opening on hover can make the title narrower
      raf = requestAnimationFrame(() => {
        const { offsetWidth: w, offsetHeight: h } = el
        const once = () => loop(w / 2, h / 2, w / 2 + 6, h / 2 + 2)
        setPaths(Math.random() < 0.5 ? [once()] : [once(), once()]) // sometimes go round twice
      })
    }
    const clear = () => {
      cancelAnimationFrame(raf)
      setPaths([])
    }
    const onEnter = (e: Event) => (e as PointerEvent).pointerType !== "touch" && draw()
    const onFocus = () => card.matches(":focus-visible") && draw()
    card.addEventListener("pointerenter", onEnter)
    card.addEventListener("pointerleave", clear)
    card.addEventListener("focus", onFocus)
    card.addEventListener("blur", clear)
    return () => {
      cancelAnimationFrame(raf)
      card.removeEventListener("pointerenter", onEnter)
      card.removeEventListener("pointerleave", clear)
      card.removeEventListener("focus", onFocus)
      card.removeEventListener("blur", clear)
    }
  }, [])

  return (
    <span ref={ref} className="relative block w-fit max-w-full">
      {children}
      <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full overflow-visible mix-blend-multiply">
        {paths.map((d, i) => (
          <path key={d} d={d} pathLength={1} className="pen-stroke" style={{ animationDelay: `${i * 260}ms` }} />
        ))}
      </svg>
    </span>
  )
}

export default PenCircle
