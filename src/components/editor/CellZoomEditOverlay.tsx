'use client'

import { Check, FlipHorizontal2, RotateCw, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  computeCellCoverDrawMetrics,
  renderCollageImage,
  resolveCollageCellGeometry,
  resolveTemplateDefinition,
} from '@/lib/imageProcessing/collage'
import { useEditorStore } from '@/store/editorStore'
import type { CollageCellPhoto } from '@/types/editor'
import { buildSvgImageAttrs } from './CollageCanvasOverlay'

type CellZoomEditOverlayProps = {
  imageBox: { left: number; top: number; width: number; height: number }
}

export function CellZoomEditOverlay({ imageBox }: CellZoomEditOverlayProps) {
  const collage = useEditorStore((s) => s.collage)
  const cellIndex = useEditorStore((s) => s.collageZoomEditCell)
  const setCollage = useEditorStore((s) => s.setCollage)
  const setCollageZoomEditCell = useEditorStore((s) => s.setCollageZoomEditCell)

  const originalPhoto = collage && cellIndex !== null ? (collage.photos[cellIndex] ?? null) : null
  const [draft, setDraft] = useState<CollageCellPhoto | null>(originalPhoto)
  const [saving, setSaving] = useState(false)

  const svgRef = useRef<SVGSVGElement | null>(null)
  const ghostImgRef = useRef<SVGImageElement | null>(null)
  const mainImgRef = useRef<SVGImageElement | null>(null)
  const draftRef = useRef<CollageCellPhoto | null>(draft)
  const panRef = useRef<{
    startClientX: number
    startClientY: number
    startOffsetX: number
    startOffsetY: number
    maxPanX: number
    maxPanY: number
    basePhoto: CollageCellPhoto
  } | null>(null)

  useEffect(() => {
    draftRef.current = draft
  }, [draft])

  const resolved = useMemo(
    () => (collage ? resolveTemplateDefinition(collage) : null),
    [collage],
  )
  const geom = useMemo(() => {
    if (!collage || !resolved || cellIndex === null) return null
    const cell = resolved.cells[cellIndex]
    if (!cell) return null
    return resolveCollageCellGeometry(
      collage,
      cell,
      resolved.cells,
      resolved.strokeMode,
      resolved.isStaticTemplate,
    )
  }, [collage, cellIndex, resolved])

  const applyDirectAttrs = useCallback(
    (photo: CollageCellPhoto) => {
      if (!geom) return
      const attrs = buildSvgImageAttrs(geom.pixelBBox, photo)
      for (const el of [ghostImgRef.current, mainImgRef.current]) {
        if (!el) continue
        el.setAttribute('x', String(attrs.x))
        el.setAttribute('y', String(attrs.y))
        el.setAttribute('width', String(attrs.width))
        el.setAttribute('height', String(attrs.height))
        el.setAttribute('transform', attrs.transform)
      }
    },
    [geom],
  )

  const handleDone = useCallback(() => {
    if (!collage || cellIndex === null || !draftRef.current || saving) {
      setCollageZoomEditCell(null)
      return
    }
    setSaving(true)
    const nextCollage = {
      ...collage,
      photos: {
        ...collage.photos,
        [cellIndex]: draftRef.current,
      },
    }
    void renderCollageImage(nextCollage)
      .then((rendered) => {
        setCollage(nextCollage, rendered, true)
      })
      .finally(() => {
        setSaving(false)
        setCollageZoomEditCell(null)
      })
  }, [cellIndex, collage, saving, setCollage, setCollageZoomEditCell])

  const handleCancel = useCallback(() => {
    setCollageZoomEditCell(null)
  }, [setCollageZoomEditCell])

  // Keyboard shortcuts: Enter to commit, Escape to cancel
  useEffect(() => {
    if (cellIndex === null) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCancel()
      else if (e.key === 'Enter') handleDone()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [cellIndex, handleCancel, handleDone])

  // Non-passive wheel listener for smooth zoom
  useEffect(() => {
    const svg = svgRef.current
    if (!svg || !geom) return
    const onWheel = (e: globalThis.WheelEvent) => {
      const cur = draftRef.current
      if (!cur) return
      e.preventDefault()
      e.stopPropagation()
      const factor = Math.exp(-e.deltaY * 0.0022)
      const minScale = cur.fitMode === 'contain' ? 0.5 : 1
      const nextScale = Math.max(minScale, Math.min(4, Number((cur.scale * factor).toFixed(3))))
      if (nextScale === cur.scale) return
      const nextPhoto: CollageCellPhoto = { ...cur, scale: nextScale }
      draftRef.current = nextPhoto
      applyDirectAttrs(nextPhoto)
      setDraft(nextPhoto)
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [applyDirectAttrs, geom])

  if (!collage || cellIndex === null || !draft || !geom || imageBox.width <= 0 || imageBox.height <= 0) {
    return null
  }

  const attrs = buildSvgImageAttrs(geom.pixelBBox, draft)
  const minPct = draft.fitMode === 'contain' ? 50 : 100
  const maxPct = 400
  const zoomPct = Math.round(draft.scale * 100)

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.stopPropagation()
    const cur = draftRef.current
    if (!cur) return
    const { maxPanX, maxPanY } = computeCellCoverDrawMetrics(geom.pixelBBox, cur)
    e.currentTarget.setPointerCapture(e.pointerId)
    panRef.current = {
      startClientX: e.clientX,
      startClientY: e.clientY,
      startOffsetX: cur.offsetX,
      startOffsetY: cur.offsetY,
      maxPanX,
      maxPanY,
      basePhoto: cur,
    }
  }

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const pan = panRef.current
    if (!pan) return
    const safeScale = imageBox.width / Math.max(1, collage.width)
    const dxCanvas = (e.clientX - pan.startClientX) / (safeScale || 1)
    const dyCanvas = (e.clientY - pan.startClientY) / (safeScale || 1)
    const nextOffsetX =
      pan.maxPanX > 0 ? Math.max(-1, Math.min(1, pan.startOffsetX + dxCanvas / pan.maxPanX)) : 0
    const nextOffsetY =
      pan.maxPanY > 0 ? Math.max(-1, Math.min(1, pan.startOffsetY + dyCanvas / pan.maxPanY)) : 0
    const nextPhoto: CollageCellPhoto = {
      ...pan.basePhoto,
      offsetX: nextOffsetX,
      offsetY: nextOffsetY,
    }
    draftRef.current = nextPhoto
    applyDirectAttrs(nextPhoto)
  }

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!panRef.current) return
    panRef.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    if (draftRef.current) setDraft(draftRef.current)
  }

  const handleDoubleClick = () => {
    const cur = draftRef.current
    if (!cur) return
    const nextScale = cur.scale > 1.2 ? 1 : 1.8
    const nextPhoto: CollageCellPhoto = {
      ...cur,
      scale: nextScale,
      offsetX: nextScale === 1 ? 0 : cur.offsetX,
      offsetY: nextScale === 1 ? 0 : cur.offsetY,
    }
    draftRef.current = nextPhoto
    applyDirectAttrs(nextPhoto)
    setDraft(nextPhoto)
  }

  const cellCenterXPx = imageBox.left + ((geom.overlayBBox.x + geom.overlayBBox.width / 2) / 100) * imageBox.width
  const cellTopPx = imageBox.top + (geom.overlayBBox.y / 100) * imageBox.height

  return (
    <>
      {/* Subtle scrim over canvas so zoomed photo pops clearly */}
      <div
        onClick={handleDone}
        style={{
          left: imageBox.left,
          top: imageBox.top,
          width: imageBox.width,
          height: imageBox.height,
        }}
        className="absolute z-25 bg-slate-950/45 backdrop-blur-[1px]"
      />

      {/* Full unclipped translucent photo + crisp clipped photo inside cell shape */}
      <svg
        ref={svgRef}
        viewBox={`0 0 ${collage.width} ${collage.height}`}
        preserveAspectRatio="none"
        style={{
          left: imageBox.left,
          top: imageBox.top,
          width: imageBox.width,
          height: imageBox.height,
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        className="absolute z-30 cursor-grab overflow-visible touch-none select-none active:cursor-grabbing"
      >
        <defs>
          <clipPath id="cell-zoom-edit-clip">
            <path d={geom.pixelPathD} />
          </clipPath>
        </defs>

        {/* Full photo visible dimly outside cell shape so user sees exact crop bounds */}
        <image
          ref={ghostImgRef}
          href={draft.src}
          x={attrs.x}
          y={attrs.y}
          width={attrs.width}
          height={attrs.height}
          preserveAspectRatio="none"
          transform={attrs.transform}
          opacity={0.35}
        />

        {/* Crisp bright photo clipped inside the exact cell shape */}
        <g clipPath="url(#cell-zoom-edit-clip)">
          <rect
            x={0}
            y={0}
            width={collage.width}
            height={collage.height}
            fill={collage.borderColor || '#f8fafc'}
          />
          <image
            ref={mainImgRef}
            href={draft.src}
            x={attrs.x}
            y={attrs.y}
            width={attrs.width}
            height={attrs.height}
            preserveAspectRatio="none"
            transform={attrs.transform}
          />
        </g>

        {/* Crisp teal cell outline */}
        <path
          d={geom.pixelPathD}
          fill="none"
          stroke="#0d9488"
          strokeWidth={2.5}
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {/* Floating Fotor-style Zoom pill right above the cell */}
      <div
        style={{
          left: Math.max(150, cellCenterXPx),
          top: Math.max(10, cellTopPx - 52),
        }}
        onClick={(e) => e.stopPropagation()}
        className="absolute z-40 flex -translate-x-1/2 items-center gap-2 rounded-full border border-slate-200 bg-white/95 px-3 py-1.5 shadow-xl backdrop-blur-md dark:border-slate-700 dark:bg-[#1a1d28]/95"
      >
        <span className="whitespace-nowrap text-[11px] font-semibold text-slate-600 dark:text-slate-300">
          {zoomPct}%
        </span>
        <input
          type="range"
          min={minPct}
          max={maxPct}
          value={zoomPct}
          aria-label="Zoom cell photo"
          onChange={(e) => {
            const nextScale = Number(e.target.value) / 100
            const nextPhoto: CollageCellPhoto = { ...draft, scale: nextScale }
            draftRef.current = nextPhoto
            applyDirectAttrs(nextPhoto)
            setDraft(nextPhoto)
          }}
          className="h-1.5 w-28 cursor-pointer appearance-none rounded-full bg-slate-200 accent-teal-600 dark:bg-slate-700 sm:w-36"
        />
        <button
          type="button"
          title="Rotate 90°"
          aria-label="Rotate 90 degrees"
          onClick={() => {
            const nextPhoto: CollageCellPhoto = { ...draft, rotation: (draft.rotation + 90) % 360 }
            draftRef.current = nextPhoto
            applyDirectAttrs(nextPhoto)
            setDraft(nextPhoto)
          }}
          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          <RotateCw className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Flip horizontal"
          aria-label="Flip horizontal"
          onClick={() => {
            const nextPhoto: CollageCellPhoto = { ...draft, flipX: !draft.flipX }
            draftRef.current = nextPhoto
            applyDirectAttrs(nextPhoto)
            setDraft(nextPhoto)
          }}
          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          <FlipHorizontal2 className="h-3.5 w-3.5" />
        </button>
        <span className="h-4 w-px bg-slate-200 dark:bg-slate-700" />
        <button
          type="button"
          title="Cancel (Esc)"
          aria-label="Cancel zoom"
          onClick={handleCancel}
          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          <X className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          disabled={saving}
          title="Apply (Enter)"
          aria-label="Apply zoom"
          onClick={handleDone}
          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60"
        >
          <Check className="h-3.5 w-3.5" />
        </button>
      </div>
    </>
  )
}
