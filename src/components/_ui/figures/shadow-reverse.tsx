"use client"

import React, { useRef, useState } from "react"
import { Arrow, DARK, Figure, GOLD, H, Handle, Label, P2, W, WOOD, path, pointerAt, px, rect, square } from "./hand"

// "Step 3. Reverse" (fig_reverse in the slides): a shadow S on the wall, and a block P that can sit
// at any height h on the light ray. Move the pointer up and down, or drag the block.

const ZW = -0.42 // the wall
const S: P2 = [-0.55, ZW]
const U: P2 = [0.8, 0.6] // toward the light
const MIN = 0.06
const MAX = 0.9

const clamp = (v: number) => Math.max(MIN, Math.min(MAX, v))
const at = (k: number): P2 => [S[0] + (k / U[1]) * U[0], ZW + k]

export const ShadowReverse: React.FC<{ label?: string }> = ({ label }) => {
  const ref = useRef<SVGSVGElement>(null)
  const [h, setH] = useState(0.45)
  const follow = (e: React.PointerEvent) => {
    const p = pointerAt(ref.current, e)
    if (p) setH(clamp(p[1] - ZW))
  }
  const P = at(h)

  return (
    <Figure ref={ref} onPointerMove={(e) => e.pointerType === "mouse" && follow(e)}>
      <rect width={W} height={H} fill="transparent" />
      <path d={rect([-0.95, ZW - 0.06], [0.95, ZW])} fill="#bfbfbf" fillOpacity={0.55} />
      <path d={rect([S[0] - 0.06, ZW - 0.02], [S[0] + 0.06, ZW + 0.012])} fill={DARK} />

      <path d={path([at(1.05), S])} stroke={GOLD} strokeWidth={3.5} fill="none" />
      <Arrow from={px(at(1.05))} to={px(at(0.9))} color={GOLD} width={8.5} head={36} />
      <Label p={[at(1)[0] + 0.08, at(1)[1] - 0.03]} fill={GOLD}>L</Label>

      {[0.18, 0.42, 0.66].map((k) => (
        <path key={k} d={square(at(k), 0.05)} fill={WOOD} fillOpacity={0.22} />
      ))}

      <path d={path([P, [P[0], ZW]])} stroke="#808080" strokeWidth={2} fill="none" />
      <Handle
        at={px(P)}
        label={label || "Height of the block above the wall"}
        value={h}
        min={MIN}
        max={MAX}
        step={0.03}
        onStep={(d) => setH((v) => clamp(v + d))}
        onDrag={follow}
        cursor="cursor-ns-resize"
      >
        <path d={square(P, 0.06)} fill={WOOD} />
      </Handle>

      <Label p={[P[0] + 0.05, ZW + h / 2]}>h</Label>
      <Label p={[P[0] + 0.12, P[1]]}>P</Label>
      <Label p={[S[0], ZW - 0.13]}>S</Label>
      <Label p={[0, -0.65]}>{`h = ${h.toFixed(2)}\u00a0\u00a0\u00a0\u00a0Px = ${P[0].toFixed(2)}`}</Label>
    </Figure>
  )
}
