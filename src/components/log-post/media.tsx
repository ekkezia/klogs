import React from "react"
import { TAsset, TMediaItem, TMediaLayout } from "@/types/log-sections"
import { L, Row, SnapBox } from "./grid"
import { Carousel } from "./carousel"
import { SpokenQuote } from "./spoken-quote"

// Sanity image URL, resized for the web — GIFs are passed through untouched so they keep animating.
export const imgSrc = (a?: TAsset | null, w = 1600) => {
  if (!a?.url) return ""
  return a.url.endsWith(".gif") ? a.url : `${a.url}?w=${w}&auto=format&fit=max`
}

// "?t=117", "?t=1m57s" or "?start=117" → seconds, so a link can open at a chosen moment
const startSeconds = (u: URL) => {
  const t = u.searchParams.get("t") ?? u.searchParams.get("start") ?? ""
  const m = t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/)
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0
}

export const youTubeEmbed = (url?: string) => {
  if (!url) return ""
  try {
    const u = new URL(url)
    const host = u.hostname.replace(/^www\./, "")
    let id = ""
    if (host === "youtu.be") id = u.pathname.slice(1)
    else if (u.pathname === "/watch") id = u.searchParams.get("v") ?? ""
    else if (/^\/(shorts|embed)\//.test(u.pathname)) id = u.pathname.split("/")[2]
    const start = startSeconds(u)
    if (id) return `https://www.youtube.com/embed/${id}?rel=0&modestbranding=1&playsinline=1${start ? `&start=${start}` : ""}`
    if (host.includes("vimeo.com")) return `https://player.vimeo.com/video/${u.pathname.split("/").pop()}`
  } catch {}
  return url
}

/** An uploaded sound file is shown as a quote you can play, not as a video. */
const isAudio = (url?: string) => /\.(m4a|mp3|wav|ogg|aac)$/i.test(url ?? "")

/** One media item filling its box (box height is set by the layout). */
const MediaItem: React.FC<{ item: TMediaItem; fit?: "contain" | "cover" }> = ({ item, fit = "contain" }) => {
  const fitClass = fit === "cover" ? "object-cover" : "object-contain"
  if (item._type === "image") {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={imgSrc(item)} alt={item.alt ?? item.caption ?? ""} loading="lazy" className={`h-full w-full ${fitClass}`} />
  }
  if (item._type === "videoFile") {
    return (
      <video
        src={item.fileUrl}
        poster={imgSrc(item.poster)}
        autoPlay
        muted
        loop
        playsInline
        className={`h-full w-full ${fitClass}`}
      />
    )
  }
  return (
    <iframe
      src={youTubeEmbed(item.url)}
      title={item.caption ?? "video"}
      className="h-full w-full"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      allowFullScreen
    />
  )
}

const Caption: React.FC<{ text?: string | null; inset?: boolean }> = ({ text, inset = true }) =>
  text ? (
    <p
      className={`body4 truncate uppercase tracking-wide !text-primary ${inset ? "px-4" : ""}`}
      style={{ height: L(1), lineHeight: L(1) }}
    >
      {text}
    </p>
  ) : null

// Strip height in ruled lines. Every other layout keeps each item's own aspect ratio (never cropped),
// with the height rounded to whole lines by SnapBox; MAX caps very tall (portrait) items.
const H = { strip: 5 }
const MAX = { full: 20, grid2: 16, grid3: 12 }

/** Aspect ratio for an item's box: images use their real size, uploaded videos use their poster's, embeds are 16:9. */
const ratioOf = (it: TMediaItem) =>
  it._type === "image" && it.dims?.aspectRatio
    ? it.dims.aspectRatio
    : it._type === "videoFile" && it.poster?.dims?.aspectRatio
      ? it.poster.dims.aspectRatio
      : 16 / 9

export const MediaBlock: React.FC<{ layout?: TMediaLayout; items: TMediaItem[]; caption?: string | null }> = ({
  layout = "full",
  items,
  caption,
}) => {
  if (!items?.length) return null

  if (layout === "grid2" || layout === "grid3") {
    const cols = layout === "grid2" ? "sm:grid-cols-2" : "grid-cols-2 sm:grid-cols-3"
    return (
      <figure>
        <div className={`grid gap-x-4 px-4 ${layout === "grid2" ? "grid-cols-1" : ""} ${cols}`} style={{ rowGap: L(1) }}>
          {items.map((it) => (
            <div key={it._key} className="min-w-0">
              <SnapBox ratio={ratioOf(it)} maxLines={MAX[layout]}>
                <MediaItem item={it} />
              </SnapBox>
              <Caption text={it.caption} inset={false} />
            </div>
          ))}
        </div>
        <Caption text={caption} />
      </figure>
    )
  }

  // Masonry: videos first at full width, then images in columns at their own aspect ratio (never cropped).
  if (layout === "masonry") {
    const videos = items.filter((it) => it._type !== "image")
    const images = items.filter((it) => it._type === "image")
    const cols = images.length >= 5 ? "columns-2 sm:columns-3" : "columns-1 sm:columns-2"
    return (
      <figure>
        <div className="flex flex-col" style={{ rowGap: L(1) }}>
          {videos.map((it) => (
            <div key={it._key} className="px-4">
              <SnapBox ratio={ratioOf(it)} maxLines={MAX.full}>
                <MediaItem item={it} />
              </SnapBox>
              <Caption text={it.caption} inset={false} />
            </div>
          ))}
          {images.length > 0 && (
            <div className={`${cols} gap-3 px-4`}>
              {images.map((it) => (
                <div key={it._key} className="mb-3 break-inside-avoid">
                  <div style={{ aspectRatio: ratioOf(it) }}>
                    <MediaItem item={it} />
                  </div>
                  <Caption text={it.caption} inset={false} />
                </div>
              ))}
            </div>
          )}
        </div>
        <Caption text={caption} />
      </figure>
    )
  }

  // One item at a time at full width; arrows under the media step through them.
  if (layout === "carousel") {
    return (
      <Carousel ratio={ratioOf(items[0])} caption={caption} captions={items.map((it) => it.caption)}>
        {items.map((it) => (
          <MediaItem key={it._key} item={it} />
        ))}
      </Carousel>
    )
  }

  if (layout === "strip") {
    return (
      <figure>
        <div className="flex gap-2 overflow-x-auto px-4" style={{ height: L(H.strip) }}>
          {items.map((it) => {
            const ratio = it._type === "image" && it.dims?.aspectRatio ? it.dims.aspectRatio : 1
            return (
              <div key={it._key} className="h-full shrink-0" style={{ aspectRatio: ratio }}>
                <MediaItem item={it} fit="cover" />
              </div>
            )
          })}
        </div>
        <Caption text={caption} />
      </figure>
    )
  }

  // full + stack: one item per box, full width at its own aspect ratio
  return (
    <figure>
      <div className="flex flex-col" style={{ rowGap: L(1) }}>
      {items.map((it) =>
        it._type === "videoFile" && isAudio(it.fileUrl) ? (
          <div key={it._key} className="px-4">
            <SpokenQuote src={it.fileUrl} caption={it.caption ?? ""} />
          </div>
        ) : (
        <div key={it._key}>
          <div className="px-4">
            <SnapBox ratio={ratioOf(it)} maxLines={MAX.full}>
              <MediaItem item={it} />
            </SnapBox>
          </div>
          <Caption text={it.caption} />
        </div>
        )
      )}
      </div>
      <Caption text={caption} />
    </figure>
  )
}

export { Row }
