"use client"

import React, { useEffect, useRef, useState } from "react"
import { NoteText } from "./fact-value"
import { QuoteText } from "./grid"

/**
 * Splits a caption into words. A phrase between stars is highlighted (e.g. a second language) and
 * can carry a translation after a bar, shown as a tooltip: "but *bukan itu|not that*. I need".
 */
const toWords = (caption: string) => {
  let at = 0
  return caption.split("*").flatMap((chunk, i) => {
    const accent = i % 2 === 1
    const [phrase, note] = accent ? chunk.split("|") : [chunk]
    return (accent ? [phrase] : phrase.match(/\S+\s*|\s+/g) ?? []).map((text) => {
      const start = at
      at += text.length
      return { text, start, accent, note }
    })
  })
}

/**
 * A line you can hear: an uploaded audio file whose caption lights up as it plays, like
 * subtitles. Words are timed by their place in the sentence, so there's nothing to time by hand.
 */
export const SpokenQuote: React.FC<{ src: string; caption: string }> = ({ src, caption }) => {
  const ref = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const words = toWords(caption)
  const length = words.reduce((n, w) => n + w.text.length, 0)

  // timeupdate only fires a few times a second, too slow for words, so follow every frame while playing
  useEffect(() => {
    if (!playing) return
    let id = requestAnimationFrame(function tick() {
      const a = ref.current
      if (a?.duration) setProgress(a.currentTime / a.duration)
      id = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(id)
  }, [playing])

  const toggle = () => {
    const a = ref.current
    if (!a) return
    if (a.paused) a.play().catch(() => setPlaying(false))
    else a.pause()
  }

  return (
    <blockquote>
      <QuoteText>
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Pause" : "Play this line"}
          className="mr-3 inline-flex h-6 w-6 cursor-pointer items-center justify-center bg-primary align-middle font-sans text-[11px] leading-none text-tertiary hover:bg-secondary hover:text-primary"
        >
          {playing ? "❚❚" : "▶"}
        </button>
        “
        {words.map((w, i) => (
          <span
            key={i}
            className={`transition-opacity duration-150 ${playing && w.start > progress * length ? "opacity-30" : ""}`}
          >
            {w.accent ? <NoteText text={w.text} note={w.note} className={`accent ${w.note ? "cursor-help" : ""}`} /> : w.text}
          </span>
        ))}
        ”
      </QuoteText>
      <audio
        ref={ref}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setProgress(0)}
      />
    </blockquote>
  )
}
