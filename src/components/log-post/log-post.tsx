import React from "react"
import Link from "next/link"
import { TLog } from "@/types/log-types"
import { TFact, TFactPart, TSection } from "@/types/log-sections"
import { Block, Credits, FactsRows } from "./blocks"
import { BLEED, EDGE, Gap, HL_SOLID, L, POST_ROOT_CLASS, Row, RuledBox, pad } from "./grid"
import { FactValue } from "./fact-value"
import { FoldAll } from "./fold-all"
import HashTag from "@/components/_ui/hash-tag"
import { LogSectionIndex, IndexSection } from "./log-section-index"
import { emojiFor } from "@/lib/section-emoji"

// darker magenta for small labels (the plain primary is too light at 12px)
const INK = "![color:var(--primary-ink)]"

// ---------- section heading ----------
// Main section: 2-line row — the number on a small primary tab, then the title in plain
// text (no filled band, so long logs don't turn into stripes of colour).
// Subsection: 1-line bold row.
const SectionHeading: React.FC<{ n: number | null; title: string; action?: React.ReactNode }> = ({ n, title, action }) =>
  n !== null ? (
    <div>
      <RuledBox>
        {/* min 2 lines; long titles wrap onto more 2-line rows instead of being cut off */}
        <Row lines={2} className="items-stretch gap-0" style={{ height: "auto", minHeight: L(2) }}>
          <span className="flex shrink-0 items-center justify-center self-start" style={{ width: L(2), height: L(2) }}>
            {/* same emoji as in the section index (or its number when no emoji fits) */}
            <span className="body3 flex items-center justify-center bg-primary font-bold !text-tertiary" style={{ width: L(1.25), height: L(1.25) }}>
              {emojiFor(title, n)}
            </span>
          </span>
          <h2 className="h4 flex-1 pr-4" style={{ lineHeight: L(2) }}>
            {title}
          </h2>
          {action}
        </Row>
      </RuledBox>
    </div>
  ) : (
    <h3 className="body2 flex items-center px-4 font-bold" style={{ height: L(1) }}>
      <span className="mr-2 !text-primary">↳</span>
      {title}
    </h3>
  )

// ---------- subsection that starts closed ----------
const isFolded = (s?: TSection) => !!(s?.subsection && s.collapsed && s.title)

/** "4 photos, 1 video": what's inside a closed row, so people can tell if it's worth opening */
const mediaCount = (section: TSection) => {
  const items = (section.blocks ?? []).flatMap((b) => (b._type === "mediaBlock" ? b.items ?? [] : []))
  const photos = items.filter((it) => it._type === "image").length
  const videos = items.length - photos
  const count = (k: number, word: string) => (k ? `${k} ${word}${k > 1 ? "s" : ""}` : "")
  return [count(photos, "photo"), count(videos, "video")].filter(Boolean).join(", ")
}

// A native <details>: works with the keyboard and without JavaScript.
const FoldedSection: React.FC<{ section: TSection; group?: string }> = ({ section, group }) => (
  <details id={section._key} data-fold={group} className="group scroll-mt-[calc(var(--h-line1)*2)] sm:scroll-mt-[calc(var(--h-line1-sm)*2)]">
    <summary
      className={`flex cursor-pointer list-none items-center border-b border-tertiary px-4 hover:bg-secondary [&::-webkit-details-marker]:hidden ${HL_SOLID}`}
      style={{ height: L(2) }}
    >
      <h3 className="body2 min-w-0 flex-1 truncate font-bold">
        <span className="mr-2 !text-primary">↳</span>
        {section.title}
      </h3>
      <span className={`body4 ml-4 shrink-0 ${INK}`}>{mediaCount(section)}</span>
      <span aria-hidden className={`body2 w-7 shrink-0 text-right ${INK}`}>
        <span className="group-open:hidden">+</span>
        <span className="hidden group-open:inline">−</span>
      </span>
    </summary>
    <div style={{ paddingBottom: L(1) }}>
      <SectionBody section={section} introGap={1} />
    </div>
  </details>
)

const SectionBody: React.FC<{ section: TSection; introGap: number }> = ({ section, introGap }) => (
  <>
    {section.intro && (
      <p className="body2 px-4 opacity-90" style={{ marginTop: L(introGap) }}>
        {section.intro}
      </p>
    )}
    {(section.blocks ?? []).map((b) => (
      <div key={b._key} style={{ marginTop: L(1) }}>
        <Block block={b} />
      </div>
    ))}
  </>
)

const Section: React.FC<{ section: TSection; n: number | null; action?: React.ReactNode }> = ({ section, n, action }) => (
  <section id={section._key} className="scroll-mt-[calc(var(--h-line1)*2)] sm:scroll-mt-[calc(var(--h-line1-sm)*2)]">
    {section.title && <SectionHeading n={n} title={section.title} action={action} />}
    <SectionBody section={section} introGap={n !== null ? 1 : 0} />
  </section>
)

// ---------- header ----------
// Reading order: what it is (lede) → why it matters (outcome, my role) → what to do (links)
// → what it's tagged with (quiet labels). Body text is capped at a readable line length.
const PRIORITY = ["outcome", "award", "my role", "role"]
const rank = (label?: string | null) => {
  const i = PRIORITY.indexOf((label ?? "").trim().toLowerCase())
  return i === -1 ? PRIORITY.length : i
}

const isLinks = (f: TFact) => (f.label ?? "").trim().toLowerCase() === "links"

const Header: React.FC<{ log: TLog; lede: string }> = ({ log, lede }) => {
  const year = log.date ? new Date(log.date).getFullYear() : null
  const rawFacts = log.facts?.length ? log.facts : year ? [{ label: "Year", value: String(year) }] : []
  // keep the authored order, but bring Outcome / My role to the front
  const facts = rawFacts
    // the team is listed in the credits at the end, so it doesn't need a slot up here
    .filter((f) => !isLinks(f) && !(log.credits?.length && (f.label ?? "").trim().toLowerCase() === "team"))
    .map((f, i) => ({ f, i }))
    .sort((a, b) => rank(a.f.label) - rank(b.f.label) || a.i - b.i)
    .map(({ f }) => f)

  // all links share one row (same FactsRows as in the body): project, code, then any
  // extra ones from a "Links" fact in Sanity, e.g. a presentation deck
  const linkParts: TFactPart[] = [
    ...(log.projectUrl ? [{ _key: "project", text: "Open project", url: log.projectUrl }] : []),
    ...(log.githubUrl ? [{ _key: "code", text: "Code on GitHub", url: log.githubUrl }] : []),
    ...rawFacts.filter(isLinks).flatMap((f) => f.parts ?? []),
  ]
  const links: TFact[] = linkParts.length ? [{ _key: "links", label: "Links", parts: linkParts }] : []

  const tags = (log.categories ?? []).map((c) => ({
    key: c.slug ?? c.title,
    label: `${c.emoji ?? ""} ${c.title}`.trim(),
    href: `/?category=${c.slug ?? c.title}#logs`,
  }))

  return (
    <header id="log-top">
      {/* the title already shows in the top bar; keep it for screen readers and SEO only */}
      <h1 className="sr-only">{log.title}</h1>
      <Gap />
      {lede && (
        <>
          <p className="body2 px-4">{lede}</p>
          <Gap />
        </>
      )}

      {/* Facts and links: label / value rows (My role first) */}
      {facts.length + links.length > 0 && <FactsRows items={[...facts, ...links]} />}

      {/* Categories and tools, one line */}
      {(tags.length > 0 || (log.techStacks?.length ?? 0) > 0) && (
        <div className="flex flex-wrap items-center gap-x-4 px-4" style={{ minHeight: L(1) }}>
          {tags.map((t) => (
            <Link key={t.key} href={t.href} className={`body3 flex items-center uppercase hover:underline ${INK}`} style={{ height: L(1) }}>
              {t.label}
            </Link>
          ))}
          {(log.techStacks ?? []).map((t) => (
            <span key={t.label} className="flex items-center" style={{ height: L(1) }}>
              <HashTag label={t.label} />
            </span>
          ))}
        </div>
      )}
    </header>
  )
}

// ---------- page body ----------
const plain = (blocks?: any[] | null) =>
  (blocks ?? [])
    .map((b) => (b?.children ?? []).map((c: any) => c.text).join(""))
    .filter((t: string) => t.trim())
    .join(" ")

export const LogPost: React.FC<{ log: TLog }> = ({ log }) => {
  const lede = log.lede ?? plain(log.overview)
  const sections = log.sections ?? []
  let n = 0
  let mainKey: string | undefined // the main section the current subsections belong to
  // how many of a main section's own subsections start closed
  const foldsUnder = (i: number) => {
    const next = sections.findIndex((s, k) => k > i && !s.subsection)
    return sections.slice(i + 1, next === -1 ? undefined : next).filter(isFolded).length
  }
  // numbered (main) sections, same numbering as their headings
  let m = 0
  const index: IndexSection[] = sections
    .filter((s) => !s.subsection && s.title)
    .map((s) => ({ key: s._key, n: ++m, title: s.title! }))

  return (
    // Side layout: the index can sit in a column beside the post (see [data-logs-layout] in globals.css)
    <div data-logs-layout className={`relative ${POST_ROOT_CLASS}`}>
    <LogSectionIndex sections={index} />
    <article data-logs-grid className={POST_ROOT_CLASS}>
      <Header log={log} lede={lede} />
      {sections.map((s, i) => {
        if (isFolded(s)) {
          // closed rows stack directly under each other
          return (
            <div key={s._key} style={{ marginTop: isFolded(sections[i - 1]) ? 0 : L(1) }}>
              <FoldedSection section={s} group={mainKey} />
            </div>
          )
        }
        // untitled sections (e.g. documentation right under the header) have no heading or number
        const num = s.subsection || !s.title ? null : ++n
        if (num !== null) mainKey = s._key
        return (
          <div key={s._key} style={{ marginTop: L(num === null ? 1 : 2) }}>
            <Section section={s} n={num} action={num !== null && foldsUnder(i) > 1 ? <FoldAll group={s._key} title={s.title} /> : null} />
          </div>
        )
      })}

      {(log.credits?.length ?? 0) > 0 && (
        <div style={{ marginTop: L(2) }}>
          <h2 className="body2 px-4 font-bold">Credits</h2>
          <Gap />
          <Credits items={log.credits!} />
        </div>
      )}
      <Gap lines={2} />
    </article>
    </div>
  )
}

export { FactsRows }
