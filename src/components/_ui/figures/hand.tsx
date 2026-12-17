import React from "react"

// Shared helpers for the hand-drawn figures of Shadow --> Shape.
// Figures have no background (the ruled lines show through) and use the site font.

export const WOOD = "#b07c3c"
export const DARK = "#4a4a3a"
export const GOLD = "#c89000"
export const BLUE = "#2070ff"

export type P2 = [number, number]

export const W = 700
export const H = 500

// slides' diagram units (x: -1..1, y up) -> svg units
export const sx = (x: number) => W / 2 + (W / 2) * x
export const sy = (y: number) => H / 2 - (W / 2) * y
export const px = (p: P2): P2 => [sx(p[0]), sy(p[1])]

// a slow wobble so straight lines look drawn by hand
const wobble = (x: number, y: number): P2 => [
  x + 1.3 * Math.sin(x / 34 + y / 47) + 0.6 * Math.sin(y / 23 - x / 61),
  y + 1.3 * Math.sin(y / 37 - x / 43) + 0.6 * Math.sin(x / 26 + y / 59),
]

/** Wobbly line through points given in svg units. */
export const draw = (pts: P2[], close = false) => {
  const all = close ? [...pts, pts[0]] : pts
  const out: string[] = []
  for (let i = 0; i < all.length - 1; i++) {
    const [a, b] = [all[i], all[i + 1]]
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 10))
    for (let j = i === 0 ? 0 : 1; j <= n; j++) {
      const p = wobble(a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n)
      out.push(`${p[0].toFixed(1)} ${p[1].toFixed(1)}`)
    }
  }
  return `M${out.join("L")}${close ? "Z" : ""}`
}

/** Same, with points in the slides' units. */
export const path = (pts: P2[], close = false) => draw(pts.map(px), close)
export const rect = (a: P2, b: P2) => path([a, [b[0], a[1]], b, [a[0], b[1]]], true)
export const square = (p: P2, r: number) => rect([p[0] - r, p[1] - r], [p[0] + r, p[1] + r])

/** Arrow between two points in svg units. */
export const Arrow: React.FC<{ from: P2; to: P2; color: string; width?: number; head?: number; dash?: string }> = ({
  from,
  to,
  color,
  width = 6,
  head = 26,
  dash,
}) => {
  const a = Math.atan2(from[1] - to[1], from[0] - to[0])
  const wing = (d: number): P2 => [to[0] + head * Math.cos(a + d), to[1] + head * Math.sin(a + d)]
  const s = { stroke: color, strokeWidth: width, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" }
  return (
    <>
      <path d={draw([from, to])} {...s} strokeDasharray={dash} />
      <path d={draw([wing(0.65), to, wing(-0.65)])} {...s} />
    </>
  )
}

export const Text: React.FC<{
  x: number
  y: number
  fill?: string
  size?: number
  anchor?: "start" | "middle" | "end"
  bold?: boolean
  children: React.ReactNode
}> = ({ x, y, fill = "#000", size = 25, anchor = "middle", bold, children }) => (
  <text x={x} y={y} fill={fill} fontSize={size} fontWeight={bold ? 700 : 400} textAnchor={anchor} dominantBaseline="central">
    {children}
  </text>
)

/** Label at a point in the slides' units. */
export const Label: React.FC<{ p: P2; fill?: string; children: React.ReactNode }> = ({ p, ...rest }) => (
  <Text x={sx(p[0])} y={sy(p[1])} {...rest} />
)

/** Ten ruled lines tall, like the other images in the blog. */
export const Figure = React.forwardRef<SVGSVGElement, React.SVGProps<SVGSVGElement>>(function Figure(
  { className = "", style, children, ...rest },
  ref
) {
  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMinYMid meet"
      className={`relative z-1 block h-[calc(var(--h-line2)*10)] max-w-full select-none sm:h-[calc(var(--h-line2-sm)*10)] ${className}`}
      style={{ aspectRatio: `${W} / ${H}`, fontFamily: "inherit", ...style }}
      {...rest}
    >
      {children}
    </svg>
  )
})

/** Pointer position in the slides' units. */
export const pointerAt = (svg: SVGSVGElement | null, e: React.PointerEvent): P2 | null => {
  const m = svg?.getScreenCTM()
  if (!m) return null
  return [((e.clientX - m.e) / m.a - W / 2) / (W / 2), (H / 2 - (e.clientY - m.f) / m.d) / (W / 2)]
}

/** A draggable, keyboard-operable part of a figure (hover with a mouse is handled by the figure itself). */
export const Handle: React.FC<{
  at: P2
  label: string
  value: number
  min: number
  max: number
  step: number
  onStep: (d: number) => void
  onDrag: (e: React.PointerEvent) => void
  cursor: string
  children: React.ReactNode
}> = ({ at, label, value, min, max, step, onStep, onDrag, cursor, children }) => (
  <g
    role="slider"
    tabIndex={0}
    aria-label={label}
    aria-valuemin={min}
    aria-valuemax={max}
    aria-valuenow={Number(value.toFixed(2))}
    onKeyDown={(e) => {
      const d = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step }[e.key]
      if (!d) return
      e.preventDefault()
      onStep(d)
    }}
    onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
    onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && onDrag(e)}
    className={`${cursor} touch-none outline-none [&:focus-visible>circle]:stroke-black`}
  >
    {/* larger than the drawing, so it is easy to grab with a finger */}
    <circle cx={at[0]} cy={at[1]} r={46} fill="transparent" strokeWidth={1.5} strokeDasharray="4 4" />
    {children}
  </g>
)
