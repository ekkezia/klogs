"use client"

import { useLogTitleContext } from "@/contexts/log-title-context"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Suspense, useEffect, useRef, useState } from "react"

// The top bar shows the page's title and doubles as a search box.
// - Home: type and the logs below filter as you go (searches all the text in every log).
// - A log post: finds text inside that post — matches highlight, Enter / Shift+Enter step through them.
// - Any other page: type, press Enter → home with the results.
// Cmd/Ctrl+F jumps into the box (press it again inside the box for the browser's own find).
// Esc or the ✖️ clears the search and puts the title back.

const DEBOUNCE_MS = 300
const HL = "klogs-search"
const HL_CURRENT = "klogs-search-current"

// CSS Custom Highlight API (Safari 17.2+, Chrome, Firefox 140+); without it we still scroll to matches
const highlights = () => (typeof CSS !== "undefined" && "highlights" in CSS ? (CSS as any).highlights : null)
const HighlightCtor = () => (typeof window !== "undefined" ? (window as any).Highlight : undefined)

const clearHighlights = () => {
  highlights()?.delete(HL)
  highlights()?.delete(HL_CURRENT)
}

// Every occurrence of `query` in the page content, as DOM ranges, in reading order
const findRanges = (query: string): Range[] => {
  const root = document.querySelector("[data-search-root]")
  const q = query.trim().toLowerCase()
  if (!root || !q) return []
  const ranges: Range[] = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => {
      const el = n.parentElement
      if (!el || el.closest("script, style, noscript, [aria-hidden='true']")) return NodeFilter.FILTER_REJECT
      return NodeFilter.FILTER_ACCEPT
    },
  })
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = (node.textContent ?? "").toLowerCase()
    for (let i = text.indexOf(q); i !== -1; i = text.indexOf(q, i + q.length)) {
      const r = document.createRange()
      r.setStart(node, i)
      r.setEnd(node, i + q.length)
      // skip text that isn't rendered, except inside a closed row: showMatch opens it
      if (r.getClientRects().length || node.parentElement?.closest("details:not([open])")) ranges.push(r)
    }
  }
  return ranges
}

// Reports the address's ?q= whenever it changes, so searches started elsewhere (a # tag, browser
// back/forward) show up in the box. Its own component because useSearchParams needs a Suspense
// boundary, and this way the title in the bar doesn't have to wait for it.
const QuerySync: React.FC<{ onQuery: (q: string) => void }> = ({ onQuery }) => {
  const q = useSearchParams()?.get("q") ?? ""
  useEffect(() => {
    onQuery(q)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q])
  return null
}

const Searchbar: React.FC<{ className?: string; style?: any }> = ({ className, style }) => {
  const pathname = usePathname()
  const router = useRouter()
  const { title, setTitle, loading, setLoading } = useLogTitleContext()

  const [text, setText] = useState("")
  const [focused, setFocused] = useState(false)
  const [found, setFound] = useState<{ at: number; total: number } | null>(null) // log post matches
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const ranges = useRef<Range[]>([])
  const inputRef = useRef<HTMLInputElement>(null)

  const isHome = pathname === "/"
  const isPost = !!pathname?.startsWith("/logs/")

  useEffect(() => {
    if (!pathname) return

    setLoading(true)
    if (pathname === "/") {
      setTitle("🗒️ klogs")
    } else if (pathname === "/logs") {
      setTitle("🗒️ Logs")
    } else if (pathname === "/sms") {
      setTitle("💌 SMS")
    } else if (pathname === "") {
      setTitle("")
    }

    setLoading(false)
  }, [pathname])

  // What the box holds when you're not typing: the current search on home, the title elsewhere
  useEffect(() => {
    clearHighlights()
    ranges.current = []
    setFound(null)
    if (focused) return
    setText(isHome ? new URLSearchParams(window.location.search).get("q") ?? "" : title ?? "")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, title])

  // Cmd/Ctrl+F → into the search box (a second press inside it opens the browser's own find)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "f") return
      if (document.activeElement === inputRef.current) return
      e.preventDefault()
      inputRef.current?.focus()
      inputRef.current?.select()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  useEffect(() => () => clearHighlights(), [])

  // ---- Log post: find in page ----
  const showMatch = (at: number) => {
    const list = ranges.current
    if (!list.length) return setFound({ at: 0, total: 0 })
    const i = (at + list.length) % list.length
    const H = HighlightCtor()
    if (H) highlights()?.set(HL_CURRENT, new H(list[i]))
    // the match may be inside a closed row (see FoldedSection in log-post.tsx)
    const row = list[i].startContainer.parentElement?.closest("details")
    if (row && !row.open && !list[i].startContainer.parentElement?.closest("summary")) row.open = true
    const rect = list[i].getBoundingClientRect()
    window.scrollTo({ top: window.scrollY + rect.top - window.innerHeight / 3, behavior: "smooth" })
    setFound({ at: i, total: list.length })
  }

  const findInPost = (value: string) => {
    clearHighlights()
    ranges.current = findRanges(value)
    if (!value.trim()) return setFound(null)
    const H = HighlightCtor()
    if (H && ranges.current.length) highlights()?.set(HL, new H(...ranges.current))
    showMatch(0)
  }

  // ---- Home / elsewhere: search the logs ----
  const searchLogs = (value: string) => {
    clearTimeout(timer.current)
    // On home keep the category filter; from elsewhere start fresh
    const params = new URLSearchParams(isHome ? window.location.search : "")
    const v = value.trim()
    v ? params.set("q", v) : params.delete("q")
    const qs = params.toString()
    const url = `/${qs ? `?${qs}` : ""}#logs`
    if (isHome) {
      router.replace(url, { scroll: false })
      // Bring the results into view if we're still on the clock screen
      const logs = document.getElementById("logs")
      if (logs && logs.getBoundingClientRect().top > window.innerHeight / 2) logs.scrollIntoView({ behavior: "smooth", block: "start" })
    } else {
      router.push(url)
    }
  }

  const onChange = (value: string) => {
    setText(value)
    clearTimeout(timer.current)
    if (isPost) timer.current = setTimeout(() => findInPost(value), 150)
    else if (isHome) timer.current = setTimeout(() => searchLogs(value), DEBOUNCE_MS)
    // other pages: wait for Enter
  }

  const reset = () => {
    clearHighlights()
    ranges.current = []
    setFound(null)
    setText(isHome ? "" : title ?? "")
  }

  // Something to clear: a search on home, or a find in this post
  const clearable = isHome ? !!text : isPost && !!found
  const clear = () => {
    clearTimeout(timer.current)
    reset()
    if (isHome) searchLogs("")
    inputRef.current?.blur()
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault()
      clearTimeout(timer.current)
      if (isPost) {
        if (!found || !ranges.current.length) findInPost(text)
        else showMatch(found.at + (e.shiftKey ? -1 : 1))
      } else {
        searchLogs(text)
      }
    } else if (e.key === "Escape") {
      clear()
    }
  }

  return (
    <form className={`relative ${className ?? ""}`} style={style} onSubmit={(e) => e.preventDefault()} role="search">
      <Suspense fallback={null}>
        {/* not while typing: the box is ahead of the address then */}
        <QuerySync onQuery={(q) => isHome && !focused && setText(q)} />
      </Suspense>
      <input
        ref={inputRef}
        type="search"
        id="search"
        name="search"
        autoComplete="off"
        spellCheck={false}
        aria-label={isPost ? "Find in this log" : "Search the logs"}
        className="body1 h-[35.5px] w-full bg-tertiary px-4 pr-28 outline-none sm:h-[47px] [&::-webkit-search-cancel-button]:hidden"
        value={loading && !focused ? "⏳ Loading..." : text}
        placeholder={focused ? (isPost ? "🔍 find in this log…" : "🔍 search the logs…") : title ?? ""}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        onFocus={(e) => {
          setFocused(true)
          if (!isHome && !found) e.target.select() // typing replaces the title
        }}
        onBlur={() => {
          setFocused(false)
          // Elsewhere the title comes back — unless a find in this post is still showing
          if (!isHome && !found) setText(title ?? "")
        }}
      />
      {/* Match counter while finding in a post */}
      {isPost && found && (
        <span aria-live="polite" className="body3 pointer-events-none absolute right-[calc(var(--h-line1)+0.75rem)] top-1/2 sm:right-[calc(var(--h-line1-sm)+0.75rem)] -translate-y-1/2 !text-primary">
          {found.total ? `${found.at + 1}/${found.total}` : "0/0"}
        </span>
      )}
      {/* Clear: a square cell like the category boxes */}
      {clearable && (
        <button
          type="button"
          aria-label="Clear search"
          onMouseDown={(e) => e.preventDefault()} // keep the box from blurring (and resetting) before the click lands
          onClick={clear}
          className="absolute right-0 top-0 flex h-full w-line1 items-center justify-center border-l border-primary text-[16px] leading-none hover:bg-secondary sm:w-line1-sm sm:text-[20px]"
        >
          ✖️
        </button>
      )}
    </form>
  )
}

export default Searchbar
