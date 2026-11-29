import React from "react"
import { Highlight, themes } from "prism-react-renderer"
import { L, RuledBox, Row } from "./grid"

// "3-7, 12" → Set {3,4,5,6,7,12}
const parseLines = (spec?: string | null) => {
  const out = new Set<number>()
  for (const part of (spec ?? "").split(",")) {
    const [a, b] = part.trim().split("-").map((n) => parseInt(n, 10))
    // single number → b is undefined (not NaN), so check with isFinite
    const end = Number.isFinite(b) ? b : a
    if (Number.isFinite(a)) for (let i = a; i <= end; i++) out.add(i)
  }
  return out
}

// Prism grammars bundled with prism-react-renderer: Arduino sketches are C++.
const GRAMMAR: Record<string, string> = { arduino: "cpp", ino: "cpp", "c++": "cpp", cc: "cpp", h: "c", hpp: "cpp", cs: "clike", csharp: "clike", glsl: "c", shell: "bash", sh: "bash" }

// Code lines are half a ruled line tall (two code lines per rule), and the panel is a
// whole number of rules tall, so it still sits on the grid. Long code scrolls inside.
type CodeProps = {
  code: string
  filename?: string | null
  language?: string | null
  caption?: string | null
  highlightLines?: string | null
  variant?: "code" | "prompt" | null
  promptSource?: "verbatim" | "reconstructed" | null
}

const Caption: React.FC<{ text?: string | null }> = ({ text }) =>
  text ? (
    <p className="body4 truncate uppercase tracking-wide !text-primary" style={{ height: L(1), lineHeight: L(1) }}>
      {text}
    </p>
  ) : null

// AI prompt: same panel and grid as code, but paper-coloured, wrapped text (prompts are prose),
// a "Prompt" chip, and whether it is verbatim from the repo or reconstructed afterwards.
const PromptPanel: React.FC<CodeProps> = ({ code, filename, caption, highlightLines, promptSource }) => {
  const hl = parseLines(highlightLines)
  const text = code.replace(/\n$/, "")
  const lineCount = text.split("\n").length
  const rules = Math.min(12, Math.max(2, Math.ceil(lineCount / 2) + 1))
  return (
    <figure className="px-4">
      <RuledBox className="bg-[#FBF1DC]">
        <Row className="justify-between gap-4 px-3">
          <span className="body3 truncate font-bold">{filename ?? "prompt"}</span>
          <span className="flex shrink-0 items-center gap-2">
            {promptSource && (
              <span className="body4 border border-primary px-2 py-[2px] uppercase !text-primary" title={promptSource === "reconstructed" ? "Rebuilt afterwards from the repo, not the original wording" : "Copied from the project's code"}>
                {promptSource === "reconstructed" ? "reconstructed" : "verbatim"}
              </span>
            )}
            <span className="body4 bg-primary px-2 py-[2px] uppercase !text-tertiary">✦ prompt</span>
          </span>
        </Row>
        <pre
          className="overflow-auto px-3 py-0 text-[13px] text-text-primary sm:text-[15px]"
          style={{ height: L(rules), lineHeight: L(0.5), fontFamily: "var(--font-monoton), monospace", background: "transparent" }}
          tabIndex={0}
          aria-label={`${filename ?? "prompt"} (scrollable)`}
        >
          {text.split("\n").map((line, i) => (
            <div key={i} className={`whitespace-pre-wrap break-words ${hl.has(i + 1) ? "bg-[#CD2DD822]" : ""}`}>
              {line || "\u00a0"}
            </div>
          ))}
        </pre>
      </RuledBox>
      <Caption text={caption} />
    </figure>
  )
}

export const CodeBlock: React.FC<CodeProps> = (props) => {
  if (props.variant === "prompt") return <PromptPanel {...props} />
  const { code, filename, language, caption, highlightLines } = props
  const lang = (language ?? "text").toLowerCase()
  const grammar = GRAMMAR[lang] ?? lang
  const hl = parseLines(highlightLines)
  const lines = code.replace(/\n$/, "").split("\n").length
  // up to 12 rules (24 code lines) before it scrolls
  const rules = Math.min(12, Math.max(2, Math.ceil(lines / 2)))

  return (
    <figure className="px-4">
      <RuledBox className="bg-[#1f1d24]">
        <Row className="justify-between gap-4 px-3">
          <span className="body3 truncate font-bold !text-tertiary">{filename ?? "snippet"}</span>
          <span className="body4 shrink-0 border border-primary px-2 py-[2px] uppercase !text-secondary">{lang}</span>
        </Row>
        <Highlight theme={themes.oneDark} code={code.replace(/\n$/, "")} language={grammar}>
          {({ tokens, getLineProps, getTokenProps }) => (
            <pre
              className="overflow-auto py-0 text-[13px] sm:text-[15px]"
              style={{ height: L(rules), lineHeight: L(0.5), fontFamily: "var(--font-monoton), monospace", background: "transparent" }}
              tabIndex={0}
              aria-label={`${filename ?? "code"} (scrollable)`}
            >
              {/* w-max + min-w-full: every line spans the full scroll width, so highlighted rows stay highlighted when scrolled sideways */}
              <div className="w-max min-w-full">
              {tokens.map((line, i) => {
                const { key: _k, ...lineProps } = getLineProps({ line }) as any
                return (
                  <div key={i} {...lineProps} className={`flex ${hl.has(i + 1) ? "bg-[#CD2DD833]" : ""}`}>
                    <span className="w-10 shrink-0 select-none pr-3 text-right opacity-40 sm:w-12" style={{ color: "#aaa" }}>
                      {i + 1}
                    </span>
                    <span className="whitespace-pre pr-4">
                      {line.map((token, j) => {
                        const { key: _t, ...tokenProps } = getTokenProps({ token }) as any
                        return <span key={j} {...tokenProps} />
                      })}
                    </span>
                  </div>
                )
              })}
              </div>
            </pre>
          )}
        </Highlight>
      </RuledBox>
      <Caption text={caption} />
    </figure>
  )
}
