"use client"

import React, { useState } from "react"
import { TStep } from "@/types/log-sections"
import { imgSrc } from "./media"
import { L, Row, RuledBox, pad } from "./grid"

// Ordered steps: numbered rows (one line each; the active one opens a 2-line note) with prev / next,
// and the active step's image beside them (above on phones). Image frame: 10 / 14 ruled lines.
export const StepsBlock: React.FC<{ steps: TStep[]; caption?: string | null }> = ({ steps, caption }) => {
  const [active, setActive] = useState(0)
  const hasImages = steps.some((s) => s.image?.url)
  const step = steps[active]
  const go = (i: number) => setActive(Math.max(0, Math.min(steps.length - 1, i)))

  return (
    <figure className={`grid grid-cols-1 gap-x-4 px-4 ${hasImages ? "lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : ""}`} style={{ rowGap: 0 }}>
      {hasImages && (
        <div className="mb-[var(--L)] flex h-[calc(var(--L)*10)] items-center justify-center border border-primary sm:h-[calc(var(--L)*14)] lg:mb-0">
          {step?.image?.url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={step._key} src={imgSrc(step.image, 1800)} alt={step.image.alt ?? step.title} className="h-full w-full object-contain" />
          ) : (
            <span className="body1 !text-primary opacity-40">{pad(active + 1)}</span>
          )}
        </div>
      )}

      <div>
        <RuledBox>
          {steps.map((s, i) => (
            <div key={s._key} className={`duration-300 ${active === i ? "bg-secondary" : ""}`}>
              <Row className="gap-0">
                <button
                  type="button"
                  onClick={() => setActive(i)}
                  aria-current={active === i ? "step" : undefined}
                  className="flex h-full min-w-0 flex-1 items-center text-left"
                >
                  <span
                    className={`body3 flex h-full shrink-0 items-center justify-center border-r border-primary font-bold ${active === i ? "bg-primary !text-tertiary" : "!text-primary"}`}
                    style={{ width: L(1.5) }}
                  >
                    {pad(i + 1)}
                  </span>
                  <span className="body3 truncate px-3 font-bold">{s.title}</span>
                </button>
              </Row>
              {s.text && active === i && (
                <Row lines={2} className="items-start px-3">
                  <p className="body3 line-clamp-2 opacity-80" style={{ lineHeight: L(1) }}>
                    {s.text}
                  </p>
                </Row>
              )}
            </div>
          ))}
          <Row className="justify-between gap-0">
            <button
              type="button"
              onClick={() => go(active - 1)}
              disabled={active === 0}
              className="body4 flex h-full items-center border-r border-primary px-3 uppercase tracking-wide !text-primary hover:bg-secondary disabled:opacity-30"
            >
              ← prev
            </button>
            <span className="body4 uppercase tracking-wide !text-primary" aria-live="polite">
              {pad(active + 1)} / {pad(steps.length)}
            </span>
            <button
              type="button"
              onClick={() => go(active + 1)}
              disabled={active === steps.length - 1}
              className="body4 flex h-full items-center border-l border-primary px-3 uppercase tracking-wide !text-primary hover:bg-secondary disabled:opacity-30"
            >
              next →
            </button>
          </Row>
        </RuledBox>
      </div>
      {caption && (
        <p className="body4 truncate uppercase tracking-wide !text-primary lg:col-span-2" style={{ height: L(1), lineHeight: L(1) }}>
          {caption}
        </p>
      )}
    </figure>
  )
}
