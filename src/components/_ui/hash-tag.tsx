"use client"

import React, { useEffect, useTransition } from "react"
import { useRouter } from "next/navigation"

// A tool tag (#WebXR). Clicking it searches the logs for that tag on home.
// It's a span, not a link, so it can sit inside a card that is itself a link.
// With `href` and `children` it becomes any other filter on a card (the category boxes).
const HashTag: React.FC<{ label: string; className?: string; href?: string; children?: React.ReactNode }> = ({
  label,
  className = "",
  href = `/?q=${encodeURIComponent(`#${label}`)}#logs`,
  children,
}) => {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  // Ghost the page while the results load, like the categories do (see [data-logs-loading] in globals.css)
  useEffect(() => {
    if (!isPending) return
    document.documentElement.dataset.logsLoading = ""
    return () => {
      delete document.documentElement.dataset.logsLoading
    }
  }, [isPending])
  const go = (e: React.SyntheticEvent) => {
    e.preventDefault()
    e.stopPropagation()
    startTransition(() => router.push(href))
  }
  return (
    <span
      role="link"
      tabIndex={0}
      aria-label={children ? `Show ${label} logs` : `Search logs for #${label}`}
      onClick={go}
      onKeyDown={(e) => e.key === "Enter" && go(e)}
      className={`shrink-0 cursor-pointer whitespace-nowrap ${children ? "" : "body3 -mx-1 px-1 ![color:var(--primary-ink)] hover:bg-secondary"} ${className}`}
    >
      {children ?? `#${label}`}
    </span>
  )
}

export default HashTag
