"use client"

import React from "react"
import ResizablePanel from "./resizable-panel"
import { LINE1_SIZE_SM, MAX_CONTENT_WIDTH_SM } from "@/styles/shared"
import dynamic from "next/dynamic"
import { usePathname } from "next/navigation"

// The drawing layer + its floating toolbar live on every page, so the drawing carries across pages.
const FreeDrawing = dynamic(() => import("@/components/_ui/free-drawing"), { ssr: false })

const DrawingPanel: React.FC = () => {
  const pathname = usePathname()
  return (
    <div>
      <FreeDrawing />
      {pathname === "/" && (
        <ResizablePanel
          className="z-1 pointer-events-none fixed top-0 h-screen w-content sm:w-content-sm"
          style={{ width: MAX_CONTENT_WIDTH_SM, left: LINE1_SIZE_SM }}
        />
      )}
    </div>
  )
}

export default DrawingPanel
