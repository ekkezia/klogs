"use client"

import React, { useRef, useState } from "react"
import { Arrow, BLUE, DARK, Figure, GOLD, H, Handle, Label, P2, W, path, pointerAt, px, rect, sx, sy } from "./hand"

// "Step 1. Forward" (fig_forward in the slides): follow the light L from the point P until it hits
// the wall at S. Move the pointer left and right, or drag the arrow, to turn the light.

const ZW = -0.42 // the wall
const P: P2 = [0.15, 0.12]
const MIN = 0.6
const MAX = 2.2

const clamp = (v: number) => Math.max(MIN, Math.min(MAX, v))

export const ShadowForward: React.FC<{ label?: string }> = ({ label }) => {
  const ref = useRef<SVGSVGElement>(null)
  const [angle, setAngle] = useState(0.8)
  const follow = (e: React.PointerEvent) => {
    const p = pointerAt(ref.current, e)
    if (p) setAngle(clamp(Math.PI / 2 - 1.2 * p[0] - 0.1))
  }

  const L: P2 = [-Math.cos(angle), -Math.sin(angle)] // direction the light travels
  const t = (ZW - P[1]) / L[1]
  const S: P2 = [P[0] + t * L[0], ZW]
  const ray = (k: number): P2 => [P[0] - k * L[0], P[1] - k * L[1]]

  return (
    <Figure ref={ref} onPointerMove={(e) => e.pointerType === "mouse" && follow(e)}>
      <rect width={W} height={H} fill="transparent" />
      <path d={rect([-0.95, ZW - 0.06], [0.95, ZW])} fill="#bfbfbf" fillOpacity={0.55} />
      <Label p={[0.7, ZW - 0.13]}>{"wall  z = zw"}</Label>

      <path d={path([ray(0.5), S])} stroke={GOLD} strokeWidth={3.5} fill="none" />
      <Handle
        at={px(ray(0.4))}
        label={label || "Direction of the light"}
        value={angle}
        min={MIN}
        max={MAX}
        step={-0.06}
        onStep={(d) => setAngle((v) => clamp(v + d))}
        onDrag={follow}
        cursor="cursor-ew-resize"
      >
        <Arrow from={px(ray(0.5))} to={px(ray(0.25))} color={GOLD} width={8.5} head={36} />
      </Handle>
      <Label p={[ray(0.42)[0] + 0.09, ray(0.42)[1] - 0.02]} fill={GOLD}>L</Label>

      <path d={path([P, [P[0], ZW]])} stroke="#808080" strokeWidth={2} fill="none" />
      <circle cx={sx(P[0])} cy={sy(P[1])} r={10.5} fill={BLUE} />
      <Label p={[P[0] + 0.09, P[1]]} fill={BLUE}>P</Label>
      <circle cx={sx(S[0])} cy={sy(S[1])} r={10.5} fill={DARK} />
      <Label p={[S[0] - (S[0] < P[0] ? 0.05 : -0.05), ZW + 0.09]} fill={DARK}>S</Label>

      <Label p={[0, -0.65]}>{`t = ${t.toFixed(2)}\u00a0\u00a0\u00a0\u00a0Sx = ${S[0].toFixed(2)}`}</Label>
    </Figure>
  )
}
