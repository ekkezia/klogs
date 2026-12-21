"use client"

import { useLogTitleContext } from "@/contexts/log-title-context"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"

// The top bar shows the page's title and doubles as a search box for the logs.
// - Home: type and the logs below filter as you go (searches all the text in every log).
// - Any other page: click the title, type, press Enter → home with the results.
// Esc clears the search (home) or puts the title back (elsewhere).

const DEBOUNCE_MS = 300

const Searchbar: React.FC<{ className?: string; style?: any }> = ({ className, style }) => {
  const pathname = usePathname()
  const router = useRouter()
  const { title, setTitle, loading, setLoading } = useLogTitleContext()

  const [text, setText] = useState("")
  const [focused, setFocused] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const isHome = pathname === "/"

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
    if (focused) return
    setText(isHome ? new URLSearchParams(window.location.search).get("q") ?? "" : title ?? "")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, title])

  const search = (value: string) => {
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
    if (!isHome) return // elsewhere: wait for Enter
    clearTimeout(timer.current)
    timer.current = setTimeout(() => search(value), DEBOUNCE_MS)
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault()
      search(text)
    } else if (e.key === "Escape") {
      if (isHome) {
        setText("")
        search("")
      } else {
        setText(title ?? "")
        e.currentTarget.blur()
      }
    }
  }

  return (
    <form className={className} style={style} onSubmit={(e) => e.preventDefault()} role="search">
      <input
        type="search"
        id="search"
        name="search"
        autoComplete="off"
        spellCheck={false}
        aria-label="Search the logs"
        className="body1 h-[35.5px] w-full bg-tertiary px-4 outline-none sm:h-[47px] [&::-webkit-search-cancel-button]:hidden"
        value={loading && !focused ? "⏳ Loading..." : text}
        placeholder={focused ? "🔍 search the logs…" : title ?? ""}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        onFocus={(e) => {
          setFocused(true)
          if (!isHome) e.target.select() // typing replaces the title
        }}
        onBlur={() => {
          setFocused(false)
          if (!isHome) setText(title ?? "")
        }}
      />
    </form>
  )
}

export default Searchbar
