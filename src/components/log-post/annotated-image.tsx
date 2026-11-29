"use client"

import React, { useState } from "react"
import { TAsset } from "@/types/log-sections"
import { imgSrc } from "./media"
import { HL, L, Row, RuledBox } from "./grid"

type Pin = { _key: string; x: number; y: number; title: string; note?: string | null; zoom?: number | null }

// Lens size as a fraction of the image width, and its aspect ratio
const LENS_W = 0.4
const LENS_R = 1.6

// Image with numbered pins. Hover/tap a pin (or its note) → the pin highlights, a frame marks the
// area being magnified, and a loupe on the image shows that area enlarged, joined to the pin by a
// line — so the zoomed view always sits next to the spot it comes from.
export const AnnotatedImage: React.FC<{ image: TAsset; pins: Pin[]; caption?: string | null }> = ({ image, pins, caption }) => {
  const [active, setActive] = useState<number | null>(pins.length ? 0 : null)
  const ratio = image.dims?.aspectRatio ?? 4 / 3
  const src = imgSrc(image, 2400)
  const pin = active !== null ? pins[active] : null
  const zoom = pin?.zoom && pin.zoom > 1 ? pin.zoom : 3

  // Frame on the image = the region the lens shows (in % of the image box)
  const frameW = (LENS_W / zoom) * 100
  const frameH = ((LENS_W / zoom / LENS_R) * ratio) * 100
  // Lens box in % of the image box, placed in the quadrant away from the pin
  const lensW = LENS_W * 100
  const lensH = (LENS_W / LENS_R) * ratio * 100
  const lensLeft = pin ? (pin.x < 50 ? 100 - lensW - 3 : 3) : 0
  const lensTop = pin ? (pin.y < 50 ? 100 - lensH - 3 : 3) : 0
  // The enlarged image inside the lens, in % of the lens box
  const innerW = (zoom / LENS_W) * 100
  const innerH = innerW * (LENS_R / ratio)

  return (
    <figure className="grid grid-cols-1 gap-x-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" style={{ rowGap: 0 }}>
      {/* Image + pins + loupe — 14 lines tall, image keeps its own aspect ratio */}
      <div className="flex items-center justify-center px-4 lg:pr-0" style={{ height: L(14) }}>
        <div className="relative max-h-full" style={{ aspectRatio: ratio, width: `min(100%, calc(${L(14)} * ${ratio}))` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={image.alt ?? caption ?? ""} className="h-full w-full object-contain" />

          {pin && (
            <>
              {/* line from the magnified area to the loupe */}
              <svg className="pointer-events-none absolute inset-0 z-20 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
                <line
                  x1={pin.x}
                  y1={pin.y}
                  x2={lensLeft + lensW / 2}
                  y2={lensTop + lensH / 2}
                  className="stroke-primary"
                  strokeWidth={1.5}
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              {/* frame: the area being magnified */}
              <div
                className="pointer-events-none absolute z-20 duration-300"
                style={{
                  left: `${pin.x - frameW / 2}%`,
                  top: `${pin.y - frameH / 2}%`,
                  width: `${frameW}%`,
                  height: `${frameH}%`,
                  border: "2px solid var(--primary-default)",
                  background: "color-mix(in srgb, var(--primary-default) 12%, transparent)",
                }}
                aria-hidden
              />
              {/* loupe */}
              <div
                className="pointer-events-none absolute z-20 overflow-hidden bg-tertiary shadow-[0_4px_14px_rgba(0,0,0,0.25)] duration-300"
                style={{
                  left: `${lensLeft}%`,
                  top: `${lensTop}%`,
                  width: `${lensW}%`,
                  height: `${lensH}%`,
                  border: "2px solid var(--primary-default)",
                }}
                aria-hidden
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt=""
                  className="absolute max-w-none"
                  style={{
                    width: `${innerW}%`,
                    height: `${innerH}%`,
                    left: `${50 - (pin.x / 100) * innerW}%`,
                    top: `${50 - (pin.y / 100) * innerH}%`,
                  }}
                />
                <span className="body4 absolute left-0 top-0 bg-primary px-2 font-bold !text-tertiary">
                  {(active ?? 0) + 1} · ×{zoom}
                </span>
              </div>
            </>
          )}

          {pins.map((p, i) => (
            <button
              key={p._key}
              type="button"
              aria-label={`${i + 1}: ${p.title}`}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onClick={() => setActive(i)}
              // the active pin shrinks to a dot so the frame around it stays visible
              className={`body4 absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white font-bold shadow-[0_2px_6px_rgba(0,0,0,0.35)] duration-300 ${
                active === i ? "z-30 h-3 w-3 bg-primary text-[0px]" : "z-10 h-7 w-7 bg-tertiary !text-primary sm:h-8 sm:w-8"
              }`}
              style={{ left: `${p.x}%`, top: `${p.y}%` }}
            >
              {i + 1}
            </button>
          ))}
        </div>
      </div>

      {/* Notes */}
      <div className="px-4 lg:pl-0">
        <RuledBox>
          {pins.map((p, i) => (
            <div
              key={p._key}
              onMouseEnter={() => setActive(i)}
              className={`cursor-default duration-300 ${active === i ? HL : ""}`}
            >
              <Row className="gap-0">
                <span className="body3 flex h-full shrink-0 items-center justify-center border-r border-primary font-bold !text-primary" style={{ width: L(1) }}>
                  {i + 1}
                </span>
                <span className="body3 truncate px-3 font-bold">{p.title}</span>
              </Row>
              {p.note && active === i && (
                <Row lines={2} className="items-start px-3" style={{ marginLeft: L(1) }}>
                  <p className="body3 line-clamp-2 opacity-80" style={{ lineHeight: L(1) }}>
                    {p.note}
                  </p>
                </Row>
              )}
            </div>
          ))}
        </RuledBox>
      </div>
      {caption && (
        <p className="body4 truncate px-4 uppercase tracking-wide !text-primary lg:col-span-2" style={{ height: L(1), lineHeight: L(1) }}>
          {caption}
        </p>
      )}
    </figure>
  )
}
