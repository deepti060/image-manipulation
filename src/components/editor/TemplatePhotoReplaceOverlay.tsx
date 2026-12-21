'use client'

import { ArrowLeftRight } from 'lucide-react'
import { useMemo } from 'react'
import {
  resolveCollageCellGeometry,
  resolveTemplateDefinition,
} from '@/lib/imageProcessing/collage'
import type { CollageState } from '@/types/editor'

type TemplatePhotoReplaceOverlayProps = {
  collage: CollageState
  imageBox: { left: number; top: number; width: number; height: number }
  hoveredCell: number | null
  selectedCell: number | null
  onReplaceCell: (cellIndex: number) => void
}

export function TemplatePhotoReplaceOverlay({
  collage,
  imageBox,
  hoveredCell,
  selectedCell,
  onReplaceCell,
}: TemplatePhotoReplaceOverlayProps) {
  const resolved = useMemo(() => resolveTemplateDefinition(collage), [collage])

  const orderedCells = useMemo(() => {
    if (!resolved.isStaticTemplate || resolved.cells.length === 0) return []
    return resolved.cells
      .map((cell, index) => ({
        cell,
        index,
        geom: resolveCollageCellGeometry(
          collage,
          cell,
          resolved.cells,
          resolved.strokeMode,
          true,
        ),
      }))
      .sort((a, b) => (a.cell.zIndex ?? 0) - (b.cell.zIndex ?? 0) || a.index - b.index)
  }, [collage, resolved])

  if (orderedCells.length === 0 || imageBox.width <= 0 || imageBox.height <= 0) {
    return null
  }

  return (
    <>
      {/* Crisp hover / selection outline on photo slot (non-blocking so text remains clickable) */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        style={{
          left: imageBox.left,
          top: imageBox.top,
          width: imageBox.width,
          height: imageBox.height,
        }}
        className="pointer-events-none absolute z-10"
      >
        {orderedCells.map(({ index, geom }) => {
          const isHovered = hoveredCell === index
          const isSelected = selectedCell === index && isHovered
          if (!isHovered && !isSelected) return null
          return (
            <path
              key={index}
              d={geom.overlayPathD}
              fill="rgba(13, 148, 136, 0.10)"
              stroke="#0d9488"
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
            />
          )
        })}
      </svg>

      {/* Clickable "Replace" pills (visible on hover on desktop, always subtly visible on touch/mobile) */}
      <div
        style={{
          left: imageBox.left,
          top: imageBox.top,
          width: imageBox.width,
          height: imageBox.height,
        }}
        className="pointer-events-none absolute z-10"
      >
        {orderedCells.map(({ index, geom }) => {
          const isHovered = hoveredCell === index
          const cx = geom.overlayBBox.x + geom.overlayBBox.width / 2
          const bottomY = geom.overlayBBox.y + geom.overlayBBox.height

          return (
            <button
              key={`replace-${index}`}
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onReplaceCell(index)
              }}
              style={{
                left: `${cx}%`,
                top: `${Math.max(8, bottomY - 4)}%`,
              }}
              aria-label={`Replace photo ${index + 1}`}
              title={`Click to replace photo ${index + 1}`}
              className={`pointer-events-auto absolute flex -translate-x-1/2 -translate-y-full cursor-pointer items-center gap-1 whitespace-nowrap rounded-full bg-slate-900/75 px-2.5 py-1 text-[10px] font-semibold text-white shadow-md backdrop-blur-xs transition hover:scale-105 hover:bg-teal-600 md:px-3 md:py-1.5 md:text-[11px] ${
                isHovered ? 'opacity-100' : 'opacity-85 md:opacity-0'
              }`}
            >
              <ArrowLeftRight className="h-3 w-3" />
              <span>Replace</span>
            </button>
          )
        })}
      </div>
    </>
  )
}
