import React from "react"
import LogsCategoryBar from "@/components/_ui/logs-category-bar"
import { TLogCategory } from "@/types/log-types"
import LinesBackground from "@/components/_ui/lines-background"
import LogsCard from "@/components/_ui/logs-card"
import fetchAllLogs from "@/lib/data/fetch-all-logs"
import searchLogIds from "@/lib/data/search-logs"

// The logs list (category bar + cards). Rendered under the clock on the home page;
// /logs redirects to /#logs (see next.config.mjs).
const LogsIndex = async ({ category, q }: { category?: string; q?: string }) => {
  const query = q?.trim() ?? ""
  const [logs, matches] = await Promise.all([fetchAllLogs(), query ? searchLogIds(query) : Promise.resolve(null)])

  if (!logs || logs.length === 0) {
    return (
      <div className="relative">
        <LinesBackground size="line1" />
        <div className="body1 absolute h-line1 w-full text-primary sm:h-line1-sm">No logs found 😭</div>
      </div>
    )
  }

  // Counts follow the search; without one, everything matches
  const isMatch = (l: (typeof logs)[number]) => !matches || Boolean(l._id && matches.has(l._id))

  // Collect every category used by at least one log (a log can have several). Categories with no
  // match stay in the bar with a 0, so it doesn't jump around while you type.
  const byKey = new Map<string, TLogCategory & { count: number }>()
  for (const log of logs) {
    for (const c of log.categories ?? []) {
      const key = c.slug ?? c.title
      const prev = byKey.get(key)
      byKey.set(key, { ...c, count: (prev?.count ?? 0) + (isMatch(log) ? 1 : 0) })
    }
  }
  const categories = Array.from(byKey.values()).sort(
    (a, b) => (a.order ?? 999) - (b.order ?? 999) || a.title.localeCompare(b.title)
  )
  // Not a Sanity category: computed from each log's "Working with AI" diagram, so it can't go stale.
  // One filter for both kinds; each log's header says which kind (built with AI agents / AI in the work).
  const AI_KEY = "ai"
  const usesAI = (l: (typeof logs)[number]) => Boolean(l.builtWithAI || l.aiInWork)
  const aiCount = logs.filter((l) => usesAI(l) && isMatch(l)).length
  if (logs.some(usesAI)) categories.push({ title: "AI", emoji: "✦", slug: AI_KEY, order: 9999, count: aiCount } as TLogCategory & { count: number })
  const active = category
  const inCategory = !active
    ? logs
    : active === AI_KEY
      ? logs.filter(usesAI)
      : logs.filter((l) => (l.categories ?? []).some((c) => (c.slug ?? c.title) === active))
  // Search from the top bar narrows it further
  const shown = inCategory.filter(isMatch)

  return (
    // At least a screen tall, so a short (filtered) list can still scroll up to sit right under the top bar
    <div className="relative min-h-[calc(100vh-var(--h-line1)*2)] sm:min-h-[calc(100vh-var(--h-line1-sm)*2)]">
      <LinesBackground size="line1" />

      {/* Category filter — one ruled row; only shows once logs have categories */}
      {/* Bar + list. When the bar snaps to a side, this becomes a row (see [data-logs-layout] in globals.css) */}
      <div data-logs-layout className="relative">
      {categories.length > 0 && <LogsCategoryBar categories={categories} active={active} total={logs.filter(isMatch).length} q={query || undefined} />}


      {/* Gaps and padding are one line tall so cards stay on the dashed grid */}
      <div data-logs-grid className="relative grid grid-cols-1 gap-[36px] px-3 py-line1 sm:gap-[48px] sm:p-line1-sm md:grid-cols-2 lg:grid-cols-1">
        {shown.map((log, idx) => (
          <LogsCard log={log} index={logs.indexOf(log)} key={log._id ?? idx} />
        ))}
      </div>
      </div>
    </div>
  )
}

export default LogsIndex
