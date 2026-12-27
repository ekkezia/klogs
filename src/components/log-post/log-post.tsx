import React from "react"
import Link from "next/link"
import { TLog } from "@/types/log-types"
import { TFact, TFactPart, TSection } from "@/types/log-sections"
import { Block, Credits, FactsRows } from "./blocks"
import { BLEED, EDGE, Gap, L, POST_ROOT_CLASS, Row, RuledBox, pad } from "./grid"
import { FactValue } from "./fact-value"
import HashTag from "@/components/_ui/hash-tag"
import { LogSectionIndex, IndexSection } from "./log-section-index"
import { emojiFor } from "@/lib/section-emoji"

// ---------- section heading ----------
// Main section: 2-line row — the number on a small primary tab, then the title in plain
// text (no filled band, so long logs don't turn into stripes of colour).
// Subsection: 1-line bold row.
const SectionHeading: React.FC<{ n: number | null; title: string }> = ({ n, title }) =>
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
        </Row>
      </RuledBox>
    </div>
  ) : (
    <h3 className="body2 flex items-center px-4 font-bold" style={{ height: L(1) }}>
      <span className="mr-2 !text-primary">↳</span>
      {title}
    </h3>
  )

const Section: React.FC<{ section: TSection; n: number | null }> = ({ section, n }) => (
  <section id={section._key} className="scroll-mt-[calc(var(--h-line1)*2)] sm:scroll-mt-[calc(var(--h-line1-sm)*2)]">
    {section.title && <SectionHeading n={n} title={section.title} />}
    {section.intro && (
      <p className="body2 px-4 opacity-90" style={{ marginTop: n !== null ? L(1) : 0 }}>
        {section.intro}
      </p>
    )}
    {(section.blocks ?? []).map((b) => (
      <div key={b._key} style={{ marginTop: L(1) }}>
        <Block block={b} />
      </div>
    ))}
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

// darker magenta for small uppercase labels (the plain primary is too light at 12px)
const INK = "![color:var(--primary-ink)]"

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
  let n = 0
  // numbered (main) sections, same numbering as their headings
  let m = 0
  const index: IndexSection[] = (log.sections ?? [])
    .filter((s) => !s.subsection && s.title)
    .map((s) => ({ key: s._key, n: ++m, title: s.title! }))

  return (
    // Side layout: the index can sit in a column beside the post (see [data-logs-layout] in globals.css)
    <div data-logs-layout className={`relative ${POST_ROOT_CLASS}`}>
    <LogSectionIndex sections={index} />
    <article data-logs-grid className={POST_ROOT_CLASS}>
      <Header log={log} lede={lede} />
      {(log.sections ?? []).map((s) => {
        // untitled sections (e.g. documentation right under the header) have no heading or number
        const num = s.subsection || !s.title ? null : ++n
        return (
          <div key={s._key} style={{ marginTop: L(s.subsection || !s.title ? 1 : 2) }}>
            <Section section={s} n={num} />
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
