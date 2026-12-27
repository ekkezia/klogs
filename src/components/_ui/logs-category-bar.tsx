"use client"

import React, { useEffect, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { TLogCategory } from "@/types/log-types"
import { lineSize } from "@/lib/dock-store"
import DockableNav, { NavItem } from "./dockable-nav"

// The logs' category filter on the home page — a movable list (see dockable-nav.tsx).

const ALL_EMOJI = "🗂️"

const LogsCategoryBar: React.FC<{
  categories: (TLogCategory & { count: number })[]
  active?: string
  total: number
  q?: string // current search, kept when switching category
}> = ({ categories, active: activeProp, total, q }) => {
  // Instant feedback while the filtered list loads: the clicked category lights up at once,
  // and the logs go ghosted (see [data-logs-loading] in globals.css) until the new list arrives
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [pendingKey, setPendingKey] = useState<string | null | undefined>(undefined) // null = "All"
  const active = pendingKey !== undefined ? pendingKey ?? undefined : activeProp
  useEffect(() => setPendingKey(undefined), [activeProp, q])
  useEffect(() => {
    if (isPending) document.documentElement.dataset.logsLoading = ""
    else delete document.documentElement.dataset.logsLoading
    return () => {
      delete document.documentElement.dataset.logsLoading
    }
  }, [isPending])

  const hrefFor = (key: string | null) => {
    const params = new URLSearchParams()
    if (key) params.set("category", key)
    if (q) params.set("q", q)
    const qs = params.toString()
    return `/${qs ? `?${qs}` : ""}#logs`
  }

  const items: NavItem[] = [
    { key: "all", emoji: ALL_EMOJI, label: "All", meta: total, href: hrefFor(null) },
    ...categories.map((c) => {
      const key = c.slug ?? c.title
      return { key, emoji: c.emoji ?? "•", label: c.title, meta: c.count, href: hrefFor(key), disabled: c.count === 0 }
    }),
  ]

  return (
    <DockableNav
      items={items}
      activeKey={active ?? "all"}
      owner="categories"
      storageKey="klogs-categories-mode"
      name="categories"
      onPick={(item, e) => {
        // Switch filter in a transition so the page can show the loading state
        e.preventDefault()
        setPendingKey(item.key === "all" ? null : item.key)
        startTransition(() => router.replace(item.href, { scroll: false }))
        // Picked from the clock screen (bar peeking at the bottom)? Bring the logs up
        const logs = document.getElementById("logs")
        if (logs && logs.getBoundingClientRect().top > lineSize() * 2)
          requestAnimationFrame(() => logs.scrollIntoView({ behavior: "smooth", block: "start" }))
      }}
    />
  )
}

export default LogsCategoryBar
