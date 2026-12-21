'use client'

import {
  ArrowLeftRight,
  FlipHorizontal2,
  Maximize,
  Minimize,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  Trash2,
  Upload,
} from 'lucide-react'
import { useMemo, useRef, useState, type ChangeEvent, type DragEvent, type WheelEvent } from 'react'
import { IMAGE_FILE_ACCEPT, isSupportedImageFile, readFileAsDataUrl } from '@/lib/imageFiles'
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
  isTemplatePhotoEdit?: boolean
  onDoneTemplatePhotoEdit?: () => void
}

export function CollageCanvasOverlay({
  imageBox,
  scale,
  isTemplatePhotoEdit = false,
  onDoneTemplatePhotoEdit,
}: CollageCanvasOverlayProps) {
  const image = useEditorStore((s) => s.image)
  const collage = useEditorStore((s) => s.collage)
  const selectedCollageCell = useEditorStore((s) => s.selectedCollageCell)
  const texts = useEditorStore((s) => s.texts)
  const textGraphics = useEditorStore((s) => s.textGraphics)
  const shapes = useEditorStore((s) => s.shapes)
  const overlayImages = useEditorStore((s) => s.overlayImages) ?? []
  const ungroupedGroupIds = useEditorStore((s) => s.ungroupedGroupIds)
  const adjustments = useEditorStore((s) => s.adjustments)
  const filter = useEditorStore((s) => s.filter)
  const frame = useEditorStore((s) => s.frame)

  const setCollage = useEditorStore((s) => s.setCollage)
  const setSelectedCollageCell = useEditorStore((s) => s.setSelectedCollageCell)
  const pushHistorySnapshot = useEditorStore((s) => s.pushHistorySnapshot)

  const [hoveredCell, setHoveredCell] = useState<number | null>(null)
  const [dragTargetCell, setDragTargetCell] = useState<number | null>(null)
  const [swapSourceCell, setSwapSourceCell] = useState<number | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const uploadCellRef = useRef<number>(0)
  const panSeqRef = useRef(0)
  const rafRef = useRef<number | null>(null)
  const pendingCollageRef = useRef<typeof collage>(null)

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

  if (
    !collage ||
    !resolved ||
    resolved.cells.length === 0 ||
    imageBox.width <= 0 ||
    imageBox.height <= 0
  ) {
    return null
  }

  const makeSnapshot = (): EditorSnapshot => ({
    image,
    collage,
    texts,
    textGraphics,
    shapes,
    overlayImages,
    ungroupedGroupIds,
    adjustments: { ...adjustments },
    filter: { ...filter },
    frame: { ...frame },
  })

  const scheduleCollageRender = (nextCollage: NonNullable<typeof collage>, recordHistory = false) => {
    pendingCollageRef.current = nextCollage
    if (recordHistory) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
      const seq = ++panSeqRef.current
      void renderCollageImage(nextCollage).then((rendered) => {
        if (seq !== panSeqRef.current) return
        setCollage(nextCollage, rendered, true)
      })
      return
    }
    if (rafRef.current !== null) return
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null
      const latest = pendingCollageRef.current
      if (!latest) return
      const seq = ++panSeqRef.current
      void renderCollageImage(latest).then((rendered) => {
        if (seq !== panSeqRef.current) return
        setCollage(latest, rendered, false)
      })
    })
  }

  const applyCellFiles = async (files: FileList | File[], startCellIndex: number) => {
    const imageFiles = Array.from(files).filter(isSupportedImageFile)
    if (imageFiles.length === 0) return

    const loaded = await Promise.all(
      imageFiles.map(async (file): Promise<CollageCellPhoto | null> => {
        try {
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
            fitMode: 'cover',
            flipX: false,
            flipY: false,
          } satisfies CollageCellPhoto
        } catch {
          return null
        }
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

  const updateCellPhoto = (
    cellIndex: number,
    updater: (prev: CollageCellPhoto) => CollageCellPhoto,
    recordHistory = true,
  ) => {
    const current = collage.photos[cellIndex]
    if (!current) return
    const nextCollage = {
      ...collage,
      photos: {
        ...collage.photos,
        [cellIndex]: updater(current),
      },
    }
    scheduleCollageRender(nextCollage, recordHistory)
  }

  const handleRemoveCellPhoto = (cellIndex: number) => {
    if (!collage.photos[cellIndex]) return
    const nextPhotos = { ...collage.photos }
    delete nextPhotos[cellIndex]
    scheduleCollageRender({ ...collage, photos: nextPhotos }, true)
  }

  const handlePointerDown = (
    e: React.PointerEvent<SVGPathElement>,
    index: number,
    pixelBBox: { x: number; y: number; width: number; height: number },
  ) => {
    e.stopPropagation()

    if (swapSourceCell !== null) {
      if (swapSourceCell !== index) {
        const nextPhotos = { ...collage.photos }
        const a = nextPhotos[swapSourceCell]
        const b = nextPhotos[index]
        if (b) nextPhotos[swapSourceCell] = b
        else delete nextPhotos[swapSourceCell]
        if (a) nextPhotos[index] = a
        else delete nextPhotos[index]
        setSelectedCollageCell(index)
        scheduleCollageRender({ ...collage, photos: nextPhotos }, true)
      }
      setSwapSourceCell(null)
      return
    }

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
        snapshot: makeSnapshot(),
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
      snapshot: makeSnapshot(),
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
    scheduleCollageRender(nextCollage, false)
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

  const handleWheel = (e: WheelEvent<SVGPathElement>, index: number) => {
    const photo = collage.photos[index]
    if (!photo) return
    e.preventDefault()
    e.stopPropagation()
    const delta = e.deltaY < 0 ? 0.08 : -0.08
    const minScale = photo.fitMode === 'contain' ? 0.5 : 1
    const nextScale = Math.max(minScale, Math.min(3, Number((photo.scale + delta).toFixed(2))))
    if (nextScale === photo.scale) return
    setSelectedCollageCell(index)
    updateCellPhoto(index, (p) => ({ ...p, scale: nextScale }), false)
  }

  const handleCellDrop = (e: DragEvent<SVGPathElement>, index: number) => {
    e.preventDefault()
    e.stopPropagation()
    setDragTargetCell(null)
    if (e.dataTransfer.files?.length) {
      void applyCellFiles(e.dataTransfer.files, index)
    }
  }

  const activeIndex = selectedCollageCell !== null && selectedCollageCell < resolved.cells.length
    ? selectedCollageCell
    : null
  const activePhoto = activeIndex !== null ? (collage.photos[activeIndex] ?? null) : null
  const totalCells = resolved.cells.length

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        multiple
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Interactive SVG hit zones & clean crisp borders */}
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
          const isSelected = activeIndex === index
          const isHovered = hoveredCell === index
          const isDropTarget = dragTargetCell === index
          const isSwapOrigin = swapSourceCell === index

          return (
            <path
              key={index}
              d={geom.overlayPathD}
              fill={
                isDropTarget
                  ? 'rgba(13, 148, 136, 0.24)'
                  : isSwapOrigin
                    ? 'rgba(245, 158, 11, 0.16)'
                    : !hasPhoto && isHovered
                      ? 'rgba(13, 148, 136, 0.08)'
                      : 'rgba(0, 0, 0, 0.001)'
              }
              stroke={
                isSwapOrigin
                  ? '#f59e0b'
                  : isDropTarget || isSelected
                    ? '#0d9488'
                    : isHovered
                      ? 'rgba(13, 148, 136, 0.72)'
                      : !hasPhoto
                        ? '#cbd5e1'
                        : 'transparent'
              }
              strokeDasharray={
                !hasPhoto && !isDropTarget && !isSelected && !isHovered && !isSwapOrigin
                  ? '5 4'
                  : undefined
              }
              strokeWidth={isDropTarget || isSelected || isSwapOrigin ? 2 : 1.5}
              vectorEffect="non-scaling-stroke"
              className={
                swapSourceCell !== null
                  ? 'cursor-pointer'
                  : hasPhoto
                    ? 'cursor-grab active:cursor-grabbing'
                    : 'cursor-pointer'
              }
              onPointerEnter={() => setHoveredCell(index)}
              onPointerLeave={() => setHoveredCell((prev) => (prev === index ? null : prev))}
              onPointerDown={(e) => handlePointerDown(e, index, geom.pixelBBox)}
              onPointerMove={handlePointerMove}
              onPointerUp={(e) => handlePointerUp(e, index)}
              onPointerCancel={(e) => handlePointerUp(e, index)}
              onWheel={(e) => handleWheel(e, index)}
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
          )
        })}
      </svg>

      {/* Crisp perfectly-round HTML '+' buttons for empty slots (never distorted on 16:9 / 4:3 / 3:4 / 9:16) */}
      <div
        style={{
          left: imageBox.left,
          top: imageBox.top,
          width: imageBox.width,
          height: imageBox.height,
        }}
        className="pointer-events-none absolute z-20"
      >
        {orderedCells.map(({ index, geom }) => {
          if (collage.photos[index]) return null
          const isActive = hoveredCell === index || activeIndex === index
          const cx = geom.overlayBBox.x + geom.overlayBBox.width / 2
          const cy = geom.overlayBBox.y + geom.overlayBBox.height / 2
          const cellMinPx = Math.min(
            (geom.overlayBBox.width / 100) * imageBox.width,
            (geom.overlayBBox.height / 100) * imageBox.height,
          )
          const sizePx = Math.min(36, Math.max(22, Math.round(cellMinPx * 0.28)))

          return (
            <button
              key={`plus-${index}`}
              type="button"
              tabIndex={-1}
              aria-label={`Add photo to slot ${index + 1}`}
              onClick={() => {
                uploadCellRef.current = index
                fileInputRef.current?.click()
              }}
              style={{
                left: `${cx}%`,
                top: `${cy}%`,
                width: sizePx,
                height: sizePx,
              }}
              className={`pointer-events-auto absolute flex -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full shadow-sm transition-transform hover:scale-110 ${
                isActive
                  ? 'bg-teal-600 text-white'
                  : 'bg-slate-300/95 text-white hover:bg-teal-600 dark:bg-slate-500/90'
              }`}
            >
              <Plus style={{ width: Math.round(sizePx * 0.52), height: Math.round(sizePx * 0.52) }} strokeWidth={2.5} />
            </button>
          )
        })}
      </div>

      {/* Floating Selected Cell Quick Toolbar */}
      {(activeIndex !== null || isTemplatePhotoEdit) && (
        <div
          style={{
            left: Math.max(12, imageBox.left + imageBox.width / 2),
            top: Math.max(8, imageBox.top - 44),
          }}
          className="absolute z-30 flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-0.5 overflow-x-auto rounded-full border border-slate-200/90 bg-white/95 px-2 py-1 shadow-md backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95"
        >
          {swapSourceCell !== null ? (
            <>
              <span className="whitespace-nowrap px-2 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                Click another cell to swap with #{swapSourceCell + 1}
              </span>
              <button
                type="button"
                onClick={() => setSwapSourceCell(null)}
                className="cursor-pointer rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700 hover:bg-amber-200 dark:bg-amber-900/50 dark:text-amber-300"
              >
                Cancel
              </button>
            </>
          ) : (
            <>
              {activeIndex !== null && (
                <>
                  <span className="whitespace-nowrap px-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    #{activeIndex + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      uploadCellRef.current = activeIndex
                      fileInputRef.current?.click()
                    }}
                    title={activePhoto ? 'Replace photo' : 'Upload photo'}
                    className="flex h-7 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-2 text-[11px] font-semibold text-teal-700 transition hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-500/15"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{activePhoto ? 'Replace' : 'Add'}</span>
                  </button>
                </>
              )}

              {activeIndex !== null && activePhoto && (
                <>
                  <span className="mx-0.5 h-4 w-px bg-slate-200 dark:bg-slate-700" />
                  <button
                    type="button"
                    onClick={() =>
                      updateCellPhoto(
                        activeIndex,
                        (p) => ({
                          ...p,
                          fitMode: p.fitMode === 'contain' ? 'cover' : 'contain',
                          scale: 1,
                          offsetX: 0,
                          offsetY: 0,
                        }),
                        true,
                      )
                    }
                    title={activePhoto.fitMode === 'contain' ? 'Fill frame (cover)' : 'Fit full photo (contain)'}
                    className="flex h-7 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-2 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {activePhoto.fitMode === 'contain' ? (
                      <>
                        <Maximize className="h-3.5 w-3.5" />
                        <span>Fill</span>
                      </>
                    ) : (
                      <>
                        <Minimize className="h-3.5 w-3.5" />
                        <span>Fit</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      updateCellPhoto(
                        activeIndex,
                        (p) => ({
                          ...p,
                          scale: Math.max(p.fitMode === 'contain' ? 0.5 : 1, Number((p.scale - 0.15).toFixed(2))),
                        }),
                        true,
                      )
                    }
                    title="Zoom out cell photo"
                    aria-label="Zoom out cell photo"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-[34px] text-center text-[10px] font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                    {Math.round(activePhoto.scale * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateCellPhoto(
                        activeIndex,
                        (p) => ({ ...p, scale: Math.min(3, Number((p.scale + 0.15).toFixed(2))) }),
                        true,
                      )
                    }
                    title="Zoom in cell photo"
                    aria-label="Zoom in cell photo"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      updateCellPhoto(
                        activeIndex,
                        (p) => ({ ...p, rotation: (p.rotation + 90) % 360 }),
                        true,
                      )
                    }
                    title="Rotate 90°"
                    aria-label="Rotate cell photo 90 degrees"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateCellPhoto(activeIndex, (p) => ({ ...p, flipX: !p.flipX }), true)
                    }
                    title="Flip horizontal"
                    aria-label="Flip cell photo horizontal"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <FlipHorizontal2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateCellPhoto(
                        activeIndex,
                        (p) => ({ ...p, scale: 1, offsetX: 0, offsetY: 0, rotation: 0, flipX: false, flipY: false }),
                        true,
                      )
                    }
                    title="Reset cell photo"
                    aria-label="Reset cell photo"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>

                  {totalCells > 1 && (
                    <button
                      type="button"
                      onClick={() => setSwapSourceCell(activeIndex)}
                      title="Swap with another cell"
                      aria-label="Swap cell photo"
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleRemoveCellPhoto(activeIndex)}
                    title="Remove photo"
                    aria-label="Remove cell photo"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </>
              )}

              {isTemplatePhotoEdit && onDoneTemplatePhotoEdit && (
                <>
                  <span className="mx-0.5 h-4 w-px bg-slate-200 dark:bg-slate-700" />
                  <button
                    type="button"
                    onClick={onDoneTemplatePhotoEdit}
                    className="h-7 cursor-pointer whitespace-nowrap rounded-full bg-teal-600 px-3 text-[11px] font-semibold text-white transition hover:bg-teal-700"
                  >
                    Done
                  </button>
                </>
              )}
            </>
          )}
        </div>
      )}
    </>
  )
}
