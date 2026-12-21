import React from "react"
import Link from "next/link"
import { TLog } from "@/types/log-types"
import { TSection } from "@/types/log-sections"
import { Block, Credits, FactsRows } from "./blocks"
import { BLEED, EDGE, Gap, L, POST_ROOT_CLASS, Row, RuledBox, pad } from "./grid"
import { FactValue } from "./fact-value"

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
            <span className="body3 flex items-center justify-center bg-primary font-bold !text-tertiary" style={{ width: L(1.25), height: L(1.25) }}>
              {pad(n)}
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
  <section id={section._key}>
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
const Header: React.FC<{ log: TLog; lede: string }> = ({ log, lede }) => {
  const year = log.date ? new Date(log.date).getFullYear() : null
  const facts = log.facts?.length ? log.facts : year ? [{ label: "Year", value: String(year) }] : []
  const links = [
    log.projectUrl && { label: "🌏 Project", href: log.projectUrl },
    log.githubUrl && { label: "🐈 Code", href: log.githubUrl },
  ].filter(Boolean) as { label: string; href: string }[]

  return (
    <header>
      {/* the title already shows in the top bar; keep it for screen readers and SEO only */}
      <h1 className="sr-only">{log.title}</h1>
      <Gap />
      {lede && (
        <>
          <p className="body2 px-4">{lede}</p>
          <Gap />
        </>
      )}

      {/* Facts as columns (like Year / Duration / Type) — 2 lines tall */}
      {/* Columns size to their content on wider screens so long values (linked venues) aren't cut off */}
      {facts.length > 0 && (
        <div className={EDGE}>
          <RuledBox
            className="grid grid-cols-2 border-l border-primary sm:[grid-template-columns:var(--fact-cols)]"
            style={{ "--fact-cols": `repeat(${facts.length}, minmax(0, auto))` } as React.CSSProperties}
          >
            {facts.map((f) => (
              <div key={f._key ?? f.label} className="min-w-0 border-r border-primary" style={{ height: L(2) }}>
                <p className="body4 truncate px-3 uppercase tracking-wide !text-primary" style={{ lineHeight: L(1) }}>
                  {f.label}
                </p>
                <p className="body3 truncate px-3 font-bold" style={{ lineHeight: L(1) }}>
                  <FactValue fact={f} />
                </p>
              </div>
            ))}
          </RuledBox>
        </div>
      )}

      {/* Links + categories + tech, one row each */}
      {(links.length > 0 || (log.categories?.length ?? 0) > 0 || log.builtWithAI || log.aiInWork) && (
        <div className="flex flex-wrap items-center gap-x-4 px-4" style={{ minHeight: L(1) }}>
          {links.map((l) => (
            <Link key={l.href} href={l.href} target="_blank" className="body3 flex items-center hover:bg-secondary" style={{ height: L(1) }}>
              {l.label} ↗
            </Link>
          ))}
          {/* How AI was involved: computed from the log's own AI section, so it can't go stale */}
          {[
            log.builtWithAI && { key: "agents", label: "✦ Built with AI agents", title: "AI agents helped build this (see Working with AI)" },
            log.aiInWork && { key: "work", label: "◎ AI in the work", title: "A model runs inside the piece itself" },
          ]
            .filter(Boolean)
            .map((m) => {
              const { key, label, title } = m as { key: string; label: string; title: string }
              return (
                <Link key={key} href="/?category=ai#logs" title={title} className="body4 flex items-center uppercase !text-primary hover:underline" style={{ height: L(1) }}>
                  {label}
                </Link>
              )
            })}
          {(log.categories ?? []).map((c) => (
            <Link key={c.slug ?? c.title} href={`/?category=${c.slug ?? c.title}#logs`} className="body4 flex items-center gap-1 uppercase !text-primary hover:underline" style={{ height: L(1) }}>
              <span className="text-[16px]">{c.emoji}</span> {c.title}
            </Link>
          ))}
        </div>
      )}
      {log.techStacks?.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-2 px-4">
          {log.techStacks.map((t) => (
            <span key={t.label} className="flex items-center" style={{ height: L(1) }}>
              <span className="body4 border border-primary px-2 py-[2px] !text-primary">{t.label}</span>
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

  return (
    <article className={POST_ROOT_CLASS}>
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
  )
}

export { FactsRows }
