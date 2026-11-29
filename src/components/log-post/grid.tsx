import React from "react"
import { twMerge } from "tailwind-merge"

// Everything on a post page is measured in ruled lines.
// `--L` is one line2 row: 27px on phones, 36px from `sm` up (same as LinesBackground size="line2").
export const POST_ROOT_CLASS = "[--L:var(--h-line2)] sm:[--L:var(--h-line2-sm)]"

/** CSS length for n ruled lines, e.g. L(6) → calc(var(--L) * 6) */
export const L = (n: number) => `calc(var(--L) * ${n})`

/**
 * A bordered box whose horizontal borders land exactly on ruled lines.
 * Top border is pulled up 1px onto the line above; children should be whole-line rows
 * that each draw their own border-b.
 */
export const RuledBox: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className, ...props }) => (
  <div className={twMerge("-mt-px border-x border-t border-primary", className)} {...props} />
)

/** One line of vertical space. */
export const Gap: React.FC<{ lines?: number }> = ({ lines = 1 }) => <div aria-hidden style={{ height: L(lines) }} />

/** A row exactly n lines tall, with a bottom border on the line. */
export const Row: React.FC<React.HTMLAttributes<HTMLDivElement> & { lines?: number }> = ({
  lines = 1,
  className,
  style,
  ...props
}) => <div className={twMerge("flex items-center border-b border-primary", className)} style={{ height: L(lines), ...style }} {...props} />

export const pad = (n: number) => String(n).padStart(2, "0")

/**
 * Full-bleed wrapper for anything with solid borders: stretches edge to edge of the content
 * column, 1px past each side so the box's own side borders sit under the sidebars' borders
 * instead of doubling them.
 */
export const BLEED = "-mx-px"

/**
 * A media box that keeps the media's aspect ratio (nothing is cropped) but rounds its height to
 * whole ruled lines, so everything after it stays on the grid. Pure CSS: container query width
 * + round(); browsers without round() fall back to the exact aspect ratio.
 */
export const SnapBox: React.FC<{ ratio: number; maxLines?: number; className?: string; children: React.ReactNode }> = ({
  ratio,
  maxLines = 20,
  className,
  children,
}) => (
  <div className="snap-wrap">
    <div className={twMerge("snap", className)} style={{ "--r": ratio || 1, "--snap-max": L(maxLines) } as React.CSSProperties}>
      {children}
    </div>
  </div>
)
