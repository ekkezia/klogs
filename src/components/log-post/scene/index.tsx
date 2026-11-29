"use client"

import React from "react"
import dynamic from "next/dynamic"

import { SCENES } from "./scenes"
import type { SceneBlockProps } from "./shell"
import s from "./scene.module.css"

// Ruled-line placeholder with the block's final height (rows come from the wrapper's CSS vars).
const Placeholder = () => (
  <div className={`${s.root} px-4`}>
    <div className={s.placeholder}>⏳ loading 3D…</div>
  </div>
)

const Shell = dynamic<SceneBlockProps>(() => import("./shell"), { ssr: false, loading: Placeholder })

// `sceneBlock`: an interactive three.js scene picked from the registry (./scenes). Client-only.
// three.js and the scene module load only when the block nears the viewport (see ./shell.tsx).
export const SceneBlock: React.FC<SceneBlockProps> = (props) => {
  const [rows, rowsSm] = SCENES[props.scene]?.lines ?? [14, 16]
  return (
    <div style={{ "--sc-rows": rows, "--sc-rows-sm": rowsSm } as React.CSSProperties}>
      <Shell {...props} />
    </div>
  )
}

export type { SceneBlockProps }
