"use client"

import React, { useEffect, useState } from "react"

const rows = (group: string) => Array.from(document.querySelectorAll<HTMLDetailsElement>(`details[data-fold="${group}"]`))

/** "Open all" / "Close all" beside a section heading whose subsections start closed. */
export const FoldAll: React.FC<{ group: string; title: string }> = ({ group, title }) => {
  const [allOpen, setAllOpen] = useState(false)

  // rows can also be opened one by one (or by the search), so follow what they really are
  useEffect(() => {
    const list = rows(group)
    const sync = () => setAllOpen(list.every((d) => d.open))
    sync()
    list.forEach((d) => d.addEventListener("toggle", sync))
    return () => list.forEach((d) => d.removeEventListener("toggle", sync))
  }, [group])

  const label = allOpen ? "Close all" : "Open all"
  return (
    <button
      type="button"
      onClick={() => rows(group).forEach((d) => (d.open = !allOpen))}
      aria-label={`${label}: ${title}`}
      className="body4 mr-4 shrink-0 self-center border border-primary bg-tertiary px-2 py-[2px] !text-primary hover:bg-secondary"
    >
      {label}
    </button>
  )
}
