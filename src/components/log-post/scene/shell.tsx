"use client"

import React, { useEffect, useMemo, useRef, useState } from "react"

import { SCENES, type SceneEntry } from "./scenes"
import type { RuntimeApi } from "./runtime"
import type { SceneModule, SceneState, Viewpoint } from "./types"
import s from "./scene.module.css"

export type SceneBlockProps = {
  scene: string
  variant?: string | null
  /** a mode id (e.g. "plan") or a viewpoint id to start at */
  initialView?: string | null
  title?: string | null
  caption?: string | null
}

type Status = "idle" | "loading" | "ready" | "error"

// Generic interactive 3D block. Renders the chrome (title, toggles, hotspot buttons, info bar,
// caption) and hands the canvas to ./runtime.ts + the scene module from the registry.
// three.js and the scene are only downloaded once the block comes near the viewport.
const SceneShell: React.FC<SceneBlockProps> = (props) => {
  const entry = SCENES[props.scene]
  if (!entry) {
    return (
      <div className="px-4">
        <p className="body3 border border-primary px-3 !text-primary" style={{ lineHeight: "var(--L)" }}>
          Unknown scene “{props.scene}”
        </p>
      </div>
    )
  }
  return <Shell {...props} entry={entry} />
}

const Shell: React.FC<SceneBlockProps & { entry: SceneEntry }> = ({ entry, variant, initialView, title, caption }) => {
  const initial = useMemo(() => {
    const mode = entry.modes.find((m) => m.id === initialView)?.id ?? entry.modes[0].id
    const v = entry.variants?.some((x) => x.id === variant) ? variant! : (entry.defaultVariant ?? entry.variants?.[0]?.id ?? "")
    const view = initialView && !entry.modes.some((m) => m.id === initialView) ? initialView : null
    return { mode, variant: v, view }
  }, [entry, variant, initialView])

  const rootRef = useRef<HTMLElement>(null)
  const viewRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const annRef = useRef<SVGSVGElement>(null)
  const infoRef = useRef<HTMLDivElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const api = useRef<RuntimeApi | null>(null)

  const [status, setStatus] = useState<Status>("idle")
  const [mod, setMod] = useState<SceneModule | null>(null)
  const [st, setSt] = useState<SceneState>({ mode: initial.mode, variant: initial.variant, view: initial.view, moving: false })
  const [viewpoints, setViewpoints] = useState<Viewpoint[]>([])

  // 1. load the scene module once the block is near the viewport
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    let cancelled = false
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        io.disconnect()
        setStatus("loading")
        entry
          .load()
          .then((m) => !cancelled && setMod(() => m))
          .catch((err) => {
            console.error("scene failed to load", err)
            if (!cancelled) setStatus("error")
          })
      },
      { rootMargin: "400px" }
    )
    io.observe(root)
    return () => {
      cancelled = true
      io.disconnect()
    }
  }, [entry])

  // 2. once the module (and its overlay) is rendered, start the runtime
  useEffect(() => {
    if (!mod) return
    const els = {
      root: rootRef.current!,
      view: viewRef.current!,
      canvas: canvasRef.current!,
      ann: annRef.current!,
      info: infoRef.current!,
      overlay: overlayRef.current,
    }
    let cancelled = false
    let started: RuntimeApi | null = null
    import("./runtime")
      .then(({ mountScene }) => mountScene(els, entry, mod, initial, (next) => !cancelled && setSt(next)))
      .then((a) => {
        if (cancelled) return a.dispose()
        started = api.current = a
        setViewpoints(a.viewpoints)
        setStatus("ready")
      })
      .catch((err) => {
        console.error("scene failed to start", err)
        if (!cancelled) setStatus("error")
      })
    return () => {
      cancelled = true
      started?.dispose()
      api.current = null
    }
    // props only set the starting state; the runtime owns state afterwards
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mod])

  const mode = entry.modes.find((m) => m.id === st.mode) ?? entry.modes[0]
  const at = st.moving ? null : st.view
  const immersive = viewpoints.find((v) => v.id === at)?.immersive
  const toolbarViews = viewpoints.filter((v) => !v.hotspot)
  const Overlay = mod?.Overlay
  const [rows, rowsSm] = entry.lines ?? [14, 16]
  // No heading by default: the section the block sits in already names it.
  const heading = title?.trim() || null

  return (
    <figure
      ref={rootRef}
      className={`${s.root} px-4`}
      data-mode={initial.mode}
      data-theme={entry.modes.find((m) => m.id === initial.mode)?.theme}
      style={{ "--sc-rows": rows, "--sc-rows-sm": rowsSm } as React.CSSProperties}
      aria-label={heading ?? entry.label}
    >
      {heading && <p className={`${s.line} ${s.title} body3`}>{heading}</p>}

      <div className={s.ctrls}>
        {entry.modes.length > 1 && (
          <div className={s.seg} role="group" aria-label="Mode">
            {entry.modes.map((m) => (
              <button key={m.id} type="button" aria-pressed={st.mode === m.id} onClick={() => api.current?.setMode(m.id)} disabled={status !== "ready"}>
                {m.label}
              </button>
            ))}
          </div>
        )}
        {!!entry.variants?.length && (
          <div className={s.seg} role="group" aria-label="Variant">
            {entry.variants.map((v) => (
              <button key={v.id} type="button" aria-pressed={st.variant === v.id} onClick={() => api.current?.setVariant(v.id)} disabled={status !== "ready"}>
                {v.label}
              </button>
            ))}
          </div>
        )}
        <div className={s.seg} role="group" aria-label="Viewpoints">
          <button type="button" aria-pressed={at === null && !st.moving} onClick={() => api.current?.goTo("overview")} disabled={status !== "ready"}>
            Overview
          </button>
          {toolbarViews.map((v) => (
            <button key={v.id} type="button" aria-pressed={at === v.id} onClick={() => api.current?.goTo(v.id)}>
              {v.label}
            </button>
          ))}
        </div>
      </div>

      <div className={s.stage}>
        <div className={s.view} ref={viewRef}>
          <canvas ref={canvasRef} />
          <svg className={s.ann} ref={annRef} aria-hidden="true" />
          {viewpoints
            .filter((v) => v.hotspot)
            .map((v) => (
              <button
                key={v.id}
                type="button"
                className={s.spot}
                data-sc-spot={v.id}
                data-side={v.side ?? "right"}
                aria-label={v.label}
                onClick={() => api.current?.goTo(v.id)}
                hidden
              >
                <i />
                <b>{v.label}</b>
              </button>
            ))}
          {Overlay && (
            <div className={s.overlay} ref={overlayRef}>
              <Overlay />
            </div>
          )}
          {!immersive && mode.hint && status === "ready" && <div className={s.hint}>{mode.hint}</div>}
          {status !== "ready" && (
            <div className={s.status}>{status === "error" ? "3D could not start (WebGL unavailable?)" : "⏳ loading 3D…"}</div>
          )}
          <div className={s.info} ref={infoRef} hidden />
        </div>
      </div>

      {caption && <p className={`${s.line} ${s.caption}`}>{caption}</p>}
      {entry.footnote && (
        <p className={`${s.line} ${s.foot}`}>
          {entry.footnote.text}
          {entry.footnote.link && (
            <>
              {" "}
              <a href={entry.footnote.link.href} target="_blank" rel="noreferrer">
                {entry.footnote.link.label} ↗
              </a>
            </>
          )}
        </p>
      )}
    </figure>
  )
}

export default SceneShell
