// The order logs appear in on the home page (and wherever the full list is used).
// Winners first, then XR, Co-op, Physical Computing, AI, Live Documentation, Web,
// and commercial work last, with ParallelChain at the very end.
// A log that isn't listed here (e.g. a new one) goes just before the commercial group.

export const LOG_ORDER = [
  // Winners
  "moma-moment", // Best Overall, MoMA x NYU SPS Hackathon
  "nospareroom", // Best Creativity, Parsons Playful Interaction Hackathon
  "nyc-sonyc-playground", // Audience's Choice, Re:imagining Urban Data
  "photon", // quantum hackathon
  // XR
  "fotofoto",
  // Co-op
  "share-the-line",
  "simp",
  // Physical computing
  "no-foto",
  "io-sundial",
  "magic-wand",
  // AI
  "klt-tracker",
  "ok-robot-house",
  // Live documentation
  "midigraph",
  "call-me",
  "virtual-dancefloor",
  "panic360",
  // Web / creative coding
  "portfolio-site",
  "streets",
  "chainmail",
  "post-artem",
  "meetup-at-the-london-bridge",
  "my-name-is",
  "invisible-ink",
  "your-docs",
  "blackmidi",
  // Commercial
  "i-x-y-z-w",
  "unbroken-thread",
  "parallelchain-landing-page-design-dev",
  "parallelchain-design-system",
  "paralellchain-ekyc-mobile-app",
]

const COMMERCIAL_START = LOG_ORDER.indexOf("i-x-y-z-w")

const slugOf = (slug: unknown) =>
  typeof slug === "string" ? slug : slug && typeof slug === "object" && "current" in slug ? String((slug as { current: unknown }).current) : ""

export function sortLogs<T extends { slug?: unknown; title?: string | null }>(logs: T[]): T[] {
  const rank = (l: T) => {
    const i = LOG_ORDER.indexOf(slugOf(l.slug))
    return i >= 0 ? i : COMMERCIAL_START - 0.5
  }
  return [...logs].sort((a, b) => rank(a) - rank(b) || (a.title ?? "").localeCompare(b.title ?? ""))
}
