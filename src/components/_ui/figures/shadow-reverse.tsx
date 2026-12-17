"use client"

import React, { useRef, useState } from "react"

// Interactive version of the "shadow -> shape" ray diagram (Shadow --> Shape, Computer Graphics).
// Same scene as fig_reverse in the slides: a shadow S on the wall, and a block P that can sit at
// any height h on the light ray. Move the pointer up and down (or drag the block on a phone).
// No background, so the ruled lines show through.

const WOOD = "#b07c3c"
const DARK = "#4a4a3a"
const GOLD = "#c89000"

type P2 = [number, number]

const W = 700
const H = 500
const ZW = -0.42 // the wall
const S: P2 = [-0.55, ZW]
const U: P2 = [0.8, 0.6] // toward the light
const H_MIN = 0.06
const H_MAX = 0.9

const clamp = (v: number) => Math.max(H_MIN, Math.min(H_MAX, v))
const at = (k: number): P2 => [S[0] + (k / U[1]) * U[0], ZW + k]

// diagram units -> svg units, with a slight wobble so lines look drawn by hand
const sx = (x: number) => W / 2 + (W / 2) * x
const sy = (y: number) => H / 2 - (W / 2) * y
const wobble = (x: number, y: number): P2 => [
  x + 1.3 * Math.sin(x / 34 + y / 47) + 0.6 * Math.sin(y / 23 - x / 61),
  y + 1.3 * Math.sin(y / 37 - x / 43) + 0.6 * Math.sin(x / 26 + y / 59),
]

const path = (pts: P2[], close = false) => {
  const all = close ? [...pts, pts[0]] : pts
  const out: string[] = []
  for (let i = 0; i < all.length - 1; i++) {
    const a: P2 = [sx(all[i][0]), sy(all[i][1])]
    const b: P2 = [sx(all[i + 1][0]), sy(all[i + 1][1])]
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 10))
    for (let j = i === 0 ? 0 : 1; j <= n; j++) {
      const p = wobble(a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n)
      out.push(`${p[0].toFixed(1)} ${p[1].toFixed(1)}`)
    }
  }
  return `M${out.join("L")}${close ? "Z" : ""}`
}
const rect = (a: P2, b: P2) => path([a, [b[0], a[1]], b, [a[0], b[1]]], true)
const square = (p: P2, r: number) => rect([p[0] - r, p[1] - r], [p[0] + r, p[1] + r])

const Label: React.FC<{ p: P2; fill?: string; children: React.ReactNode }> = ({ p, fill = "#000", children }) => (
  <text x={sx(p[0])} y={sy(p[1])} fill={fill} fontSize={25} textAnchor="middle" dominantBaseline="central">
    {children}
  </text>
)

export const ShadowReverse: React.FC<{ label?: string }> = ({ label }) => {
  const ref = useRef<SVGSVGElement>(null)
  const [h, setH] = useState(0.45)

  const follow = (e: React.PointerEvent) => {
    const m = ref.current?.getScreenCTM()
    if (!m) return
    const y = (e.clientY - m.f) / m.d
    setH(clamp((H / 2 - y) / (W / 2) - ZW))
  }
  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = { ArrowUp: 0.03, ArrowRight: 0.03, ArrowDown: -0.03, ArrowLeft: -0.03 }[e.key]
    if (!step) return
    e.preventDefault()
    setH((v) => clamp(v + step))
  }

  const P = at(h)
  const tip = at(0.9)
  // arrow head: two strokes back from the tip, either side of the ray
  const head = [0.6, -0.6].map((a): P2 => {
    const r = 0.11
    return [tip[0] + r * (U[0] * Math.cos(a) - U[1] * Math.sin(a)), tip[1] + r * (U[0] * Math.sin(a) + U[1] * Math.cos(a))]
  })

  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMinYMid meet"
      onPointerMove={(e) => e.pointerType === "mouse" && follow(e)}
      className="relative z-1 block h-[calc(var(--h-line2)*10)] max-w-full select-none sm:h-[calc(var(--h-line2-sm)*10)]"
      style={{ aspectRatio: `${W} / ${H}`, fontFamily: "inherit" }}
    >
      {/* catches the pointer everywhere in the figure */}
      <rect width={W} height={H} fill="transparent" />

      <path d={rect([-0.95, ZW - 0.06], [0.95, ZW])} fill="#bfbfbf" fillOpacity={0.55} />
      <path d={rect([S[0] - 0.06, ZW - 0.02], [S[0] + 0.06, ZW + 0.012])} fill={DARK} />

      <path d={path([at(1.05), S])} stroke={GOLD} strokeWidth={3.5} fill="none" />
      <path d={path([at(1.05), tip])} stroke={GOLD} strokeWidth={8.5} strokeLinecap="round" fill="none" />
      <path
        d={path([head[0], tip, head[1]])}
        stroke={GOLD}
        strokeWidth={8.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <Label p={[at(1)[0] + 0.07, at(1)[1] - 0.02]} fill={GOLD}>L</Label>

      {[0.18, 0.42, 0.66].map((k) => (
        <path key={k} d={square(at(k), 0.05)} fill={WOOD} fillOpacity={0.22} />
      ))}

      <path d={path([P, [P[0], ZW]])} stroke="#808080" strokeWidth={2} fill="none" />
      <g
        role="slider"
        tabIndex={0}
        aria-label={label || "Height of the block above the wall"}
        aria-orientation="vertical"
        aria-valuemin={H_MIN}
        aria-valuemax={H_MAX}
        aria-valuenow={Number(h.toFixed(2))}
        onKeyDown={onKeyDown}
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && follow(e)}
        className="cursor-ns-resize touch-none outline-none [&:focus-visible>path]:stroke-black"
      >
        {/* larger than the block, so it is easy to grab with a finger */}
        <circle cx={sx(P[0])} cy={sy(P[1])} r={46} fill="transparent" />
        <path d={square(P, 0.06)} fill={WOOD} strokeWidth={2} />
      </g>

      <Label p={[P[0] + 0.05, ZW + h / 2]}>h</Label>
      <Label p={[P[0] + 0.12, P[1]]}>P</Label>
      <Label p={[S[0], ZW - 0.13]}>S</Label>
      <Label p={[0, -0.65]}>{`h = ${h.toFixed(2)}\u00a0\u00a0\u00a0\u00a0Px = ${P[0].toFixed(2)}`}</Label>
    </svg>
  )
}
