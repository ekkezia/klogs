"use client"

import React, { useEffect, useState } from "react"
import DockableNav, { NavItem } from "@/components/_ui/dockable-nav"
import { emojiFor } from "@/lib/section-emoji"

// The section index on a log post: the same movable list as the home page's categories.
// It starts on the left on desktop (folded into one line on phones), lights up the section
// you're reading, and jumps to a section on click.

export type IndexSection = { key: string; n: number; title: string }

const TOP = "log-top"


export const LogSectionIndex: React.FC<{ sections: IndexSection[] }> = ({ sections }) => {
  const [active, setActive] = useState<string>(TOP)

  // Light up the last section whose top has scrolled past the upper third of the window
  useEffect(() => {
    const onScroll = () => {
      const line = window.innerHeight / 3
      let current = TOP
      for (const s of sections) {
        const el = document.getElementById(s.key)
        if (el && el.getBoundingClientRect().top <= line) current = s.key
      }
      setActive(current)
    }
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [sections])

  if (sections.length < 2) return null

  const items: NavItem[] = [
    { key: TOP, emoji: "🗒️", label: "Overview", href: `#${TOP}` },
    ...sections.map((s) => ({ key: s.key, emoji: emojiFor(s.title, s.n), label: s.title, href: `#${s.key}` })),
  ]

  return (
    <DockableNav
      items={items}
      activeKey={active}
      owner="index"
      storageKey="klogs-index-mode"
      defaultMode="left"
      name="sections"
      // the bar is one line1 tall; pad it to two of the post's (shorter) ruled lines so the text stays on them
      inlineClassName="mb-[calc(var(--L)*2-var(--h-line1))] sm:mb-[calc(var(--L)*2-var(--h-line1-sm))]"
      onPick={(item, e) => {
        e.preventDefault()
        if (item.key === TOP) window.scrollTo({ top: 0, behavior: "smooth" })
        else document.getElementById(item.key)?.scrollIntoView({ behavior: "smooth", block: "start" })
        history.replaceState(null, "", item.key === TOP ? location.pathname : `#${item.key}`)
        setActive(item.key)
      }}
    />
  )
}
