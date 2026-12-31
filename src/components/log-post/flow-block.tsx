import React from "react"
import { EDGE, HL, L, Row, RuledBox, pad } from "./grid"
import { TFlowBlock, TFlowStep } from "@/types/log-sections"

// A diagram of steps in a row, measured in ruled lines like everything else on the page.
//  - workflow: who did each stage (me / team / AI), the tool, and loop-backs where the work
//    went back to an earlier stage.
//  - pipeline: a system diagram (input → model → script → storage → frontend).
// From lg up the steps sit side by side with loop brackets under them; below lg they stack,
// and the loops become a list.

const ACTOR_LABEL: Record<string, string> = {
  me: "me",
  team: "team",
  ai: "✦ AI",
  device: "device",
  model: "model",
  code: "code",
  data: "data",
  web: "web",
}

const ActorChip: React.FC<{ actor?: string | null }> = ({ actor }) => {
  if (!actor) return null
  const label = ACTOR_LABEL[actor] ?? actor
  const style =
    actor === "ai"
      ? "bg-primary !text-tertiary"
      : actor === "team"
        ? "border border-dashed border-primary !text-primary"
        : "border border-primary !text-primary"
  return <span className={`body4 shrink-0 px-2 py-[1px] uppercase ${style}`}>{label}</span>
}

// lines per step: header, label, note x3, tool
const NOTE_LINES = 3

const StepCell: React.FC<{ step: TFlowStep; i: number; last: boolean; arrow: boolean; noteLines?: number; showTool?: boolean }> = ({ step, i, last, arrow, noteLines = NOTE_LINES, showTool = true }) => (
  <div className="relative min-w-0 border-r border-primary">
    <Row className={`justify-between gap-2 px-3 ${HL}`}>
      <span className="body3 font-bold !text-primary">{pad(i + 1)}</span>
      <ActorChip actor={step.actor} />
    </Row>
    <Row className="px-3">
      <span className="body3 truncate font-bold" title={step.label}>
        {step.label}
      </span>
    </Row>
    <Row lines={noteLines} className="items-start px-3">
      <p className="body3 opacity-80" style={{ lineHeight: L(1), display: "-webkit-box", WebkitLineClamp: noteLines, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
        {step.note}
      </p>
    </Row>
    {showTool && (
    <Row className="gap-1 overflow-hidden px-3">
      {(step.tool ?? "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .map((t) => (
          <span key={t} className="body4 shrink-0 truncate uppercase tracking-wide !text-primary">
            {t}
          </span>
        ))
        .reduce<React.ReactNode[]>((acc, el, k) => (k ? [...acc, <span key={`d${k}`} className="body4 !text-primary">·</span>, el] : [el]), [])}
    </Row>
    )}
    {/* arrow on the boundary, level with the label. Its background only interrupts the vertical
        border; it stays shorter than the row so it never covers the ruled lines */}
    {arrow && !last && (
      <span aria-hidden className="body3 absolute right-0 z-10 flex translate-x-1/2 items-center bg-tertiary px-[2px] font-bold leading-none !text-primary" style={{ top: L(1.25), height: L(0.5) }}>
        →
      </span>
    )}
  </div>
)

// Bracket from step `to` back to step `from` (1-based), drawn under the row: a U shape whose
// left end is the arrow head. Each loop gets its own ruled line so labels never overlap.
const LoopRow: React.FC<{ n: number; from: number; to: number; label?: string | null }> = ({ n, from, to, label }) => {
  const a = Math.min(from, to)
  const b = Math.max(from, to)
  const left = ((a - 0.5) / n) * 100
  const width = ((b - a) / n) * 100
  const back = to < from
  return (
    <div className="relative" style={{ height: L(1) }}>
      <div
        className="absolute"
        style={{ left: `${left}%`, width: `${width}%`, top: 0, height: "55%", borderStyle: "solid", borderColor: "var(--primary-default)", borderWidth: "0 2px 2px 2px" }}
      />
      {/* head on the target end */}
      <span aria-hidden className="absolute text-[11px] leading-none !text-primary" style={{ left: `calc(${back ? left : left + width}% - 5px)`, top: -2 }}>
        ▲
      </span>
      {label && (
        <span className="body4 absolute truncate bg-tertiary px-2 uppercase tracking-wide !text-primary" style={{ left: `${left + width / 2}%`, top: "55%", transform: "translate(-50%, -50%)", maxWidth: `${Math.max(width, 18)}%`, lineHeight: L(0.5) }}>
          ↺ {label}
        </span>
      )}
    </div>
  )
}

// Group brackets above the row (e.g. "Part 1: hand tracking" over steps 1–2).
const Groups: React.FC<{ steps: TFlowStep[] }> = ({ steps }) => {
  const n = steps.length
  const runs: { name: string; a: number; b: number }[] = []
  steps.forEach((s, i) => {
    const g = s.group?.trim()
    if (!g) return
    const prev = runs[runs.length - 1]
    if (prev && prev.name === g && prev.b === i - 1) prev.b = i
    else runs.push({ name: g, a: i, b: i })
  })
  if (!runs.length) return null
  return (
    <div className="relative hidden lg:block" style={{ height: L(1) }}>
      {runs.map((r) => (
        <div key={`${r.name}${r.a}`} className="absolute" style={{ left: `${(r.a / n) * 100}%`, width: `${((r.b - r.a + 1) / n) * 100}%`, top: 0, bottom: 0 }}>
          <div className="absolute inset-x-3 bottom-0" style={{ height: "35%", borderStyle: "solid", borderColor: "var(--primary-default)", borderWidth: "2px 2px 0 2px" }} />
          <span className="body4 absolute left-5 top-1/2 max-w-[80%] -translate-y-1/2 truncate bg-tertiary px-1 uppercase tracking-wide !text-primary">{r.name}</span>
        </div>
      ))}
    </div>
  )
}

export const FlowBlock: React.FC<TFlowBlock> = ({ title, steps = [], loops = [], caption, variant }) => {
  if (!steps?.length) return null
  const n = steps.length
  const anyTool = steps.some((s) => s.tool?.trim())
  const validLoops = (loops ?? []).filter((l) => l.from >= 1 && l.to >= 1 && l.from <= n && l.to <= n && l.from !== l.to)
  return (
    <figure>
      {title && (
        <p className="body4 px-4 uppercase tracking-wide !text-primary" style={{ height: L(1), lineHeight: L(1) }}>
          {variant === "pipeline" ? "⇢ " : "✦ "}
          {title}
        </p>
      )}

      {/* wide: side by side */}
      <div className="hidden lg:block">
        <Groups steps={steps} />
        <div className={EDGE}>
          <RuledBox className="grid border-l border-primary" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
            {steps.map((s, i) => (
              <StepCell key={s._key ?? i} step={s} i={i} last={i === n - 1} arrow showTool={anyTool} />
            ))}
          </RuledBox>
        </div>
        {validLoops.map((l) => (
          <LoopRow key={l._key ?? `${l.from}-${l.to}`} n={n} from={l.from} to={l.to} label={l.label} />
        ))}
      </div>

      {/* narrow: stacked */}
      <div className="lg:hidden">
        <div className={EDGE}>
          <RuledBox className="grid grid-cols-1 border-l border-primary sm:grid-cols-2">
            {steps.map((s, i) => (
              <StepCell key={s._key ?? i} step={s} i={i} last arrow={false} noteLines={2} showTool={!!s.tool?.trim()} />
            ))}
          </RuledBox>
        </div>
        {validLoops.map((l) => (
          <p key={l._key ?? `${l.from}-${l.to}`} className="body4 truncate px-4 uppercase tracking-wide !text-primary" style={{ height: L(1), lineHeight: L(1) }}>
            ↺ {pad(l.from)} → {pad(l.to)}
            {l.label ? ` · ${l.label}` : ""}
          </p>
        ))}
      </div>

      {caption && (
        <p className="body4 truncate px-4 uppercase tracking-wide !text-primary" style={{ height: L(1), lineHeight: L(1) }}>
          {caption}
        </p>
      )}
    </figure>
  )
}
