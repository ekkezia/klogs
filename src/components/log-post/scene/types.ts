// Contract between the generic scene shell (./shell.tsx + ./runtime.ts) and a scene module
// (./scenes/<key>/index.ts). A scene only builds its 3D content and per-frame logic; the shell owns
// the renderer, the orbit camera, hotspots, mode/variant toggles, the info bar, theme and teardown.
import type * as THREE from "three"
import type React from "react"

export type Vec3 = [number, number, number]

/** Orbit pose: the camera circles `target` at `dist`, `yaw` around +y (0 = looking down −z), `pitch` up. */
export type Pose = { target: Vec3; yaw: number; pitch: number; dist: number }

export type Viewpoint = {
  id: string
  label: string
  /** Pose to animate to. A function is re-evaluated on every visit (e.g. depends on the variant). */
  pose: Pose | ((s: SceneState) => Pose)
  /** Camera field of view while at this viewpoint (default 45). */
  fov?: number
  /** World point where an in-scene hotspot button is drawn. Without it the viewpoint is a toolbar button only. */
  hotspot?: Vec3
  /** Which side of the dot the hotspot label sits on. */
  side?: "left" | "right"
  /** the view is "inside" something (e.g. a phone viewfinder): the shell hides its hint while here */
  immersive?: boolean
}

export type SceneModeMeta = { id: string; label: string; theme: "dark" | "light"; hint?: string }
export type SceneVariantMeta = { id: string; label: string }

/** Static description of a scene, available before its module (and three.js) is loaded. */
export type SceneMeta = {
  label: string
  modes: SceneModeMeta[]
  variants?: SceneVariantMeta[]
  defaultVariant?: string
  /** Rows of the ruled grid the 3D view takes: [phone, sm+]. */
  lines?: [number, number]
  footnote?: { text: string; link?: { label: string; href: string } }
}

export type SceneState = {
  mode: string
  variant: string
  /** id of the viewpoint the camera sits at (null = free orbit) */
  view: string | null
  /** true while animating between viewpoints */
  moving: boolean
}

export type Projected = { x: number; y: number; ok: boolean }

export type SceneContext = {
  THREE: typeof THREE
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  /** the block's root element (theme variables are resolved against it) */
  root: HTMLElement
  /** the view element (canvas + overlays) */
  view: HTMLElement
  /** container of the scene's React overlay, if it exports one */
  overlay: HTMLElement | null
  canvas: HTMLCanvasElement
  state: Readonly<SceneState>
  /** read a CSS custom property (e.g. "--sc-ink") as a colour string */
  css: (varName: string) => string
  project: (p: Vec3) => Projected
  /** render one frame right now (e.g. before reading the canvas) */
  renderNow: () => void
  /** re-run onState + info after the scene changed something the shell shows */
  refresh: () => void
}

export type SceneInstance = {
  viewpoints: Viewpoint[]
  /** pose used at start and by the "Overview" button (default: first viewpoint without a hotspot) */
  overview?: Pose | ((s: SceneState) => Pose)
  /** clamp for the orbiting camera position (world units) */
  bounds?: { min: Vec3; max: Vec3 }
  /** per-frame logic; t = seconds since start */
  update?: (t: number, s: SceneState) => void
  /** custom render (post-processing, render targets). Default: renderer.render(scene, camera) */
  render?: (s: SceneState) => void
  /** called when mode / variant / viewpoint changes, and after theme changes */
  onState?: (s: SceneState, prev: SceneState | null) => void
  /** one-line HTML for the info bar (refreshed ~2×/s) */
  info?: (s: SceneState, t: number) => string
  /** SVG markup for the annotation layer (viewBox = view pixels), redrawn each frame */
  annotate?: (s: SceneState) => string
  resize?: (w: number, h: number) => void
  dispose: () => void
}

export type SceneModule = {
  build: (ctx: SceneContext) => SceneInstance | Promise<SceneInstance>
  /** optional DOM laid over the canvas (inside the view); the scene finds its parts in ctx.overlay */
  Overlay?: React.ComponentType
}
