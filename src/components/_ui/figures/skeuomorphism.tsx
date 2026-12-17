import React from "react"
import { Arrow, BLUE, DARK, Figure, GOLD, P2, Text, draw } from "./hand"

// Skeuomorphism and its reverse, drawn along z: the viewer's side is lower left, the screen stands in
// the middle, and the virtual world recedes behind it to the upper right. Solid = real, blue = virtual.

// x: along the screen, y: up, z: into the screen
const O: P2 = [318, 288]
const at = (x: number, y: number, z: number): P2 => [O[0] + 0.62 * x + 0.8 * z, O[1] + 0.3 * x - y - 0.36 * z]
const plane = (z: number): P2[] => [at(-125, 92, z), at(125, 92, z), at(125, -92, z), at(-125, -92, z)]
const DEPTH = 262
const ANGLE = (Math.atan2(-0.36, 0.8) * 180) / Math.PI // direction of z on the page

/** Everything behind the screen: the dashed virtual room. */
const Room = () => {
  const [front, back] = [plane(0), plane(DEPTH)]
  return (
    <g stroke={BLUE} strokeOpacity={0.5} strokeWidth={2} strokeDasharray="5 7" fill="none">
      <path d={draw(back, true)} />
      {front.map((p, i) => (
        <path key={i} d={draw([p, back[i]])} />
      ))}
    </g>
  )
}
const Screen = () => (
  <path d={draw(plane(0), true)} fill={BLUE} fillOpacity={0.1} stroke={DARK} strokeWidth={7} strokeLinejoin="round" />
)

const Light: React.FC<{ p: P2; virtual?: boolean }> = ({ p: [x, y], virtual }) => {
  const c = virtual ? BLUE : GOLD
  return (
    <g stroke={c} strokeWidth={4} strokeLinecap="round">
      <circle cx={x} cy={y} r={18} fill={virtual ? "none" : c} />
      {Array.from({ length: 8 }, (_, k) => {
        const [a, b] = [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)]
        return <path key={k} d={draw([[x + 27 * a, y + 27 * b], [x + 40 * a, y + 40 * b]])} fill="none" />
      })}
    </g>
  )
}

/** A torch pointing along +x before it is turned. */
const Torch: React.FC<{ p: P2; turn: number; virtual?: boolean }> = ({ p, turn, virtual }) => {
  const body = virtual ? { fill: "none", stroke: BLUE } : { fill: DARK, stroke: DARK }
  return (
    <g transform={`translate(${p[0]} ${p[1]}) rotate(${turn.toFixed(1)})`} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round">
      <path d={draw([[-58, -13], [8, -13], [8, 13], [-58, 13]], true)} {...body} />
      <path d={draw([[8, -13], [30, -25], [42, -25], [42, 25], [30, 25], [8, 13]], true)} {...body} />
      <path d={draw([[-32, -4], [-16, -4]])} stroke={virtual ? BLUE : GOLD} fill="none" />
      {[-0.42, 0, 0.42].map((a) => (
        <path
          key={a}
          d={draw([[54, 30 * a], [76 * Math.cos(a), 76 * Math.sin(a)]])}
          stroke={virtual ? BLUE : GOLD}
          fill="none"
        />
      ))}
    </g>
  )
}

const Panel: React.FC<{ title: string; note: string; reversed?: boolean }> = ({ title, note, reversed }) => {
  const outside = at(0, -6, -222)
  const inside = at(0, 0, 196)
  const color = reversed ? GOLD : "#8a8a8a"
  return (
    <Figure role="img" aria-label={`${title}: ${note}`} className="min-w-0">
      <Text x={20} y={28} size={29} anchor="start" bold>{title}</Text>
      <Text x={20} y={62} size={23} anchor="start" fill="#6a6a6a">{note}</Text>

      <Room />
      {reversed ? <Light p={inside} virtual /> : <Torch p={inside} turn={ANGLE} virtual />}
      {/* the half of the arrow behind the glass goes under the screen, the half in front over it */}
      <Arrow from={at(0, 0, 0)} to={at(0, 0, reversed ? 136 : 112)} color={color} width={5} head={20} dash="1 11" />
      <Screen />
      <path d={draw([at(0, 0, reversed ? -118 : -160), at(0, 0, 0)])} stroke={color} strokeWidth={5} strokeLinecap="round" strokeDasharray="1 11" fill="none" />
      {reversed ? <Torch p={outside} turn={ANGLE} /> : <Light p={outside} />}

      <Text x={outside[0]} y={outside[1] + 58} size={23}>{reversed ? "real torch" : "real light"}</Text>
      <Text x={at(125, 0, DEPTH)[0] + 50} y={at(125, -92, DEPTH)[1] + 32} size={23} anchor="end" fill={BLUE}>
        {reversed ? "virtual light" : "virtual torch"}
      </Text>

      <Arrow from={[70, 478]} to={[640, 478]} color="#9a9a9a" width={2.5} head={14} />
      <Text x={70} y={456} size={21} anchor="start" fill="#6a6a6a">outside the screen</Text>
      <Text x={606} y={456} size={21} anchor="end" fill="#6a6a6a">inside the screen</Text>
      <Text x={660} y={477} size={23} fill="#6a6a6a">z</Text>
    </Figure>
  )
}

export const Skeuomorphism: React.FC<{ label?: string }> = () => (
  <div className="relative z-1 flex flex-col gap-x-8 lg:flex-row">
    <Panel title="skeuomorphism" note="the digital imitates the physical" />
    <Panel title="reversed skeuomorphism" note="the physical operates the digital" reversed />
  </div>
)
