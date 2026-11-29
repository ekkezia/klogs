"use client"

import React, { useEffect, useRef, useState } from "react"
import { TAsset, TModelHotspot, TModelView } from "@/types/log-sections"
import { imgSrc } from "./media"
import { L, Row, RuledBox } from "./grid"

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      "model-viewer": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & Record<string, any>
    }
  }
}

type Props = {
  fileUrl: string
  poster?: TAsset | null
  caption?: string | null
  autoRotate?: boolean | null
  hotspots?: TModelHotspot[] | null
  views?: TModelView[] | null
}

// Rotatable / zoomable .glb model (Google <model-viewer>), 14 lines tall.
// Optional: numbered hotspots (like annotatedImageBlock) with their notes beside the model, and a
// one-line row of saved camera views.
export const ModelBlock: React.FC<Props> = ({ fileUrl, poster, caption, autoRotate = true, hotspots, views }) => {
  const [ready, setReady] = useState(false)
  const [active, setActive] = useState<number | null>(hotspots?.length ? 0 : null)
  const [view, setView] = useState<number | null>(null)
  const mv = useRef<HTMLElement & { cameraOrbit?: string; cameraTarget?: string; resetTurntableRotation?: (theta?: number) => void }>(null)
  const pins = (hotspots ?? []).filter((h) => h.position)
  const cams = (views ?? []).filter((v) => v.cameraOrbit)

  useEffect(() => {
    import("@google/model-viewer").then(() => setReady(true))
  }, [])

  const goView = (i: number) => {
    const el = mv.current
    if (!el) return
    setView(i)
    const v = cams[i]
    el.setAttribute("camera-orbit", v.cameraOrbit)
    el.setAttribute("camera-target", v.cameraTarget || "auto auto auto")
    // auto-rotate turns the model on a turntable; undo that so the saved view means what it says
    el.resetTurntableRotation?.(0)
  }
  const rotating = autoRotate && view === null

  return (
    <figure className={`grid grid-cols-1 gap-x-4 px-4 ${pins.length ? "lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : ""}`} style={{ rowGap: 0 }}>
      <div className="min-w-0">
        {cams.length > 0 && (
          <div className="flex flex-wrap" role="group" aria-label="Camera views">
            {cams.map((v, i) => (
              <button
                key={v._key}
                type="button"
                aria-pressed={view === i}
                onClick={() => goView(i)}
                className={`body4 -ml-px flex items-center border border-primary px-3 uppercase tracking-wide first:ml-0 ${
                  view === i ? "bg-primary !text-tertiary" : "!text-primary hover:bg-secondary"
                }`}
                style={{ height: L(1) }}
              >
                {v.label}
              </button>
            ))}
          </div>
        )}
        <div className="relative border border-primary" style={{ height: L(14) }}>
          {ready ? (
            <model-viewer
              ref={mv}
              src={fileUrl}
              poster={imgSrc(poster) || undefined}
              camera-controls=""
              touch-action="pan-y"
              interpolation-decay="120"
              {...(rotating ? { "auto-rotate": "" } : {})}
              shadow-intensity="0.6"
              style={{ width: "100%", height: "100%", background: "transparent" }}
            >
              {pins.map((h, i) => (
                <button
                  key={h._key}
                  slot={`hotspot-${i + 1}`}
                  type="button"
                  data-position={h.position}
                  data-normal={h.normal || undefined}
                  data-visibility-attribute="visible"
                  aria-label={`${i + 1}: ${h.title}`}
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onClick={() => setActive(i)}
                  className={`body4 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white font-bold shadow-[0_2px_6px_rgba(0,0,0,0.35)] duration-300 sm:h-8 sm:w-8 ${
                    active === i ? "scale-125 bg-primary !text-tertiary" : "bg-tertiary !text-primary"
                  }`}
                >
                  {i + 1}
                </button>
              ))}
            </model-viewer>
          ) : (
            <div className="body3 flex h-full items-center justify-center opacity-60">⏳ loading 3D…</div>
          )}
          <span className="body4 pointer-events-none absolute bottom-2 right-3 uppercase !text-primary opacity-70">drag to rotate · scroll to zoom</span>
        </div>
      </div>

      {pins.length > 0 && (
        <div className="mt-[var(--L)] lg:mt-0">
          <RuledBox>
            {pins.map((h, i) => (
              <div key={h._key} onMouseEnter={() => setActive(i)} className={`cursor-default duration-300 ${active === i ? "bg-secondary" : ""}`}>
                <Row className="gap-0">
                  <button
                    type="button"
                    onClick={() => setActive(i)}
                    className="body3 flex h-full shrink-0 items-center justify-center border-r border-primary font-bold"
                    style={{ width: L(1) }}
                    aria-label={`Show note ${i + 1}`}
                  >
                    {i + 1}
                  </button>
                  <span className="body3 truncate px-3 font-bold">{h.title}</span>
                </Row>
                {h.note && active === i && (
                  <Row lines={2} className="items-start px-3">
                    <p className="body3 line-clamp-2 opacity-80" style={{ lineHeight: L(1) }}>
                      {h.note}
                    </p>
                  </Row>
                )}
              </div>
            ))}
          </RuledBox>
        </div>
      )}
      {caption && (
        <p className="body4 truncate uppercase tracking-wide !text-primary lg:col-span-2" style={{ height: L(1), lineHeight: L(1) }}>
          {caption}
        </p>
      )}
    </figure>
  )
}
