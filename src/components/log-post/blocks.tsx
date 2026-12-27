import React from "react"
import dynamic from "next/dynamic"
import { PortableText, PortableTextReactComponents } from "next-sanity"
import { TBlock, TCredit, TFact } from "@/types/log-sections"
import { BLEED, EDGE, HL, L, LINK, Row, RuledBox, pad } from "./grid"
import { FactValue } from "./fact-value"
import { MediaBlock, imgSrc } from "./media"
import { CodeBlock } from "./code-block"
import { AnnotatedImage } from "./annotated-image"
import { SceneBlock } from "./scene"
import { FlowBlock } from "./flow-block"

const ModelBlock = dynamic(() => import("./model-viewer").then((m) => m.ModelBlock), { ssr: false })

// ---------- text ----------
// body2's line-height == one ruled line, so paragraphs sit on the lines.
const text: Partial<PortableTextReactComponents> = {
  block: {
    normal: ({ children }) => <p className="body2">{children}</p>,
    h2: ({ children }) => <h3 className="body2 font-bold">{children}</h3>,
    h3: ({ children }) => <h4 className="body2 font-bold underline decoration-primary underline-offset-4">{children}</h4>,
    blockquote: ({ children }) => <blockquote className="body2 border-l-2 border-primary pl-4 italic">{children}</blockquote>,
  },
  list: {
    bullet: ({ children }) => <ul className="body2 list-disc pl-8">{children}</ul>,
    number: ({ children }) => <ol className="body2 list-decimal pl-8">{children}</ol>,
  },
  marks: {
    link: ({ children, value }) => (
      <a href={value?.href} target="_blank" rel="noreferrer" className={LINK}>
        {children}↗
      </a>
    ),
    code: ({ children }) => <code className="bg-secondary px-1">{children}</code>,
    // Accent: bold in Sanity shows as a highlighter stroke (see .accent in globals.css).
    // Italic stays italic, for names, brands and references (SpareRoom, Facebook…).
    strong: ({ children }) => <strong className="accent">{children}</strong>,
  },
}
export const TextBlock: React.FC<{ value: any[] }> = ({ value }) => (
  <div className="px-4">
    <PortableText value={value} components={text} />
  </div>
)

// ---------- facts (label / value rows) ----------
/** One label / value row, shared by facts and credits. Long text wraps onto more whole lines instead of being cut off. */
const LabelRow: React.FC<{ label?: string | null; children: React.ReactNode }> = ({ label, children }) => (
  <Row className="items-stretch gap-0" style={{ height: "auto", minHeight: L(1) }}>
    <span
      className={`body4 w-1/3 shrink-0 break-words px-3 uppercase tracking-wide !text-primary sm:w-1/4 ${HL}`}
      style={{ lineHeight: L(1) }}
    >
      {label}
    </span>
    <span className="body3 min-w-0 flex-1 break-words px-3" style={{ lineHeight: L(1) }}>
      {children}
    </span>
  </Row>
)

export const FactsRows: React.FC<{ items: TFact[] }> = ({ items }) => (
  <div className={BLEED}>
    <RuledBox>
      {items.map((f) => (
        <LabelRow key={f._key ?? f.label} label={f.label}>
          <FactValue fact={f} />
        </LabelRow>
      ))}
    </RuledBox>
  </div>
)

// ---------- quotes ----------
const Quotes: React.FC<{ quotes: { _key: string; text: string; source?: string | null }[] }> = ({ quotes }) => (
  <div className="flex flex-col px-4" style={{ gap: L(1) }}>
    {quotes.map((q) => (
      <blockquote key={q._key}>
        <p className="text-[22px] text-text-primary sm:text-[28px]" style={{ lineHeight: L(1), fontFamily: "var(--font-monoton)" }}>
          “{q.text}”
        </p>
        {q.source && (
          <p className="body4 uppercase tracking-wide !text-primary" style={{ lineHeight: L(1) }}>
            — {q.source}
          </p>
        )}
      </blockquote>
    ))}
  </div>
)

// ---------- numbered insights ----------
// Grid of whole-line cells, edge to edge, with a border on each side of every cell.
const Insights: React.FC<{ items: { _key: string; title: string; text?: string | null }[] }> = ({ items }) => (
  <div className={EDGE}>
  <RuledBox className="grid grid-cols-1 border-l border-primary sm:grid-cols-2 lg:grid-cols-3">
    {items.map((it, i) => (
      <div key={it._key} className="min-w-0 border-r border-primary">
        <Row className={`gap-0 ${HL}`}>
          <span className="body3 flex h-full shrink-0 items-center justify-center border-r border-primary font-bold !text-primary" style={{ width: L(1.5) }}>
            {pad(i + 1)}
          </span>
          <span className="body3 truncate px-3 font-bold">{it.title}</span>
        </Row>
        <Row lines={2} className="items-start px-3">
          <p className="body3 line-clamp-2 opacity-80" style={{ lineHeight: L(1) }}>
            {it.text}
          </p>
        </Row>
      </div>
    ))}
  </RuledBox>
  </div>
)

// ---------- cards (people / props / characters) ----------
const Cards: React.FC<{ columns?: number; items: Extract<TBlock, { _type: "cardsBlock" }>["items"] }> = ({ columns = 3, items }) => {
  const cols = columns === 2 ? "sm:grid-cols-2" : columns === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2 lg:grid-cols-3"
  // every card gets the same rows, so cards in a row line up
  const anyImage = items.some((c) => c.image?.url)
  const anyLink = items.some((c) => c.url)
  return (
    <div className={EDGE}>
    <RuledBox className={`grid grid-cols-1 border-l border-primary ${cols}`}>
      {items.map((c) => (
        <article key={c._key} className="min-w-0 border-r border-primary">
          {anyImage && (
            <div className="px-3" style={{ height: L(7) }}>
              {c.image?.url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={imgSrc(c.image, 900)} alt={c.title} loading="lazy" className="h-full w-full object-contain" />
              )}
            </div>
          )}
          <div>
            <Row className={`gap-2 px-3 ${HL}`}>
              <span className="body3 truncate font-bold">{c.title}</span>
              {c.subtitle && <span className="body4 shrink-0 uppercase tracking-wide !text-primary">{c.subtitle}</span>}
            </Row>
            <Row lines={2} className="items-start px-3">
              <p className="body3 line-clamp-2 opacity-80" style={{ lineHeight: L(1) }}>
                {c.text}
              </p>
            </Row>
            {anyLink && (
              <Row className="px-3">
                {c.url && (
                  <a href={c.url} target="_blank" rel="noreferrer" className="body4 uppercase tracking-wide !text-primary hover:underline">
                    {c.linkLabel ?? "link"} ↗
                  </a>
                )}
              </Row>
            )}
          </div>
        </article>
      ))}
    </RuledBox>
    </div>
  )
}

// ---------- chips ----------
const Chips: React.FC<{ label?: string | null; items: string[] }> = ({ label, items }) => (
  <div className="flex flex-wrap items-center gap-x-2 px-4" style={{ rowGap: 0 }}>
    {label && (
      <span className="body4 mr-2 uppercase tracking-wide !text-primary" style={{ lineHeight: L(1) }}>
        {label}
      </span>
    )}
    {items.map((t) => (
      <span key={t} className="flex items-center" style={{ height: L(1) }}>
        <span className="body4 border border-primary px-2 py-[2px] !text-primary">{t}</span>
      </span>
    ))}
  </div>
)

// ---------- colour palette ----------
const Palette: React.FC<{ colors: { _key: string; hex: string; name?: string | null }[] }> = ({ colors }) => (
  <div className="grid grid-cols-3 gap-x-2 px-4 sm:grid-cols-5 lg:grid-cols-7">
    {colors.map((c) => (
      <div key={c._key}>
        <div className="border border-primary" style={{ height: L(2), background: c.hex }} />
        <p className="body4 truncate uppercase !text-primary" style={{ height: L(1), lineHeight: L(1) }}>
          {c.hex}
          {c.name ? ` · ${c.name}` : ""}
        </p>
      </div>
    ))}
  </div>
)

// ---------- embed ----------
const Embed: React.FC<{ url: string; caption?: string | null }> = ({ url, caption }) => (
  <figure>
    <div className="mx-4 border border-primary" style={{ height: L(16) }}>
      <iframe src={url} title={caption ?? url} className="h-full w-full" loading="lazy" />
    </div>
    <p className="body4 truncate uppercase tracking-wide !text-primary" style={{ height: L(1), lineHeight: L(1) }}>
      <span className="px-4">{caption ?? url}</span>{" "}
      <a href={url} target="_blank" rel="noreferrer" className="hover:underline">
        open ↗
      </a>
    </p>
  </figure>
)

// ---------- dispatcher ----------
export const Block: React.FC<{ block: TBlock }> = ({ block }) => {
  switch (block._type) {
    case "textBlock":
      return <TextBlock value={block.content} />
    case "mediaBlock":
      return <MediaBlock layout={block.layout} items={block.items} caption={block.caption} />
    case "quotesBlock":
      return <Quotes quotes={block.quotes ?? []} />
    case "insightsBlock":
      return <Insights items={block.items ?? []} />
    case "factsBlock":
      return <FactsRows items={block.items ?? []} />
    case "cardsBlock":
      return <Cards columns={block.columns} items={block.items ?? []} />
    case "chipsBlock":
      return <Chips label={block.label} items={block.items ?? []} />
    case "paletteBlock":
      return <Palette colors={block.colors ?? []} />
    case "codeBlock":
      return <CodeBlock {...block} />
    case "annotatedImageBlock":
      return block.image?.url ? <AnnotatedImage image={block.image} pins={block.pins ?? []} caption={block.caption} /> : null
    case "modelBlock":
      return block.fileUrl ? <ModelBlock {...block} /> : null
    case "flowBlock":
      return <FlowBlock {...block} />
    case "embedBlock":
      return block.url ? <Embed url={block.url} caption={block.caption} /> : null
    case "sceneBlock":
      return block.scene ? <SceneBlock scene={block.scene} variant={block.variant} initialView={block.initialView} title={block.title} caption={block.caption} /> : null
    default:
      return null
  }
}

// ---------- credits ----------
export const Credits: React.FC<{ items: TCredit[] }> = ({ items }) => (
  <div className={BLEED}>
    <RuledBox>
      {items.map((c) => (
        <LabelRow key={c._key ?? c.name} label={c.role}>
          {c.url ? (
            <a href={c.url} target="_blank" rel="noreferrer" className="hover:bg-secondary">
              {c.name} ↗
            </a>
          ) : (
            c.name
          )}
        </LabelRow>
      ))}
    </RuledBox>
  </div>
)
