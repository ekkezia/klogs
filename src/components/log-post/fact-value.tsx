"use client"

import React, { useState } from "react"
import { TFact } from "@/types/log-sections"
import { LINK } from "./grid"

// A fact's value. Plain facts are just text; facts with `parts` render each part in order,
// separated by " · ", with a link and an optional hover note (tooltip) per part.
// The tooltip is position:fixed so the truncating cell around it can't clip it.
export const FactValue: React.FC<{ fact: TFact }> = ({ fact }) => {
  const parts = fact.parts?.filter((p) => p?.text)
  if (!parts?.length) return <>{fact.value}</>
  return (
    <>
      {parts.map((p, i) => (
        <React.Fragment key={p._key ?? i}>
          {i > 0 && <span className="opacity-60"> · </span>}
          <NoteText text={p.text} url={p.url} note={p.note} />
        </React.Fragment>
      ))}
    </>
  )
}

/** Text with an optional link and an optional tooltip (hover, tap or keyboard focus). */
export const NoteText: React.FC<{ text: string; url?: string | null; note?: string | null; className?: string }> = ({ text, url, note, className }) => {
  const [tip, setTip] = useState<{ x: number; y: number } | null>(null)
  const show = (e: React.SyntheticEvent<HTMLElement>) => {
    if (!note) return
    const r = e.currentTarget.getBoundingClientRect()
    // stay on screen: short notes are narrower than the 320px maximum (≈8px a letter, plus padding)
    const width = Math.min(320, note.length * 8 + 26)
    setTip({ x: Math.min(r.left, window.innerWidth - width - 16), y: r.bottom + 6 })
  }
  const hide = () => setTip(null)
  const label = url ? (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className={LINK}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      aria-describedby={note ? `tip-${text}` : undefined}
    >
      {text}↗
    </a>
  ) : (
    <span
      className={className}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      onClick={show}
      tabIndex={note ? 0 : undefined}
      aria-describedby={note ? `tip-${text}` : undefined}
    >
      {text}
    </span>
  )
  return (
    <>
      {label}
      {note && (
        <span
          id={`tip-${text}`}
          role="tooltip"
          className="body4 pointer-events-none fixed z-50 block w-max max-w-[320px] whitespace-normal border border-primary bg-tertiary px-3 py-2 font-normal normal-case tracking-normal"
          style={{ left: tip?.x ?? -9999, top: tip?.y ?? -9999, lineHeight: 1.5, visibility: tip ? "visible" : "hidden" }}
        >
          {note}
        </span>
      )}
    </>
  )
}
