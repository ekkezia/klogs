import 'server-only'

import { sanityFetch } from "@/sanity/client"

// Full-text search over every log: title, overview, description, notes, tech stacks, categories and
// all the text inside the post's sections (captions, diagrams, code, facts…). Runs on the server, so
// none of that text is sent to the browser. Every word of the query must appear somewhere (AND),
// case- and accent-insensitive. Returns the matching log _ids.
// A query starting with # ("#WebXR", "#3D Printing") is a tag: it only looks at the tech stack.

const normalise = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")

// Collect every human-readable string in a document, skipping Sanity internals and bare URLs
const collectText = (value: unknown, out: string[]) => {
  if (typeof value === "string") {
    if (!/^https?:\/\//.test(value)) out.push(value)
  } else if (Array.isArray(value)) {
    for (const v of value) collectText(v, out)
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      if (k.startsWith("_") || k === "asset" || k === "url" || k === "href") continue
      collectText(v, out)
    }
  }
}

export default async function searchLogIds(query: string): Promise<Set<string>> {
  const q = normalise(query).trim()
  const tag = q.startsWith("#") ? q.slice(1).trim() : null
  const terms = q.split(/\s+/).filter(Boolean)
  if (!terms.length) return new Set()

  const docs = await sanityFetch<Record<string, unknown>[]>({
    query: `*[_type == "article"]{ ..., "categoryTitles": categories[]->title }`,
  })

  const ids = new Set<string>()
  for (const doc of docs ?? []) {
    if (tag !== null) {
      const stacks = (doc.techStacks ?? []) as { label?: string }[]
      if (stacks.some((t) => normalise(t?.label ?? "").includes(tag))) ids.add(doc._id as string)
      continue
    }
    const parts: string[] = []
    collectText(doc, parts)
    const text = normalise(parts.join(" "))
    if (terms.every((t) => text.includes(t))) ids.add(doc._id as string)
  }
  return ids
}
