// Scene registry: scene key (the `scene` field of a sceneBlock) → static meta + lazy module.
// To add a scene: create ./<key>/index.ts exporting a SceneModule, add an entry here, and add the
// key (and any variants / initial views) to the sceneBlock options in klogs-cms
// (schemaTypes/objects/sceneBlock.ts).
import type { SceneMeta, SceneModule } from "../types"

export type SceneEntry = SceneMeta & { load: () => Promise<SceneModule> }

export const SCENES: Record<string, SceneEntry> = {
  nofoto: {
    label: "NO FOTO installation study",
    modes: [
      { id: "gallery", label: "Gallery view", theme: "dark", hint: "Drag to look around · click, then scroll to zoom" },
      { id: "plan", label: "Plan", theme: "light", hint: "Drag to orbit · click, then scroll to zoom · drag up for a top view" },
    ],
    variants: [
      { id: "1", label: "1 strip · NO FOTO" },
      { id: "3", label: "3 panels · license clause" },
    ],
    defaultVariant: "1",
    lines: [16, 18],
    footnote: {
      text: "Simulation: dimensions are to scale, lighting and flicker banding are approximate. Clause text from",
      link: { label: "Instagram Terms of Use", href: "https://help.instagram.com/581066165581870" },
    },
    load: () => import("./nofoto").then((m) => m.default),
  },
}

export type SceneKey = keyof typeof SCENES
