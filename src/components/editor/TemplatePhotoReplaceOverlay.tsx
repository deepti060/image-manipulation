'use client'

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
  dragTargetCell?: number | null
  dragLabel?: string
}

export function TemplatePhotoReplaceOverlay({
  collage,
  imageBox,
  hoveredCell,
  selectedCell,
  dragTargetCell = null,
  dragLabel = 'Drop photo to fit',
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
      {/* Clean hover / selection / drag-drop outline only (no cluttered pills over photos) */}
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
          const isDropTarget = dragTargetCell === index
          const isHovered = hoveredCell === index
          const isSelected = selectedCell === index
          if (!isDropTarget && !isHovered && !isSelected) return null
          return (
            <path
              key={index}
              d={geom.overlayPathD}
              fill={
                isDropTarget
                  ? 'rgba(13, 148, 136, 0.28)'
                  : isHovered
                    ? 'rgba(13, 148, 136, 0.10)'
                    : 'transparent'
              }
              stroke="#0d9488"
              strokeDasharray={isDropTarget ? '6 4' : undefined}
              strokeWidth={isDropTarget ? 3 : isHovered || isSelected ? 2 : 1.5}
              vectorEffect="non-scaling-stroke"
            />
          )
        })}
      </svg>

      {/* Drag-and-drop indicator badge */}
      {dragTargetCell !== null && (
        <div
          style={{
            left: imageBox.left,
            top: imageBox.top,
            width: imageBox.width,
            height: imageBox.height,
          }}
          className="pointer-events-none absolute z-20"
        >
          {orderedCells
            .filter(({ index }) => index === dragTargetCell)
            .map(({ index, geom }) => {
              const cx = geom.overlayBBox.x + geom.overlayBBox.width / 2
              const cy = geom.overlayBBox.y + geom.overlayBBox.height / 2
              return (
                <div
                  key={`tpl-drop-${index}`}
                  style={{ left: `${cx}%`, top: `${cy}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-teal-600 px-3 py-1 text-[11px] font-semibold text-white shadow-md"
                >
                  {dragLabel}
                </div>
              )
            })}
        </div>
      )}
    </>
  )
}
