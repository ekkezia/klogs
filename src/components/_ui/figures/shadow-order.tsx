import React from "react"
import { Arrow, BLUE, DARK, Figure, P2, Text, WOOD, draw } from "./hand"

// fig_order in the slides: the usual order (shape -> shadow) and this project's (shadow -> shape).

const GREY = "#9a9a9a"
const Box: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <path d={draw([[x - 34, y - 34], [x + 34, y - 34], [x + 34, y + 34], [x - 34, y + 34]], true)} fill={WOOD} />
)
const Shade: React.FC<{ x: number; y: number }> = ({ x, y }) => {
  const pts: P2[] = [[x - 52, y + 34], [x + 22, y + 34], [x + 52, y - 34], [x - 22, y - 34]]
  return <path d={draw(pts, true)} fill={DARK} />
}

export const ShadowOrder: React.FC<{ label?: string }> = ({ label }) => (
  <Figure role="img" aria-label={label}>
    <Text x={255} y={72}>shape</Text>
    <Text x={590} y={72}>shadow</Text>
    <Text x={20} y={138} size={31} anchor="start" fill={GREY}>forward</Text>
    <Box x={255} y={138} />
    <Arrow from={[345, 138]} to={[488, 138]} color={GREY} width={4} head={19} />
    <Shade x={590} y={138} />

    <Text x={20} y={326} size={31} anchor="start">backward</Text>
    <Shade x={255} y={326} />
    <Arrow from={[345, 326]} to={[488, 326]} color={BLUE} width={7} head={24} />
    <Box x={590} y={326} />
    <Text x={255} y={396}>shadow</Text>
    <Text x={590} y={396}>shape</Text>
  </Figure>
)
