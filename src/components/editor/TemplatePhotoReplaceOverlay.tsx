'use client'

import { EyeOff, Lock, Upload } from 'lucide-react'
import { useMemo } from 'react'
import {
  isCollageCellHidden,
  isCollageCellLocked,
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
  hideActions?: boolean
  onReplaceCell: (cellIndex: number) => void
}

export function TemplatePhotoReplaceOverlay({
  collage,
  imageBox,
  hoveredCell,
  selectedCell,
  dragTargetCell = null,
  dragLabel = 'Drop photo to fit',
  hideActions = false,
  onReplaceCell,
}: TemplatePhotoReplaceOverlayProps) {
  const resolved = useMemo(() => resolveTemplateDefinition(collage), [collage])

  const orderedCells = useMemo(() => {
    if (!resolved.isStaticTemplate || resolved.cells.length === 0) return []
    const deletedSet = new Set(collage.deletedCells ?? [])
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
      .filter(({ index }) => !deletedSet.has(index))
      .sort((a, b) => (a.cell.zIndex ?? 0) - (b.cell.zIndex ?? 0) || a.index - b.index)
  }, [collage, resolved])

  if (orderedCells.length === 0 || imageBox.width <= 0 || imageBox.height <= 0) {
    return null
  }

  return (
    <>
      {/* Clean hover / selection / empty / drag-drop outline */}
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
          const hasPhoto = Boolean(collage.photos[index])
          const isDropTarget = dragTargetCell === index
          const isHovered = hoveredCell === index
          const isSelected = selectedCell === index
          if (!isDropTarget && !isHovered && !isSelected && hasPhoto) return null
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
              stroke={
                isDropTarget || isHovered || isSelected ? '#0d9488' : '#cbd5e1'
              }
              strokeDasharray={
                isDropTarget
                  ? '6 4'
                  : !hasPhoto && !isSelected && !isHovered
                    ? '5 4'
                    : undefined
              }
              strokeWidth={isDropTarget ? 3 : isHovered || isSelected ? 2 : 1.5}
              vectorEffect="non-scaling-stroke"
            />
          )
        })}
      </svg>

      {/* Replace / Upload button on selected, hovered, or empty photo slots */}
      {!hideActions && dragTargetCell === null && (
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
            const hasPhoto = Boolean(collage.photos[index])
            const isLocked = isCollageCellLocked(collage, index)
            const isHidden = isCollageCellHidden(collage, index)
            const isHovered = hoveredCell === index
            const isSelected = selectedCell === index
            if (isHidden) {
              if (!isSelected && !isHovered) return null
              const cx = geom.overlayBBox.x + geom.overlayBBox.width / 2
              const bottomY = geom.overlayBBox.y + geom.overlayBBox.height
              return (
                <div
                  key={`tpl-hidden-${index}`}
                  style={{
                    left: `${cx}%`,
                    top: `${Math.max(10, bottomY - 4)}%`,
                  }}
                  className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-full items-center gap-1 whitespace-nowrap rounded-full bg-slate-900/80 px-2.5 py-1 text-[10px] font-semibold text-white shadow-md backdrop-blur-xs md:text-[11px]"
                >
                  <EyeOff className="h-3 w-3 shrink-0" />
                  <span>Hidden</span>
                </div>
              )
            }
            if (isLocked) {
              if (!isSelected && !isHovered) return null
              const cx = geom.overlayBBox.x + geom.overlayBBox.width / 2
              const bottomY = geom.overlayBBox.y + geom.overlayBBox.height
              return (
                <div
                  key={`tpl-lock-${index}`}
                  style={{
                    left: `${cx}%`,
                    top: `${Math.max(10, bottomY - 4)}%`,
                  }}
                  className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-full items-center gap-1 whitespace-nowrap rounded-full bg-slate-900/80 px-2.5 py-1 text-[10px] font-semibold text-white shadow-md backdrop-blur-xs md:text-[11px]"
                >
                  <Lock className="h-3 w-3 shrink-0" />
                  <span>Locked</span>
                </div>
              )
            }
            if (hasPhoto && !isSelected && !isHovered) return null

            const cx = geom.overlayBBox.x + geom.overlayBBox.width / 2
            const cy = geom.overlayBBox.y + geom.overlayBBox.height / 2
            const bottomY = geom.overlayBBox.y + geom.overlayBBox.height

            return (
              <button
                key={`tpl-action-${index}`}
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation()
                  onReplaceCell(index)
                }}
                style={{
                  left: `${cx}%`,
                  top: hasPhoto ? `${Math.max(10, bottomY - 4)}%` : `${cy}%`,
                }}
                aria-label={
                  hasPhoto
                    ? `Replace photo in slot ${index + 1}`
                    : `Upload photo to slot ${index + 1}`
                }
                title={
                  hasPhoto
                    ? `Click to replace photo ${index + 1}`
                    : `Click to upload photo to slot ${index + 1}`
                }
                className={`pointer-events-auto absolute flex -translate-x-1/2 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold text-white shadow-md backdrop-blur-xs transition hover:scale-105 md:px-3 md:py-1.5 md:text-[11px] ${
                  hasPhoto
                    ? '-translate-y-full bg-slate-900/80 hover:bg-teal-600'
                    : '-translate-y-1/2 bg-teal-600 hover:bg-teal-700'
                }`}
              >
                <Upload className="h-3 w-3 shrink-0" />
                <span>{hasPhoto ? 'Replace' : 'Upload'}</span>
              </button>
            )
          })}
        </div>
      )}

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
