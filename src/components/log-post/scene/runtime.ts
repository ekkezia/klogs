// Imperative host for a scene module: renderer, orbit camera, viewpoint animation, hotspots,
// annotation layer, info bar, theme, pause-when-hidden and full teardown.
// Loaded (with three.js) only once the block scrolls near the viewport — see ./shell.tsx.
import * as THREE from "three"

import type { SceneMeta } from "./types"
import type { Pose, SceneContext, SceneInstance, SceneModule, SceneState, Vec3, Viewpoint } from "./types"

export type RuntimeEls = {
  root: HTMLElement
  view: HTMLElement
  canvas: HTMLCanvasElement
  ann: SVGSVGElement
  info: HTMLElement
  overlay: HTMLElement | null
}

export type RuntimeApi = {
  viewpoints: Viewpoint[]
  goTo: (id: string) => void
  setMode: (id: string) => void
  setVariant: (id: string) => void
  dispose: () => void
}

const DEFAULT_FOV = 45
const ANIM_MS = 750

const resolve = (p: Pose | ((s: SceneState) => Pose), s: SceneState) => (typeof p === "function" ? p(s) : p)

export async function mountScene(
  els: RuntimeEls,
  meta: SceneMeta,
  mod: SceneModule,
  initial: { mode: string; variant: string; view?: string | null },
  onState: (s: SceneState) => void
): Promise<RuntimeApi> {
  const { root, view, canvas, ann, info } = els
  const ac = new AbortController()
  const on = (el: EventTarget, ev: string, fn: (e: any) => void, o: AddEventListenerOptions = {}) =>
    el.addEventListener(ev, fn, { ...o, signal: ac.signal })

  const S: SceneState = { mode: initial.mode, variant: initial.variant, view: null, moving: false }
  let next: string | null = null // viewpoint the current animation ends at

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(DEFAULT_FOV, 1, 0.03, 60)

  // theme lives on the block root (data-theme), never on the page
  const applyTheme = () => {
    const m = meta.modes.find((x) => x.id === S.mode) ?? meta.modes[0]
    root.dataset.mode = m.id
    root.dataset.theme = m.theme
  }
  applyTheme()
  const probe = document.createElement("i")
  probe.style.display = "none"
  root.appendChild(probe)
  const css = (v: string) => {
    probe.style.color = `var(${v})`
    return getComputedStyle(probe).color
  }

  const project = (p: Vec3) => {
    const v = new THREE.Vector3(...p).project(camera)
    return {
      x: ((v.x + 1) / 2) * view.clientWidth,
      y: ((1 - v.y) / 2) * view.clientHeight,
      ok: v.z < 1 && v.z > -1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05,
    }
  }

  let inst: SceneInstance | null = null
  const ctx: SceneContext = {
    THREE,
    renderer,
    scene,
    camera,
    root,
    view,
    overlay: els.overlay,
    canvas,
    state: S,
    css,
    project,
    renderNow: () => render(),
    refresh: () => changed({ ...S }),
  }
  inst = await mod.build(ctx)
  const I = inst

  /* orbit camera */
  const O: Pose = { target: [0, 0, 0], yaw: 0, pitch: 0, dist: 3 }
  const copyPose = (p: Pose) => {
    O.target = [...p.target] as Vec3
    O.yaw = p.yaw
    O.pitch = p.pitch
    O.dist = p.dist
  }
  const overviewPose = () => resolve(I.overview ?? I.viewpoints.find((v) => !v.hotspot)?.pose ?? O, S)
  const vp = (id: string) => I.viewpoints.find((v) => v.id === id)

  function place() {
    const cp = Math.cos(O.pitch)
    const [tx, ty, tz] = O.target
    camera.position.set(tx + O.dist * Math.sin(O.yaw) * cp, ty + O.dist * Math.sin(O.pitch), tz + O.dist * Math.cos(O.yaw) * cp)
    if (I.bounds) {
      const { min, max } = I.bounds
      camera.position.set(
        Math.max(min[0], Math.min(max[0], camera.position.x)),
        Math.max(min[1], Math.min(max[1], camera.position.y)),
        Math.max(min[2], Math.min(max[2], camera.position.z))
      )
    }
    camera.lookAt(tx, ty, tz)
    const fov = (S.view && !S.moving && vp(S.view)?.fov) || DEFAULT_FOV
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
  }

  function changed(p: SceneState | null) {
    if (!inst) return // not built yet
    applyTheme()
    I.onState?.(S, p)
    drawInfo()
    onState({ ...S })
  }
  const snapshot = () => ({ ...S })

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)")
  let anim: { from: Pose; goal: Pose; t0: number } | null = null
  function goTo(id: string) {
    const v = id === "overview" ? null : vp(id)
    const goal = v ? resolve(v.pose, S) : overviewPose()
    const p = snapshot()
    anim = { from: { ...O, target: [...O.target] as Vec3 }, goal, t0: performance.now() }
    next = v ? v.id : null
    S.moving = true
    S.view = null
    changed(p)
  }
  function stepAnim(now: number) {
    if (!anim) return
    let k = Math.min(1, (now - anim.t0) / ANIM_MS)
    if (reduceMotion.matches) k = 1
    const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2
    const { from, goal } = anim
    O.target = from.target.map((a, i) => a + (goal.target[i] - a) * e) as Vec3
    O.yaw = from.yaw + (goal.yaw - from.yaw) * e
    O.pitch = from.pitch + (goal.pitch - from.pitch) * e
    O.dist = from.dist + (goal.dist - from.dist) * e
    if (k === 1) {
      anim = null
      const p = snapshot()
      S.moving = false
      S.view = next
      changed(p)
    }
  }
  function leaveView() {
    if (S.view || S.moving) {
      const p = snapshot()
      anim = null
      S.view = null
      S.moving = false
      changed(p)
    }
  }

  /* pointer: drag to orbit; the wheel zooms only once the visitor has engaged (so the page still scrolls) */
  let drag: { x: number; y: number; yaw: number; pitch: number; moved: boolean } | null = null
  let engaged = false
  on(view, "pointerdown", (e: PointerEvent) => {
    if ((e.target as Element).closest("button")) return
    engaged = true
    if (anim) {
      // finish where we are, keep the destination's state
      anim = null
      const p = snapshot()
      S.moving = false
      S.view = next
      changed(p)
    }
    drag = { x: e.clientX, y: e.clientY, yaw: O.yaw, pitch: O.pitch, moved: false }
    view.setPointerCapture(e.pointerId)
  })
  on(view, "pointermove", (e: PointerEvent) => {
    if (!drag) return
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4) {
      drag.moved = true
      leaveView()
    }
    if (!drag.moved) return
    O.yaw = Math.max(-1.3, Math.min(1.3, drag.yaw - (e.clientX - drag.x) * 0.006))
    O.pitch = Math.max(-0.3, Math.min(1.45, drag.pitch + (e.clientY - drag.y) * 0.005))
  })
  on(view, "pointerup", () => (drag = null))
  on(view, "pointercancel", () => (drag = null))
  on(view, "pointerleave", () => {
    if (!drag) engaged = false
  })
  on(
    view,
    "wheel",
    (e: WheelEvent) => {
      if (!engaged && !e.ctrlKey) return
      e.preventDefault()
      leaveView()
      O.dist = Math.max(0.5, Math.min(8.5, O.dist * (1 + Math.sign(e.deltaY) * 0.08)))
    },
    { passive: false }
  )

  /* hotspot buttons are rendered by the shell (data-sc-spot="<viewpoint id>"); we only place them */
  function drawSpots() {
    view.querySelectorAll<HTMLElement>("[data-sc-spot]").forEach((el) => {
      const v = vp(el.dataset.scSpot!)
      if (!v?.hotspot) return
      const p = project(v.hotspot)
      const hide = !p.ok || S.view === v.id || (S.moving && next === v.id) || camera.position.distanceTo(new THREE.Vector3(...v.hotspot)) < 0.35
      el.hidden = hide
      if (!hide)
        el.style.transform = v.side === "left" ? `translate(calc(${p.x + 15}px - 100%),${p.y + 4}px)` : `translate(${p.x - 15}px,${p.y - 15}px)`
    })
  }
  let lastAnn = ""
  function drawAnn() {
    const a = I.annotate?.(S) ?? ""
    if (a !== lastAnn) ann.innerHTML = lastAnn = a
  }
  const t0 = performance.now()
  let lastInfoHtml = ""
  function drawInfo() {
    const h = I.info?.(S, (performance.now() - t0) / 1000) ?? ""
    if (h !== lastInfoHtml) info.innerHTML = lastInfoHtml = h
    info.hidden = !h
  }

  function render() {
    place()
    if (I.render) I.render(S)
    else renderer.render(scene, camera)
  }
  function resize() {
    const w = view.clientWidth,
      h = view.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    ann.setAttribute("viewBox", `0 0 ${w} ${h}`)
    I.resize?.(w, h)
  }
  const ro = new ResizeObserver(resize)
  ro.observe(view)

  let raf = 0,
    visible = true,
    lastInfo = 0
  function loop(now: number) {
    raf = 0
    if (!visible || ac.signal.aborted) return
    stepAnim(now)
    I.update?.(Math.max(0, (now - t0) / 1000), S)
    render()
    drawAnn()
    drawSpots()
    if (now - lastInfo > 400) {
      lastInfo = now
      drawInfo()
    }
    raf = requestAnimationFrame(loop)
  }
  // pause while scrolled out of view
  const io = new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting
      if (visible && !raf) raf = requestAnimationFrame(loop)
    },
    { rootMargin: "200px" }
  )
  io.observe(view)

  copyPose(overviewPose())
  resize()
  changed(null)
  if (initial.view && vp(initial.view)) {
    copyPose(resolve(vp(initial.view)!.pose, S))
    const p = snapshot()
    S.view = initial.view
    changed(p)
  }
  raf = requestAnimationFrame(loop)

  return {
    viewpoints: I.viewpoints,
    goTo,
    setMode(id) {
      if (id === S.mode || !meta.modes.some((m) => m.id === id)) return
      const p = snapshot()
      S.mode = id
      changed(p)
    },
    setVariant(id) {
      if (id === S.variant) return
      const p = snapshot()
      S.variant = id
      changed(p)
    },
    dispose() {
      ac.abort()
      if (raf) cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      I.dispose()
      scene.traverse((c: any) => {
        c.geometry?.dispose?.()
        const mats = Array.isArray(c.material) ? c.material : c.material ? [c.material] : []
        for (const m of mats) {
          m.map?.dispose?.()
          m.dispose?.()
        }
        if (c.isLight) c.dispose?.()
      })
      renderer.dispose()
      renderer.forceContextLoss()
      probe.remove()
      ann.innerHTML = ""
      info.innerHTML = ""
    },
  }
}
