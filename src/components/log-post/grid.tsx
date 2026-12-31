import React from "react"
import { twMerge } from "tailwind-merge"

// Everything on a post page is measured in ruled lines.
// `--L` is one line2 row: 27px on phones, 36px from `sm` up (same as LinesBackground size="line2").
export const POST_ROOT_CLASS = "[--L:var(--h-line2)] sm:[--L:var(--h-line2-sm)]"

/** CSS length for n ruled lines, e.g. L(6) → calc(var(--L) * 6) */
export const L = (n: number) => `calc(var(--L) * ${n})`

/**
 * A group of whole-line rows. No horizontal borders: solid rules drawn by the page don't land
 * exactly on the background's dashed lines in every browser/zoom, so structure comes from the
 * ruled lines themselves plus highlighted (background-filled) rows — see HL.
 */
export const RuledBox: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className, ...props }) => (
  <div className={className} {...props} />
)

/** Edge-to-edge wrapper for blocks with vertical borders: 1px past each side so the outer
 *  borders sit under the sidebars' borders instead of doubling them. */
export const EDGE = "-mx-px"

/** Background for highlighted lines (section headings, table labels, card/insight titles). */
// a faint tint of the primary: the secondary (yellow) is kept for accents and hover only
export const HL = "bg-[color-mix(in_srgb,var(--primary-default)_7%,transparent)]"

/** The same tint, but solid: for rows two lines tall, so no ruled line runs through their text. */
export const HL_SOLID = "bg-[color-mix(in_srgb,var(--primary-default)_7%,var(--tertiary-default))]"

/** One line of vertical space. */
export const Gap: React.FC<{ lines?: number }> = ({ lines = 1 }) => <div aria-hidden style={{ height: L(lines) }} />

/** A row exactly n lines tall. */
export const Row: React.FC<React.HTMLAttributes<HTMLDivElement> & { lines?: number }> = ({
  lines = 1,
  className,
  style,
  ...props
}) => <div className={twMerge("flex items-center", className)} style={{ height: L(lines), ...style }} {...props} />

export const pad = (n: number) => String(n).padStart(2, "0")

/** Inset for row-based blocks: with the cells' own px-3 their text lines up with paragraphs (px-4). */
export const BLEED = "px-1"

export { SnapBox } from "./snap-box"

/** Big quote type, shared by written and spoken quotes. */
export const QuoteText: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="text-[22px] text-text-primary sm:text-[28px]" style={{ lineHeight: L(1), fontFamily: "var(--font-monoton)" }}>
    {children}
  </p>
)

/** The site's link style: a thin primary box that blurs on hover (same as the older log blocks). */
export const LINK = "inline w-fit cursor-pointer border border-primary px-2 duration-1000 hover:blur-[2px]"
