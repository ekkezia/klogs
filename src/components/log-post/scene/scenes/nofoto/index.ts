// NO FOTO installation study: a gallery corner with the LED strip, a visitor filming it with a phone,
// and a plan (wireframe) mode with dimension annotations. Variants: "1" = the strip as shown at
// Composition, "3" = three panels in one housing showing the Instagram license clause.
//
// r128 → r183 notes (this started as a three r128 single-file page):
//  • colours: material/light hex values are read as *linear* (r128 had no colour management)
//  • lights: r128 "legacy" lights were scaled by π and used a (1 - d/cutoff)^decay falloff;
//    intensities below are converted so the room is lit the same way
//  • post-processing: the gallery composer ends in an OutputPass, which tone-maps the whole frame,
//    so the LED face and the phone screen get a small gain to compensate.
import type * as THREE_NS from "three"
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js"
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js"
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js"
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js"
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js"

import type { Pose, SceneContext, SceneInstance, SceneModule, SceneState, Vec3 } from "../../types"
import { PHRASES, litSet } from "./pixel-font"
import Viewfinder from "./viewfinder"

const LED_HZ = 60
const LED_GAIN = 1.6,
  SCREEN_GAIN = 1.35 / 0.95
const UNIT_W = 0.346,
  UNIT_H = 0.089,
  UNIT_D = 0.0205,
  CY = 1.5,
  PX = 20
/* room: 8 m wide, 9 m deep, 4.5 m high; strip wall at z=0 */
const RW = 8,
  RD = 9,
  RH = 4.5

const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)

function build(ctx: SceneContext): SceneInstance {
  const { THREE, renderer, scene, camera } = ctx
  const ov = ctx.overlay!
  const q = <T extends Element = HTMLElement>(k: string) => ov.querySelector(`[data-nf="${k}"]`) as unknown as T
  const ac = new AbortController()
  const on = (el: EventTarget, ev: string, fn: (e: any) => void) => el.addEventListener(ev, fn, { signal: ac.signal })
  const nOf = (s: SceneState) => (s.variant === "3" ? 3 : 1)
  const F = { fps: 30, rec: 0 }

  /** hex read as linear RGB, the way r128 (no colour management) treated it */
  const lin = (hex: number) => new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace)
  /** r128 legacy light → physical light: ×π, and match the old falloff at a reference distance */
  const legacy = (intensity: number, distance = 0, decay = 1, atDist = 1) => {
    if (!distance) return intensity * Math.PI
    const old = Math.pow(Math.max(0, 1 - atDist / distance), decay)
    const now = (1 / Math.max(Math.pow(atDist, decay), 0.01)) * Math.pow(Math.max(0, 1 - Math.pow(atDist / distance, 4)), 2)
    return intensity * Math.PI * (old / now)
  }

  renderer.toneMapping = THREE.ACESFilmicToneMapping
  const phoneCam = new THREE.PerspectiveCamera(40, 2, 0.03, 60)
  const rt = new THREE.WebGLRenderTarget(640, 320, { type: THREE.HalfFloatType })
  const solid = new THREE.Group(),
    wire = new THREE.Group()
  scene.add(solid, wire)
  const composer = new EffectComposer(renderer)
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.6, 0.4, 0.9)
  composer.addPass(bloom)
  const outPass = new OutputPass()
  composer.addPass(outPass)
  RectAreaLightUniformsLib.init()

  /* materials */
  const M = {
    wall: new THREE.MeshStandardMaterial({ color: lin(0x8c8982), roughness: 0.92 }),
    floor: new THREE.MeshStandardMaterial({ color: lin(0x4d4a45), roughness: 0.32, metalness: 0.05 }),
    ceil: new THREE.MeshStandardMaterial({ color: lin(0x2e2d2a), roughness: 0.95 }),
    beam: new THREE.MeshStandardMaterial({ color: lin(0x3b3a37), roughness: 0.9 }),
    art: new THREE.MeshStandardMaterial({ color: lin(0x6d5a48), roughness: 0.7 }),
    body: new THREE.MeshStandardMaterial({ color: lin(0x1c1b1a), roughness: 0.8 }),
    housing: new THREE.MeshStandardMaterial({ color: lin(0xe8e6e1), roughness: 0.25, transparent: true, opacity: 0.12, depthWrite: false }),
    back: new THREE.MeshStandardMaterial({ color: lin(0x111111), roughness: 0.6 }),
  }
  const Lm = {
    room: new THREE.LineBasicMaterial({ color: 0x1a1a1a, transparent: true, opacity: 0.7 }),
    grid: new THREE.LineBasicMaterial({ color: 0x1a1a1a, transparent: true, opacity: 0.22 }),
    dash: new THREE.LineDashedMaterial({ color: 0xa39b4f, dashSize: 0.08, gapSize: 0.06 }),
    fill: new THREE.MeshBasicMaterial({ color: 0xa39b4f }),
  }
  const shared = new Set<THREE_NS.Material>([...Object.values(M), ...Object.values(Lm)])

  function box(w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE_NS.Material, lineMat?: THREE_NS.Material | null, grp?: THREE_NS.Group) {
    const g = new THREE.BoxGeometry(w, h, d)
    const m = new THREE.Mesh(g, mat)
    m.position.set(x, y, z)
    ;(grp || solid).add(m)
    if (lineMat !== null) {
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(g), lineMat || Lm.room)
      e.position.set(x, y, z)
      wire.add(e)
    }
    return m
  }
  function line(pts: number[][], mat: THREE_NS.LineBasicMaterial | THREE_NS.LineDashedMaterial, group?: THREE_NS.Group) {
    const g = new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])))
    const l = new THREE.Line(g, mat)
    if ((mat as THREE_NS.LineDashedMaterial).isLineDashedMaterial) l.computeLineDistances()
    ;(group || wire).add(l)
    return l
  }

  /* room */
  box(RW, 0.1, RD, 0, -0.05, RD / 2, M.floor)
  box(RW, 0.1, RD, 0, RH + 0.05, RD / 2, M.ceil)
  box(RW, RH, 0.1, 0, RH / 2, -0.05, M.wall)
  box(0.1, RH, RD, -RW / 2 - 0.05, RH / 2, RD / 2, M.wall)
  box(0.1, RH, RD, RW / 2 + 0.05, RH / 2, RD / 2, M.wall)
  for (let z = 1; z < RD; z += 1.5) box(RW, 0.32, 0.22, 0, RH - 0.16, z, M.beam)
  for (const z of [3.6, 7.2]) for (const x of [-2.4, 2.4]) box(0.4, RH, 0.4, x, RH / 2, z, M.wall)
  box(0.04, 0.9, 1.3, -RW / 2 + 0.02, 1.6, 3.2, M.art)
  box(1.1, 1.4, 0.04, -2.7, 1.65, 0.02, M.art)
  {
    const p: number[] = []
    for (let x = -RW / 2; x <= RW / 2 + 1e-6; x += 0.6) p.push(x, 0.001, 0, x, 0.001, RD)
    for (let z = 0; z <= RD + 1e-6; z += 0.6) p.push(-RW / 2, 0.001, z, RW / 2, 0.001, z)
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3))
    wire.add(new THREE.LineSegments(g, Lm.grid))
    for (let z = 1.75; z < RD - 1; z += 3)
      for (const x of [-2, 0.8])
        line(
          [
            [x, RH - 0.01, z - 0.4],
            [x + 1.2, RH - 0.01, z - 0.4],
            [x + 1.2, RH - 0.01, z + 0.4],
            [x, RH - 0.01, z + 0.4],
            [x, RH - 0.01, z - 0.4],
          ],
          Lm.room
        )
  }

  /* visitor holding a phone, landscape, pointed at the strip */
  const P_POS = new THREE.Vector3(-0.6, 0, 1.15),
    EYE = new THREE.Vector3(0.18, 1.6, 1.2),
    PHONE = new THREE.Vector3(-0.38, 1.42, 0.78),
    TGT = new THREE.Vector3(0, CY, 0)
  const person = new THREE.Group()
  solid.add(person)
  {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 1.45, 16), M.body)
    b.position.y = 0.725
    person.add(b)
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), M.body)
    h.position.y = 1.6
    person.add(h)
    for (const s of [-1, 1]) {
      const a = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 8), M.body)
      const sh = new THREE.Vector3(s * 0.16, 1.32, 0).add(P_POS),
        hand = PHONE.clone().add(new THREE.Vector3(s * 0.06, -0.02, 0.02))
      a.position.copy(sh.clone().add(hand).multiplyScalar(0.5)).sub(P_POS)
      a.lookAt(hand.clone().sub(P_POS).add(person.position))
      a.rotateX(Math.PI / 2)
      person.add(a)
    }
    person.position.copy(P_POS)
    const pw = new THREE.Group()
    wire.add(pw)
    const e1 = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CylinderGeometry(0.17, 0.15, 1.45, 10)), Lm.room)
    e1.position.y = 0.725
    pw.add(e1)
    const e2 = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.SphereGeometry(0.11, 8, 6)), Lm.room)
    e2.position.y = 1.6
    pw.add(e2)
    pw.position.copy(P_POS)
  }
  const phone = new THREE.Group()
  scene.add(phone)
  {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.152, 0.074, 0.008), new THREE.MeshStandardMaterial({ color: lin(0x2a2a2c), roughness: 0.4, metalness: 0.5 }))
    phone.add(body)
    const scr = new THREE.Mesh(
      new THREE.PlaneGeometry(0.144, 0.066),
      new THREE.MeshBasicMaterial({ map: rt.texture, toneMapped: false, color: new THREE.Color(SCREEN_GAIN, SCREEN_GAIN, SCREEN_GAIN) })
    )
    scr.position.z = 0.0045
    phone.add(scr)
    phone.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.152, 0.074, 0.008)), Lm.room))
    phone.position.copy(PHONE)
    phone.lookAt(PHONE.clone().multiplyScalar(2).sub(TGT))
    phoneCam.position.copy(PHONE)
    phoneCam.lookAt(TGT)
  }
  // the render target texture is shared with the phone screen; don't let the shell dispose it twice
  const rtTex = rt.texture

  /* lights */
  scene.add(new THREE.AmbientLight(lin(0xffffff), legacy(0.05)), new THREE.HemisphereLight(lin(0xbfc6d0), lin(0x201c18), legacy(0.07)))
  function spot(from: number[], to: number[], int: number) {
    const d = Math.hypot(from[0] - to[0], from[1] - to[1], from[2] - to[2])
    const s = new THREE.SpotLight(lin(0xffe2bd), legacy(int, 9, 1.6, d), 9, 0.38, 0.6, 1.6)
    s.position.set(from[0], from[1], from[2])
    s.target.position.set(to[0], to[1], to[2])
    scene.add(s, s.target)
    return s
  }
  spot([-2.6, RH - 0.3, 2.6], [-RW / 2, 1.6, 3.2], 2.2)
  spot([-2.6, RH - 0.3, 1.4], [-2.7, 1.6, 0], 1.8)
  const trackPos: Vec3 = [-2.6, RH - 0.3, 2.6]
  box(0.09, 0.22, 0.09, ...trackPos, M.back, Lm.room)
  {
    const cone = new THREE.ConeGeometry(0.9, 1.9, 14, 1, true)
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(cone), Lm.grid)
    cone.dispose()
    e.position.set(-3.2, 2.9, 2.85)
    e.lookAt(-RW / 2, 1.6, 3.2)
    e.rotateX(-Math.PI / 2)
    wire.add(e)
  }

  /* the strip: one continuous housing, n panels long */
  let stripG: THREE_NS.Group | null = null,
    stripWire: THREE_NS.Group | null = null,
    planObjs: THREE_NS.Group | null = null,
    face: THREE_NS.Mesh<THREE_NS.PlaneGeometry, THREE_NS.MeshBasicMaterial> | null = null,
    glowLights: THREE_NS.Light[] = [],
    outlet: THREE_NS.Mesh | null = null,
    builtN = 0
  const C = { eye: document.createElement("canvas"), cam: document.createElement("canvas") }
  const X = { eye: C.eye.getContext("2d")!, cam: C.cam.getContext("2d")! }
  const T: { eye: THREE_NS.CanvasTexture | null; cam: THREE_NS.CanvasTexture | null } = { eye: null, cam: null }
  let lastEye = "",
    lastFrame = -1

  function disposeTree(o: THREE_NS.Object3D) {
    o.traverse((c: any) => {
      c.geometry?.dispose?.()
      const mats = Array.isArray(c.material) ? c.material : c.material ? [c.material] : []
      for (const m of mats) {
        if (shared.has(m)) continue // disposed at teardown
        if (m.map !== T.eye && m.map !== T.cam) m.map?.dispose?.()
        m.dispose?.()
      }
    })
  }

  function buildStrips(n: number) {
    if (stripG) {
      solid.remove(stripG)
      wire.remove(stripWire!)
      wire.remove(planObjs!)
      glowLights.forEach((l) => {
        scene.remove(l)
        l.dispose()
      })
      disposeTree(stripG)
      disposeTree(stripWire!)
      disposeTree(planObjs!)
      if (outlet) {
        solid.remove(outlet)
        disposeTree(outlet)
      }
      T.eye?.dispose()
      T.cam?.dispose()
    }
    builtN = n
    stripG = new THREE.Group()
    stripWire = new THREE.Group()
    planObjs = new THREE.Group()
    glowLights = []
    const cols = 32 * n,
      tot = UNIT_W * n
    for (const k of ["eye", "cam"] as const) {
      C[k].width = cols * PX
      C[k].height = 8 * PX
      const t = new THREE.CanvasTexture(C[k])
      t.colorSpace = THREE.SRGBColorSpace
      T[k] = t
    }
    box(tot - 0.004, UNIT_H, UNIT_D - 0.004, 0, CY, UNIT_D / 2, M.back, null, stripG)
    face = new THREE.Mesh(new THREE.PlaneGeometry(tot - 0.012, UNIT_H - 0.012), new THREE.MeshBasicMaterial({ map: T.eye, toneMapped: false, fog: false }))
    face.position.set(0, CY, UNIT_D + 0.001)
    stripG.add(face)
    box(tot, UNIT_H, UNIT_D, 0, CY, UNIT_D / 2, M.housing, null, stripG)
    const pg = new THREE.BoxGeometry(tot, UNIT_H, UNIT_D)
    const pm = new THREE.Mesh(pg, Lm.fill)
    pm.position.set(0, CY, UNIT_D / 2)
    stripWire.add(pm)
    const pe = new THREE.LineSegments(new THREE.EdgesGeometry(pg), new THREE.LineBasicMaterial({ color: 0x1a1a1a }))
    pe.position.copy(pm.position)
    stripWire.add(pe)
    const wc = document.createElement("canvas")
    wc.width = 256
    wc.height = 128
    const w = wc.getContext("2d")!
    const gr = w.createRadialGradient(128, 64, 4, 128, 64, 128)
    gr.addColorStop(0, "rgba(255,236,210,.55)")
    gr.addColorStop(1, "rgba(255,236,210,0)")
    w.fillStyle = gr
    w.fillRect(0, 0, 256, 128)
    const wash = new THREE.Mesh(
      new THREE.PlaneGeometry(tot * 2.6 + 0.6, 1.1),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(wc), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.22 })
    )
    wash.position.set(0, CY, 0.004)
    stripG.add(wash)
    const a = new THREE.RectAreaLight(lin(0xfff0dc), legacy(2.2), tot, UNIT_H)
    a.position.set(0, CY, UNIT_D + 0.01)
    a.lookAt(0, CY, 5)
    scene.add(a)
    glowLights.push(a)
    const p = new THREE.PointLight(lin(0xfff0dc), legacy(0.18 * n, 2.6, 2, 0.6), 2.6, 2)
    p.position.set(0, CY, 0.35)
    scene.add(p)
    glowLights.push(p)
    /* camera sign: an invitation to photograph (not crossed out) */
    {
      const sc = document.createElement("canvas")
      sc.width = 256
      sc.height = 256
      const g = sc.getContext("2d")!
      g.fillStyle = "#ebe8e1"
      g.fillRect(0, 0, 256, 256)
      g.fillStyle = "#1c1b1a"
      g.beginPath()
      g.moveTo(98, 78)
      g.lineTo(108, 58)
      g.lineTo(148, 58)
      g.lineTo(158, 78)
      g.closePath()
      g.fill()
      g.beginPath()
      g.roundRect(44, 76, 168, 118, 18)
      g.fill()
      g.fillStyle = "#ebe8e1"
      g.beginPath()
      g.arc(128, 135, 40, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = "#1c1b1a"
      g.beginPath()
      g.arc(128, 135, 28, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = "#ebe8e1"
      g.beginPath()
      g.arc(186, 96, 7, 0, Math.PI * 2)
      g.fill()
      const st = new THREE.CanvasTexture(sc)
      st.colorSpace = THREE.SRGBColorSpace
      const sx = -tot / 2 - 0.277
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(0.1, 0.1),
        new THREE.MeshStandardMaterial({ map: st, roughness: 0.8, emissive: 0xffffff, emissiveMap: st, emissiveIntensity: 0.12 })
      )
      sign.position.set(sx, CY, 0.004)
      stripG.add(sign)
      const sw = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), new THREE.MeshBasicMaterial({ map: st }))
      sw.position.set(sx, CY, 0.004)
      planObjs.add(sw)
    }
    solid.add(stripG)
    wire.add(stripWire)
    wire.add(planObjs)
    const ox = tot / 2 + 0.35
    outlet = box(0.08, 0.12, 0.03, ox, 0.3, 0.015, M.back, null)
    const o = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.03), Lm.fill)
    o.position.set(ox, 0.3, 0.015)
    planObjs.add(o)
    line(
      [
        [tot / 2, CY - 0.03, 0.02],
        [tot / 2 + 0.12, CY - 0.03, 0.02],
        [ox, 1.0, 0.02],
        [ox, 0.36, 0.02],
      ],
      Lm.dash,
      planObjs
    )
    const hz = n === 3 ? 1.2 : 1
    line(
      [
        [-hz, 0.004, 0],
        [hz, 0.004, 0],
        [hz, 0.004, 2],
        [-hz, 0.004, 2],
        [-hz, 0.004, 0],
      ],
      Lm.dash,
      planObjs
    )
    lastEye = ""
    lastFrame = -1
  }

  /* LED pixels: the eye fuses the 60 Hz flicker; the camera catches it as rolling bands */
  // rAF timestamps can precede the runtime's start time by a frame, so clamp t
  const message = (t: number) => (builtN === 1 ? "NO FOTO" : PHRASES[Math.floor(Math.max(0, t) / 2.6) % PHRASES.length])
  function paint(k: "eye" | "cam", msg: string, t: number) {
    const g2 = X[k],
      cols = 32 * builtN,
      W = C[k].width,
      H = C[k].height,
      lit = litSet(msg, cols),
      g = PX * 0.16
    /* rolling-shutter band spacing: faster sensor readout at 60 fps gives wider bands; slight drift from 59.94 vs 60 */
    const kx = F.fps === 30 ? 0.5 : 0.3,
      drift = t * 0.9
    g2.fillStyle = "#000"
    g2.fillRect(0, 0, W, H)
    for (let c = 0; c < cols; c++)
      for (let r = 0; r < 8; r++) {
        let v = 1
        if (k === "cam" && !lit.has(c + "," + r)) v = 0.05 + 0.28 * Math.max(0, Math.sin(c * kx - r * 0.7 + drift))
        g2.fillStyle = `rgb(${(255 * v) | 0},${(243 * v) | 0},${(226 * v) | 0})`
        g2.fillRect(c * PX + g / 2, r * PX + g / 2, PX - g, PX - g)
      }
    if (k === "eye") {
      g2.fillStyle = "rgba(255,243,226,.82)"
      g2.fillRect(0, 0, W, H)
    }
    T[k]!.needsUpdate = true
  }

  /* viewpoints */
  const poseFrom = (pos: THREE_NS.Vector3): Pose => {
    const d = pos.clone().sub(TGT),
      dist = d.length()
    return { target: [TGT.x, TGT.y, TGT.z], yaw: Math.atan2(d.x, d.z), pitch: Math.asin(d.y / dist), dist }
  }
  const overview = (s: SceneState): Pose => ({ target: [-0.3, 1.45, 0.55], yaw: 0.14, pitch: 0.1, dist: nOf(s) === 3 ? 2.7 : 2.3 })

  /* plan annotations (SVG in view pixels) */
  const V = (p: number[]): Vec3 => [p[0], p[1], p[2]]
  const CHAR_W = 7.4
  function tag(x: number, y: number, txt: string, anchor: "start" | "end" | "middle") {
    const w = txt.length * CHAR_W + 12
    const ax = anchor === "end" ? x - w : anchor === "middle" ? x - w / 2 : x
    return `<rect x="${ax}" y="${y - 12}" width="${w}" height="20" fill="var(--sc-paper)" stroke="var(--sc-ink)" stroke-width=".6"/><text x="${ax + 6}" y="${y + 3}" fill="var(--sc-ink)">${esc(txt)}</text>`
  }
  function dim(a: number[], b: number[], txt: string) {
    const p = ctx.project(V(a)),
      q2 = ctx.project(V(b))
    if (!p.ok || !q2.ok) return ""
    const dx = q2.x - p.x,
      dy = q2.y - p.y,
      len = Math.hypot(dx, dy) || 1,
      nx = (-dy / len) * 6,
      ny = (dx / len) * 6
    return (
      `<line x1="${p.x}" y1="${p.y}" x2="${q2.x}" y2="${q2.y}" stroke="var(--sc-ink)"/>` +
      `<line x1="${p.x - nx}" y1="${p.y - ny}" x2="${p.x + nx}" y2="${p.y + ny}" stroke="var(--sc-ink)"/><line x1="${q2.x - nx}" y1="${q2.y - ny}" x2="${q2.x + nx}" y2="${q2.y + ny}" stroke="var(--sc-ink)"/>` +
      tag((p.x + q2.x) / 2, (p.y + q2.y) / 2, txt, "middle")
    )
  }
  function pin(pt: number[], dx: number, dy: number, txt: string) {
    const p = ctx.project(V(pt))
    if (!p.ok) return ""
    const ex = p.x + dx,
      ey = p.y + dy
    return (
      `<circle cx="${p.x}" cy="${p.y}" r="3" fill="var(--sc-accent)"/><line x1="${p.x}" y1="${p.y}" x2="${ex}" y2="${ey}" stroke="var(--sc-ink)" stroke-width=".8"/>` +
      tag(ex, ey, txt, dx < 0 ? "end" : "start")
    )
  }

  /* viewfinder controls */
  on(q("fmt"), "click", () => {
    F.fps = F.fps === 30 ? 60 : 30
    q("fps").textContent = String(F.fps)
    lastFrame = -1
    ctx.refresh()
  })
  let flashRaf = 0
  on(q("recBtn"), "click", () => {
    F.rec = F.rec ? 0 : performance.now()
    q("timer").dataset.rec = String(!!F.rec)
    const f = q("flash")
    f.style.transition = "none"
    f.style.opacity = ".6"
    flashRaf = requestAnimationFrame(() => {
      f.style.transition = ""
      f.style.opacity = "0"
    })
    ctx.renderNow()
    const img = q<HTMLImageElement>("shot")
    img.src = ctx.canvas.toDataURL("image/jpeg", 0.8)
    img.style.display = "block"
  })

  const fogGallery = new THREE.Fog(lin(0x060606), 5.5, 13)
  buildStrips(nOf(ctx.state))

  return {
    viewpoints: [
      { id: "eye", label: "Eye view", pose: poseFrom(EYE), hotspot: [0.12, CY + 0.2, 0.12] },
      { id: "phone", label: "Camera view", pose: poseFrom(PHONE), fov: phoneCam.fov, hotspot: [-0.38, 1.33, 0.78], side: "left", immersive: true },
    ],
    overview,
    bounds: { min: [-RW / 2 + 0.2, 0.15, 0.15], max: [RW / 2 - 0.2, RH - 0.25, RD - 0.2] },

    onState(s, prev) {
      if (nOf(s) !== builtN) buildStrips(nOf(s))
      const plan = s.mode === "plan"
      solid.visible = !plan
      wire.visible = plan
      person.visible = !plan
      scene.fog = plan ? null : fogGallery
      scene.background = new THREE.Color(plan ? ctx.css("--sc-paper") : "#060606")
      const ink = new THREE.Color(ctx.css("--sc-ink"))
      ;[Lm.room, Lm.grid].forEach((m) => m.color.copy(ink))
      const ol = new THREE.Color(ctx.css("--sc-accent"))
      ;[Lm.dash, Lm.fill].forEach((m) => m.color.copy(ol))
      q("cam").dataset.on = String(!plan && s.view === "phone" && !s.moving)
      if (!prev || prev.mode !== s.mode || prev.view !== s.view) q("shot").style.display = "none"
    },

    update(t) {
      if (!lastEye) {
        paint("eye", "", 0)
        lastEye = "x"
      }
      const f = Math.floor(t * F.fps)
      if (f !== lastFrame) {
        lastFrame = f
        const tq = f / F.fps
        paint("cam", message(tq), tq)
      }
      if (F.rec) {
        const sec = Math.floor((performance.now() - F.rec) / 1000)
        q("timer").textContent = "00:" + String(Math.floor(sec / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0")
      }
    },

    render(s) {
      const atPhone = s.view === "phone" && !s.moving
      if (s.mode === "gallery") {
        /* the visitor's phone screen shows what its camera sees */
        face!.material.map = T.cam
        const pv = person.visible
        person.visible = false
        phone.visible = false
        face!.material.color.setScalar(1)
        renderer.setRenderTarget(rt)
        renderer.render(scene, phoneCam)
        renderer.setRenderTarget(null)
        person.visible = pv
        phone.visible = !atPhone
        face!.material.map = atPhone ? T.cam : T.eye
        renderer.toneMappingExposure = atPhone ? 1.35 : 0.95
        face!.material.color.setScalar(LED_GAIN)
        composer.render()
      } else {
        phone.visible = true
        face!.material.map = T.eye
        renderer.toneMappingExposure = 1
        face!.material.color.setScalar(1)
        renderer.render(scene, camera)
      }
    },

    resize(w, h) {
      composer.setSize(w, h)
    },

    annotate(s) {
      if (s.mode !== "plan") return ""
      const n = nOf(s),
        tot = UNIT_W * n,
        h = tot / 2,
        wallW = n === 3 ? 1.4 : 0.6,
        hz = n === 3 ? 1.2 : 1
      return (
        dim([-h, CY - 0.28, 0.06], [h, CY - 0.28, 0.06], (34.6 * n).toFixed(1) + " cm" + (n === 3 ? ", one continuous housing" : "")) +
        dim([-wallW / 2, CY + 0.42, 0.02], [wallW / 2, CY + 0.42, 0.02], wallW + " m of wall") +
        dim([h + 0.6, 0, 0.05], [h + 0.6, CY, 0.05], "150 cm to centre") +
        pin([h, CY + UNIT_H / 2, UNIT_D], 60, -70, `H 8.9 cm · D ≈ 3.6 cm with controller housing · LED ${LED_HZ} Hz`) +
        pin([h + 0.35, 0.3, 0.03], 60, 10, "wall outlet within 2 m · artist brings 5 V adapter") +
        pin([0, 0, 2], 30, 40, "Clear floor " + hz * 2 + " × 2 m for phones") +
        pin([-h - 0.277, CY + 0.05, 0.01], -40, -50, "Camera sign 10 × 10 cm, an invitation to photograph") +
        pin(trackPos, 40, -10, "Track lights aimed away · 50–100 lux ambient")
      )
    },

    info(s, t) {
      if (s.mode === "plan") return ""
      const at = s.moving ? null : s.view
      return at === "phone"
        ? `<span><b>LED</b> flicker ${LED_HZ} Hz</span><span><b>Camera</b> ${F.fps} fps, rolling shutter</span><span>The camera catches the flicker as bands and reads: <b>${esc(message(t))}</b></span>`
        : at === "eye"
          ? `<span><b>LED</b> flicker ${LED_HZ} Hz</span><span><b>Eye</b> fuses it into one steady bar of light</span><span>No text is visible</span>`
          : `<span><b>LED</b> flicker ${LED_HZ} Hz, close to phone frame rates (30 or 60 fps)</span><span>Click <b>Eye view</b> or <b>Camera view</b> to step into either point of view</span>`
    },

    dispose() {
      ac.abort()
      cancelAnimationFrame(flashRaf)
      glowLights.forEach((l) => l.dispose())
      T.eye?.dispose()
      T.cam?.dispose()
      Object.values(M).forEach((m) => m.dispose())
      Object.values(Lm).forEach((m) => m.dispose())
      rtTex.dispose()
      rt.dispose()
      bloom.dispose()
      outPass.dispose()
      composer.dispose()
    },
  }
}

const mod: SceneModule = { build, Overlay: Viewfinder }
export default mod
