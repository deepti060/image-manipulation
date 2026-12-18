'use client'

import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import {
  computeCellCoverDrawMetrics,
  renderCollageImage,
  resolveCollageCellGeometry,
  resolveTemplateDefinition,
} from '@/lib/imageProcessing/collage'
import { loadHtmlImage } from '@/lib/imageProcessing/transforms'
import { useEditorStore } from '@/store/editorStore'
import type { CollageCellPhoto, EditorSnapshot } from '@/types/editor'

type CollageCanvasOverlayProps = {
  imageBox: { left: number; top: number; width: number; height: number }
  scale: number
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(new Error('Failed to read file'))
    reader.readAsDataURL(file)
  })
}

export function CollageCanvasOverlay({ imageBox, scale }: CollageCanvasOverlayProps) {
  const image = useEditorStore((s) => s.image)
  const collage = useEditorStore((s) => s.collage)
  const selectedCollageCell = useEditorStore((s) => s.selectedCollageCell)
  const texts = useEditorStore((s) => s.texts)
  const textGraphics = useEditorStore((s) => s.textGraphics)
  const shapes = useEditorStore((s) => s.shapes)
  const ungroupedGroupIds = useEditorStore((s) => s.ungroupedGroupIds)
  const adjustments = useEditorStore((s) => s.adjustments)
  const filter = useEditorStore((s) => s.filter)
  const frame = useEditorStore((s) => s.frame)

  const setCollage = useEditorStore((s) => s.setCollage)
  const setSelectedCollageCell = useEditorStore((s) => s.setSelectedCollageCell)
  const pushHistorySnapshot = useEditorStore((s) => s.pushHistorySnapshot)

  const [hoveredCell, setHoveredCell] = useState<number | null>(null)
  const [dragTargetCell, setDragTargetCell] = useState<number | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const uploadCellRef = useRef<number>(0)
  const panSeqRef = useRef(0)

  const panStateRef = useRef<{
    cellIndex: number
    startClientX: number
    startClientY: number
    startOffsetX: number
    startOffsetY: number
    maxPanX: number
    maxPanY: number
    moved: boolean
    snapshot: EditorSnapshot
  } | null>(null)

  const resolved = useMemo(
    () => (collage ? resolveTemplateDefinition(collage) : null),
    [collage],
  )

  const orderedCells = useMemo(() => {
    if (!collage || !resolved || resolved.cells.length === 0) return []
    return resolved.cells
      .map((cell, index) => ({
        cell,
        index,
        geom: resolveCollageCellGeometry(
          collage,
          cell,
          resolved.cells,
          resolved.strokeMode,
          resolved.isStaticTemplate,
        ),
      }))
      .sort((a, b) => (a.cell.zIndex ?? 0) - (b.cell.zIndex ?? 0) || a.index - b.index)
  }, [collage, resolved])

  if (!collage || !resolved || resolved.cells.length === 0 || imageBox.width <= 0 || imageBox.height <= 0) {
    return null
  }

  const applyCellFiles = async (files: FileList | File[], startCellIndex: number) => {
    const imageFiles = Array.from(files).filter((f) => f.type.startsWith('image/'))
    if (imageFiles.length === 0) return

    const loaded = await Promise.all(
      imageFiles.map(async (file) => {
        const src = await readFileAsDataUrl(file)
        if (!src) return null
        const img = await loadHtmlImage(src)
        return {
          src,
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
          scale: 1,
          offsetX: 0,
          offsetY: 0,
          rotation: 0,
        } satisfies CollageCellPhoto
      }),
    )
    const valid = loaded.filter((p): p is CollageCellPhoto => p !== null)
    if (valid.length === 0) return

    const nextPhotos = { ...collage.photos }
    const total = resolved.cells.length
    nextPhotos[startCellIndex] = valid[0]

    if (valid.length > 1) {
      const remainingIndices: number[] = []
      for (let i = 0; i < total; i++) {
        if (i !== startCellIndex && !nextPhotos[i]) remainingIndices.push(i)
      }
      let cursor = 0
      let fallback = (startCellIndex + 1) % total
      for (let i = 1; i < valid.length; i++) {
        if (cursor < remainingIndices.length) {
          nextPhotos[remainingIndices[cursor++]] = valid[i]
        } else {
          nextPhotos[fallback % total] = valid[i]
          fallback++
        }
      }
    }

    const nextCollage = { ...collage, photos: nextPhotos }
    const rendered = await renderCollageImage(nextCollage)
    setSelectedCollageCell(startCellIndex)
    setCollage(nextCollage, rendered, true)
  }

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) {
      void applyCellFiles(files, uploadCellRef.current)
    }
    e.target.value = ''
  }

  const handlePointerDown = (
    e: React.PointerEvent<SVGPathElement>,
    index: number,
    pixelBBox: { x: number; y: number; width: number; height: number },
  ) => {
    e.stopPropagation()
    setSelectedCollageCell(index)
    const photo = collage.photos[index]
    if (!photo) {
      panStateRef.current = {
        cellIndex: index,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startOffsetX: 0,
        startOffsetY: 0,
        maxPanX: 0,
        maxPanY: 0,
        moved: false,
        snapshot: {
          image,
          collage,
          texts,
          textGraphics,
          shapes,
          ungroupedGroupIds,
          adjustments: { ...adjustments },
          filter: { ...filter },
          frame: { ...frame },
        },
      }
      return
    }

    const { maxPanX, maxPanY } = computeCellCoverDrawMetrics(pixelBBox, photo)
    e.currentTarget.setPointerCapture(e.pointerId)
    panStateRef.current = {
      cellIndex: index,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startOffsetX: photo.offsetX,
      startOffsetY: photo.offsetY,
      maxPanX,
      maxPanY,
      moved: false,
      snapshot: {
        image,
        collage,
        texts,
        textGraphics,
        shapes,
        ungroupedGroupIds,
        adjustments: { ...adjustments },
        filter: { ...filter },
        frame: { ...frame },
      },
    }
  }

  const handlePointerMove = (e: React.PointerEvent<SVGPathElement>) => {
    const pan = panStateRef.current
    if (!pan) return
    const photo = collage.photos[pan.cellIndex]
    if (!photo) return

    const dxScreen = e.clientX - pan.startClientX
    const dyScreen = e.clientY - pan.startClientY
    if (Math.hypot(dxScreen, dyScreen) > 3) {
      pan.moved = true
    }
    if (!pan.moved) return
    if (pan.maxPanX <= 0 && pan.maxPanY <= 0) return

    const safeScale = scale || 1
    const dxCanvas = dxScreen / safeScale
    const dyCanvas = dyScreen / safeScale

    const nextOffsetX =
      pan.maxPanX > 0 ? Math.max(-1, Math.min(1, pan.startOffsetX + dxCanvas / pan.maxPanX)) : 0
    const nextOffsetY =
      pan.maxPanY > 0 ? Math.max(-1, Math.min(1, pan.startOffsetY + dyCanvas / pan.maxPanY)) : 0

    const nextCollage = {
      ...collage,
      photos: {
        ...collage.photos,
        [pan.cellIndex]: {
          ...photo,
          offsetX: nextOffsetX,
          offsetY: nextOffsetY,
        },
      },
    }
    const seq = ++panSeqRef.current
    void renderCollageImage(nextCollage).then((rendered) => {
      if (seq !== panSeqRef.current) return
      setCollage(nextCollage, rendered, false)
    })
  }

  const handlePointerUp = (e: React.PointerEvent<SVGPathElement>, index: number) => {
    const pan = panStateRef.current
    panStateRef.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }

    if (pan?.moved) {
      pushHistorySnapshot(pan.snapshot)
      return
    }

    if (!collage.photos[index]) {
      uploadCellRef.current = index
      fileInputRef.current?.click()
    }
  }

  const handleCellDrop = (e: DragEvent<SVGPathElement>, index: number) => {
    e.preventDefault()
    e.stopPropagation()
    setDragTargetCell(null)
    if (e.dataTransfer.files?.length) {
      void applyCellFiles(e.dataTransfer.files, index)
    }
  }

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        style={{
          left: imageBox.left,
          top: imageBox.top,
          width: imageBox.width,
          height: imageBox.height,
        }}
        className="absolute z-20 touch-none select-none"
      >
        {orderedCells.map(({ index, geom }) => {
          const hasPhoto = Boolean(collage.photos[index])
          const isSelected = selectedCollageCell === index
          const isHovered = hoveredCell === index
          const isDropTarget = dragTargetCell === index
          const cx = geom.overlayBBox.x + geom.overlayBBox.width / 2
          const cy = geom.overlayBBox.y + geom.overlayBBox.height / 2
          const plusR = Math.min(
            3.4,
            Math.max(2.0, Math.min(geom.overlayBBox.width, geom.overlayBBox.height) * 0.14),
          )

          return (
            <g key={index}>
              <path
                d={geom.overlayPathD}
                fill={
                  isDropTarget
                    ? 'rgba(13, 148, 136, 0.24)'
                    : !hasPhoto && isHovered
                      ? 'rgba(13, 148, 136, 0.08)'
                      : 'rgba(0, 0, 0, 0.001)'
                }
                stroke={
                  isDropTarget || isSelected
                    ? '#0d9488'
                    : isHovered
                      ? 'rgba(13, 148, 136, 0.7)'
                      : !hasPhoto
                        ? '#cbd5e1'
                        : 'transparent'
                }
                strokeDasharray={
                  !hasPhoto && !isDropTarget && !isSelected && !isHovered ? '4 3' : undefined
                }
                strokeWidth={isDropTarget || isSelected ? 2.5 : 1.5}
                vectorEffect="non-scaling-stroke"
                className={hasPhoto ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}
                onPointerEnter={() => setHoveredCell(index)}
                onPointerLeave={() => setHoveredCell((prev) => (prev === index ? null : prev))}
                onPointerDown={(e) => handlePointerDown(e, index, geom.pixelBBox)}
                onPointerMove={handlePointerMove}
                onPointerUp={(e) => handlePointerUp(e, index)}
                onPointerCancel={(e) => handlePointerUp(e, index)}
                onDragOver={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  if (dragTargetCell !== index) setDragTargetCell(index)
                }}
                onDragLeave={(e) => {
                  e.stopPropagation()
                  setDragTargetCell((prev) => (prev === index ? null : prev))
                }}
                onDrop={(e) => handleCellDrop(e, index)}
              />

              {!hasPhoto && (
                <g className="pointer-events-none">
                  <circle
                    cx={cx}
                    cy={cy}
                    r={plusR}
                    fill={isHovered || isSelected ? '#0d9488' : '#cbd5e1'}
                  />
                  <line
                    x1={cx - plusR * 0.42}
                    y1={cy}
                    x2={cx + plusR * 0.42}
                    y2={cy}
                    stroke="#ffffff"
                    strokeWidth={0.6}
                    strokeLinecap="round"
                  />
                  <line
                    x1={cx}
                    y1={cy - plusR * 0.42}
                    x2={cx}
                    y2={cy + plusR * 0.42}
                    stroke="#ffffff"
                    strokeWidth={0.6}
                    strokeLinecap="round"
                  />
                </g>
              )}
            </g>
          )
        })}
      </svg>
    </>
  )
}
