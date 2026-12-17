import React from "react"
import { PortableText, PortableTextReactComponents } from "next-sanity"
import { sanityImage } from "@/sanity/image-builder"
import { SceneBlock } from "@/components/log-post/scene"
import { Block } from "@/components/log-post/blocks"
import { Carousel } from "@/components/log-post/carousel"
import { CodeBlock } from "@/components/log-post/code-block"
import { ShadowForward } from "./figures/shadow-forward"
import { ShadowOrder } from "./figures/shadow-order"
import { ShadowReverse } from "./figures/shadow-reverse"
import { Skeuomorphism } from "./figures/skeuomorphism"

// Images that have a drawn, sometimes interactive, version on the site. The Studio keeps showing the
// picture; the page swaps in the component. Keyed by Sanity asset id.
const FIGURES: Record<string, React.FC<{ label?: string }>> = {
  "image-973e87a6331d302a6aafbb95f5bee583ca887d9e-1400x1000-png": ShadowReverse,
  "image-2848b154055e7e10803642bd7eb4ae777dadf46f-1400x1000-png": ShadowForward,
  "image-000b206b94581eaa78f088d75ec32278a89e4f50-1400x1000-png": ShadowOrder,
  "image-e22780b04229cfb098d261d5f040080a90e0506a-2880x1000-png": Skeuomorphism,
}
const figureOf = (b: any) => (b?._type === "image" ? FIGURES[b.asset?._ref ?? b.asset?._id] : undefined)
const isHeading = (b: any) => /^h[1-6]$/.test(b?.style ?? "")

// Video files next to each other whose URL ends in #carousel are shown as one carousel.
const CAROUSEL = /#carousel$/

// A paragraph that is entirely Code-styled and whose first line is "// some-file.ext" is shown in the
// same panel as the /logs code block, with that file as its title. Formulas stay inline.
const LANGUAGE: Record<string, string> = { html: "javascript", js: "javascript", ts: "typescript", py: "python", ino: "arduino", sh: "bash" }
const codeOf = (b: any) => {
  if (b?._type !== "block" || !b.children?.length || !b.children.every((c: any) => c.marks?.includes("code"))) return null
  const text: string = b.children.map((c: any) => c.text).join("").replace(/\u00a0/g, " ")
  const m = text.match(/^\/\/ ([\w.-]+\.(\w+))\n([\s\S]+)$/)
  return m ? { filename: m[1], language: LANGUAGE[m[2]] ?? m[2], code: m[3] } : null
}

// Turns runs of blocks into layouts, so posts can be written as plain blocks in the Studio:
//  - adjacent "#carousel" videos -> one carousel
//  - a Code paragraph starting with "// file.ext" -> a code panel
//  - an H3 and its text, followed by one of FIGURES -> text on the left, figure on the right
const groupBlocks = (blocks: any[]) => {
  const out: any[] = []
  for (let i = 0; i < (blocks?.length ?? 0); i++) {
    const b = blocks[i]
    let j = i + 1
    if (b?._type === "video" && CAROUSEL.test(b.url ?? "")) {
      while (blocks[j]?._type === "video" && CAROUSEL.test(blocks[j].url ?? "")) j++
      out.push({ _type: "videoCarousel", _key: `carousel-${b._key}`, items: blocks.slice(i, j) })
      i = j - 1
      continue
    }
    const code = codeOf(b)
    if (code) {
      out.push({ _type: "codeBlock", _key: b._key, ...code })
      continue
    }
    if (b?.style === "h3") {
      while (blocks[j]?._type === "block" && !isHeading(blocks[j]) && !codeOf(blocks[j])) j++
      if (figureOf(blocks[j])) {
        out.push({ _type: "figureStep", _key: `step-${b._key}`, text: blocks.slice(i, j), figure: blocks[j] })
        i = j
        continue
      }
    }
    out.push(b)
  }
  return out
}

export type TArticleBlock = Array<
  | {
      _type: "block" | string;
      style?: string;
      children: Array<{
        _key: string;
        _type: "span" | string;
        text: string;
        marks?: string[];
      }>;
      markDefs?: any[];
      _key?: string;
    }
  | {
      _type: "image";
      asset: { _ref: string; _type: "reference" };
      alt?: string;
    }
>;

const serializer: Partial<PortableTextReactComponents> = {
  types: {
    // interactive three.js scene from the registry (client-only); -mx-4 cancels the wrapper's px-4
    sceneBlock: ({ value }) =>
      value?.scene ? (
        <div className="-mx-4 [--L:var(--h-line2)] sm:[--L:var(--h-line2-sm)]">
          <SceneBlock scene={value.scene} variant={value.variant} initialView={value.initialView} title={value.title} caption={value.caption} />
        </div>
      ) : null,

    // the same blocks as /logs; -mx-4 cancels the wrapper's px-4
    codeBlock: ({ value }) => (
      <div className="relative z-1 -mx-4 [--L:var(--h-line2)] sm:[--L:var(--h-line2-sm)]">
        <CodeBlock {...value} />
      </div>
    ),
    mediaBlock: ({ value }) => (
      <div className="relative z-1 -mx-4 [--L:var(--h-line2)] sm:[--L:var(--h-line2-sm)]">
        <Block block={value} />
      </div>
    ),

    figureStep: ({ value }) => (
      <div className="flex flex-col gap-x-8 lg:flex-row">
        <div className="min-w-0 flex-1">
          <PortableText value={value.text} components={serializer} />
        </div>
        <div className="min-w-0 shrink-0">
          <PortableText value={[value.figure]} components={serializer} />
        </div>
      </div>
    ),

    videoCarousel: ({ value }) => (
      <div className="relative z-1 -mx-4 [--L:var(--h-line2)] sm:[--L:var(--h-line2-sm)]">
        <Carousel ratio={16 / 9} captions={value.items.map((it: any) => it.caption)}>
          {value.items.map((it: any) => (
            <video
              key={it._key}
              src={it.url.replace(CAROUSEL, "")}
              aria-label={it.caption}
              autoPlay
              muted
              loop
              playsInline
              controls
              className="h-full w-full object-contain"
            />
          ))}
        </Carousel>
      </div>
    ),

    image: ({ value }) => {
      const Figure = figureOf(value)
      if (Figure) {
        return (
          <>
            <Figure label={value.alt} />
            {value.caption && (
              <p className="opacity-80 text-sm relative z-1 h-[calc(var(--h-line2)*1)] sm:h-[calc(var(--h-line2-sm)*1)]">{value.caption}</p>
            )}
          </>
        )
      }

      const imageUrl = sanityImage(value);
      
      // Don't render if image URL is invalid
      if (!imageUrl) {
        return null;
      }

      return (
        <>
          <img
            src={imageUrl} 
            alt={value.alt || "Blog image"}
            className="relative z-1 h-[calc(var(--h-line2)*10)] sm:h-[calc(var(--h-line2-sm)*10)] object-contain"
          />
          {value.caption && (
            <p className="opacity-80 text-sm relative z-1 h-[calc(var(--h-line2)*1)] sm:h-[calc(var(--h-line2-sm)*1)]">{value.caption}</p>
          )}
        </>
      );
    },

    video: ({ value }) => {
      const toYouTubeEmbed = (url?: string) => {
        if (!url) return ""
        try {
          const u = new URL(url)
          const host = u.hostname.replace(/^www\./, "")

          // youtube watch URL
          if (host.includes("youtube.com")) {
            if (u.pathname === "/watch") {
              const v = u.searchParams.get("v")
              if (v) return `https://www.youtube.com/embed/${v}?rel=0&modestbranding=1&playsinline=1`
            }

            // shorts URL: /shorts/ID
            if (u.pathname.startsWith("/shorts/")) {
              const parts = u.pathname.split("/")
              const id = parts[2]
              if (id) return `https://www.youtube.com/embed/${id}?rel=0&modestbranding=1&playsinline=1`
            }

            // already embed
            if (u.pathname.startsWith("/embed/")) {
              const parts = u.pathname.split("/")
              const id = parts[2]
              if (id) return `https://www.youtube.com/embed/${id}?rel=0&modestbranding=1&playsinline=1`
            }
          }

          // short youtu.be URL
          if (host === "youtu.be") {
            const id = u.pathname.replace(/^\//, "")
            if (id) return `https://www.youtube.com/embed/${id}?rel=0&modestbranding=1&playsinline=1`
          }
        } catch (e) {
          // fallback to regex to extract typical ID (11 chars) from many URL variants
          const m = url.match(/(?:v=|shorts\/|embed\/|\/)([0-9A-Za-z_-]{11})(?:\?|&|$)/)
          if (m) return `https://www.youtube.com/embed/${m[1]}?rel=0&modestbranding=1&playsinline=1`
        }
        // if not recognized, return the original URL (it may already be an embed URL)
        return url
      }

      const src = toYouTubeEmbed(value?.url)

      // a live web page (e.g. a class demo) rather than a video: show it taller,
      // and let it use the webcam and WebXR. "*" because the page may redirect to another host
      const isLivePage = /\.html?(?:[?#]|$)/i.test(src)
      const heightClass = isLivePage
        ? "h-[calc(var(--h-line2)*32)] sm:h-[calc(var(--h-line2-sm)*32)]"
        : "h-[calc(var(--h-line2)*10)] sm:h-[calc(var(--h-line2-sm)*10)]"
      const livePageAllow = isLivePage ? "; camera *; xr-spatial-tracking *; fullscreen *" : ""

      return (
        <>
          <div className={`relative ${heightClass}`}>
            <iframe
              className="absolute top-0 left-0 w-full h-full"
              title={value?.title || "video-player"}
              src={src}
              loading={isLivePage ? "lazy" : undefined}
              referrerPolicy="strict-origin-when-cross-origin"
              allow={`accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share${livePageAllow}`}
              allowFullScreen
            />
          </div>
          {value.caption && (
            <p className="opacity-80 text-sm relative z-1 h-[calc(var(--h-line2)*1)] sm:h-[calc(var(--h-line2-sm)*1)]">{value.caption}</p>
          )}
        </>
      )
    },
  },

  marks: {
    link: ({ children, value }) => {
      const rel = !value.href.startsWith("/") ? "noreferrer noopener" : undefined
      return (
        <a href={value.href} rel={rel} className="inline w-fit cursor-pointer border border-primary px-2 duration-1000 hover:blur-[2px]">
            {children}
        </a>
      )
    },
    code: ({ children }) => (
      <code className="code bg-primary">
        {children}
      </code>
    ),
  },

  block: {
    h4: ({ children }) => (
      <h4 className="h4 font-bold">
        {children}
      </h4>
    ),
  },
}

const LogsBlock: React.FC<{
  title: string
  blocks: TArticleBlock
}> = ({ title, blocks }) => {
  return (
    <>
      <div className="h-line2 sm:h-line2-sm body2 px-4 text-primary">{title}</div>
      <div className="body2 px-4">
        <PortableText value={groupBlocks(blocks)} components={serializer} />
      </div>
    </>
  )
}

export default LogsBlock
