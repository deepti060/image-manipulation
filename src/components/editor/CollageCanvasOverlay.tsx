'use client'

import { Plus, Upload } from 'lucide-react'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react'
import { IMAGE_FILE_ACCEPT, isSupportedImageFile, readFileAsDataUrl } from '@/lib/imageFiles'
import {
  COLLAGE_CELL_DRAG_MIME,
  computeCellCoverDrawMetrics,
  createCollageCellPhoto,
  renderCollageImage,
  resolveCollageCellGeometry,
  resolveTemplateDefinition,
  swapCollagePhotos,
} from '@/lib/imageProcessing/collage'
import { loadHtmlImage } from '@/lib/imageProcessing/transforms'
import { useEditorStore } from '@/store/editorStore'
import type { CollageCellPhoto, CollageState } from '@/types/editor'

export function buildSvgImageAttrs(
  pixelBBox: { x: number; y: number; width: number; height: number },
  photo: CollageCellPhoto,
) {
  const { cx, cy, drawW, drawH } = computeCellCoverDrawMetrics(pixelBBox, photo)
  const fx = photo.flipX ? -1 : 1
  const fy = photo.flipY ? -1 : 1
  const rot = photo.rotation || 0
  return {
    x: -drawW / 2,
    y: -drawH / 2,
    width: drawW,
    height: drawH,
    transform: `translate(${cx.toFixed(2)} ${cy.toFixed(2)}) rotate(${rot}) scale(${fx} ${fy})`,
  }
}

export function CollageLiveCellPreview({
  collage,
  imageBox,
  preview,
  liveImageRef,
}: {
  collage: CollageState
  imageBox: { left: number; top: number; width: number; height: number }
  preview: { cellIndex: number; photo: CollageCellPhoto }
  liveImageRef?: React.RefObject<SVGImageElement | null>
}) {
  const resolved = useMemo(() => resolveTemplateDefinition(collage), [collage])
  const geom = useMemo(() => {
    const cell = resolved.cells[preview.cellIndex]
    if (!cell) return null
    return resolveCollageCellGeometry(
      collage,
      cell,
      resolved.cells,
      resolved.strokeMode,
      resolved.isStaticTemplate,
    )
  }, [collage, preview.cellIndex, resolved])

  if (!geom || imageBox.width <= 0 || imageBox.height <= 0) return null
  const attrs = buildSvgImageAttrs(geom.pixelBBox, preview.photo)
  const clipId = `collage-store-live-clip-${preview.cellIndex}`

  return (
    <svg
      viewBox={`0 0 ${collage.width} ${collage.height}`}
      preserveAspectRatio="none"
      style={{
        left: imageBox.left,
        top: imageBox.top,
        width: imageBox.width,
        height: imageBox.height,
      }}
      className="pointer-events-none absolute z-15 will-change-transform"
    >
      <defs>
        <clipPath id={clipId}>
          <path d={geom.pixelPathD} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect
          x={0}
          y={0}
          width={collage.width}
          height={collage.height}
          fill={collage.borderColor || '#f8fafc'}
        />
        <image
          ref={liveImageRef}
          href={preview.photo.src}
          x={attrs.x}
          y={attrs.y}
          width={attrs.width}
          height={attrs.height}
          preserveAspectRatio="none"
          transform={attrs.transform}
        />
      </g>
    </svg>
  )
}

type CollageCanvasOverlayProps = {
  imageBox: { left: number; top: number; width: number; height: number }
  scale: number
  isTemplatePhotoEdit?: boolean
  onDoneTemplatePhotoEdit?: () => void
}

type OrderedCollageCell = {
  cell: NonNullable<ReturnType<typeof resolveTemplateDefinition>['cells'][number]>
  index: number
  geom: ReturnType<typeof resolveCollageCellGeometry>
}

function bboxesOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
}

function computeVisibleCellAnchor(
  orderedCells: OrderedCollageCell[],
  ordIdx: number,
  collageWidth: number,
  collageHeight: number,
): { x: number; y: number } {
  const target = orderedCells[ordIdx]
  const ob = target.geom.overlayBBox
  const fallback = { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 }

  if (typeof document === 'undefined') return fallback

  const occluders = orderedCells
    .slice(ordIdx + 1)
    .filter((other) => bboxesOverlap(ob, other.geom.overlayBBox))
  if (occluders.length === 0) return fallback

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return fallback

  const pb = target.geom.pixelBBox
  if (pb.width <= 0 || pb.height <= 0) return fallback

  const isVisiblePt = (px: number, py: number): boolean => {
    if (!ctx.isPointInPath(target.geom.pixelPath2D, px, py)) return false
    for (let k = 0; k < occluders.length; k++) {
      if (ctx.isPointInPath(occluders[k].geom.pixelPath2D, px, py)) return false
    }
    return true
  }

  // First try the exact centerlines so symmetric frame cutouts (e.g. Frame & Arch, Frame & Pill)
  // keep their '+' button strictly aligned with the center of the layout.
  const midPxX = pb.x + pb.width / 2
  const midPxY = pb.y + pb.height / 2
  const LINE_STEPS = 80

  const findLongestVisibleMid = (horizontal: boolean): { px: number; py: number; span: number } | null => {
    let bestStart = -1
    let bestLen = 0
    let curStart = -1
    let curLen = 0
    for (let s = 0; s <= LINE_STEPS; s++) {
      const t = s / LINE_STEPS
      const px = horizontal ? pb.x + t * pb.width : midPxX
      const py = horizontal ? midPxY : pb.y + t * pb.height
      if (isVisiblePt(px, py)) {
        if (curStart === -1) curStart = s
        curLen++
        if (curLen > bestLen) {
          bestLen = curLen
          bestStart = curStart
        }
      } else {
        curStart = -1
        curLen = 0
      }
    }
    if (bestStart === -1 || bestLen === 0) return null
    const midIdx = bestStart + (bestLen - 1) / 2
    const tMid = midIdx / LINE_STEPS
    const totalSpan = horizontal ? pb.width : pb.height
    return {
      px: horizontal ? pb.x + tMid * pb.width : midPxX,
      py: horizontal ? midPxY : pb.y + tMid * pb.height,
      span: (bestLen / (LINE_STEPS + 1)) * totalSpan,
    }
  }

  const bestVert = findLongestVisibleMid(false)
  const bestHoriz = findLongestVisibleMid(true)
  const minClearance = Math.min(pb.width, pb.height) * 0.14

  if (bestVert && bestVert.span >= minClearance && (!bestHoriz || bestVert.span >= bestHoriz.span)) {
    return {
      x: (bestVert.px / Math.max(1, collageWidth)) * 100,
      y: (bestVert.py / Math.max(1, collageHeight)) * 100,
    }
  }
  if (bestHoriz && bestHoriz.span >= minClearance) {
    return {
      x: (bestHoriz.px / Math.max(1, collageWidth)) * 100,
      y: (bestHoriz.py / Math.max(1, collageHeight)) * 100,
    }
  }

  // Fallback for diagonal/asymmetric overlaps (e.g. tilted cards, quads + circle, petals)
  const N = 29
  const stepX = pb.width / (N - 1)
  const stepY = pb.height / (N - 1)
  const visible = new Uint8Array(N * N)

  for (let gy = 0; gy < N; gy++) {
    const py = pb.y + gy * stepY
    for (let gx = 0; gx < N; gx++) {
      if (isVisiblePt(pb.x + gx * stepX, py)) visible[gy * N + gx] = 1
    }
  }

  // Approximate Euclidean distance (in collage pixels) from each visible sample to nearest edge/occluder
  const dist = new Float32Array(N * N)
  const INF = 1e9
  const diag = Math.hypot(stepX, stepY)
  for (let gy = 0; gy < N; gy++) {
    for (let gx = 0; gx < N; gx++) {
      const i = gy * N + gx
      if (!visible[i] || gx === 0 || gy === 0 || gx === N - 1 || gy === N - 1) {
        dist[i] = 0
      } else {
        dist[i] = INF
      }
    }
  }

  for (let gy = 1; gy < N; gy++) {
    for (let gx = 1; gx < N - 1; gx++) {
      const i = gy * N + gx
      if (dist[i] === 0) continue
      dist[i] = Math.min(
        dist[i],
        dist[i - 1] + stepX,
        dist[i - N] + stepY,
        dist[i - N - 1] + diag,
        dist[i - N + 1] + diag,
      )
    }
  }
  for (let gy = N - 2; gy >= 0; gy--) {
    for (let gx = N - 2; gx >= 1; gx--) {
      const i = gy * N + gx
      if (dist[i] === 0) continue
      dist[i] = Math.min(
        dist[i],
        dist[i + 1] + stepX,
        dist[i + N] + stepY,
        dist[i + N + 1] + diag,
        dist[i + N - 1] + diag,
      )
    }
  }

  let bestScore = -1
  let bestX = fallback.x
  let bestY = fallback.y
  const mid = (N - 1) / 2

  for (let gy = 0; gy < N; gy++) {
    for (let gx = 0; gx < N; gx++) {
      const i = gy * N + gx
      if (!visible[i]) continue
      const clearance = dist[i]
      // Tiny horizontal/center tie-breaker keeps symmetric layouts perfectly centered
      const centerDistX = Math.abs(gx - mid) * stepX
      const centerDistY = Math.abs(gy - mid) * stepY
      const score = clearance - centerDistX * 0.015 - centerDistY * 0.003
      if (score > bestScore) {
        bestScore = score
        bestX = ((pb.x + gx * stepX) / Math.max(1, collageWidth)) * 100
        bestY = ((pb.y + gy * stepY) / Math.max(1, collageHeight)) * 100
      }
    }
  }

  return bestScore >= 0 ? { x: bestX, y: bestY } : fallback
}

export function CollageEmptySlotsOverlay({
  imageBox,
}: {
  imageBox: { left: number; top: number; width: number; height: number }
}) {
  const collage = useEditorStore((s) => s.collage)
  const selectedCollageCell = useEditorStore((s) => s.selectedCollageCell)
  const setCollage = useEditorStore((s) => s.setCollage)
  const setSelectedCollageCell = useEditorStore((s) => s.setSelectedCollageCell)
  const setSelectedBackground = useEditorStore((s) => s.setSelectedBackground)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const uploadCellRef = useRef<number>(0)
  const commitSeqRef = useRef(0)

  const resolved = useMemo(
    () => (collage ? resolveTemplateDefinition(collage) : null),
    [collage],
  )

  const orderedCells = useMemo(() => {
    if (!collage || !resolved || resolved.cells.length === 0) return []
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
          resolved.isStaticTemplate,
        ),
      }))
      .filter(({ index }) => !deletedSet.has(index))
      .sort((a, b) => (a.cell.zIndex ?? 0) - (b.cell.zIndex ?? 0) || a.index - b.index)
  }, [collage, resolved])

  const cellAnchors = useMemo(() => {
    const map = new Map<number, { x: number; y: number }>()
    if (!collage || orderedCells.length === 0) return map
    orderedCells.forEach((item, ordIdx) => {
      map.set(
        item.index,
        computeVisibleCellAnchor(orderedCells, ordIdx, collage.width, collage.height),
      )
    })
    return map
  }, [collage, orderedCells])

  const emptyCells = useMemo(
    () => (collage ? orderedCells.filter(({ index }) => !collage.photos[index]) : []),
    [collage, orderedCells],
  )

  const selectedFilledCell = useMemo(() => {
    if (!collage || selectedCollageCell === null || !collage.photos[selectedCollageCell]) return null
    return orderedCells.find(({ index }) => index === selectedCollageCell) ?? null
  }, [collage, orderedCells, selectedCollageCell])

  if (
    !collage ||
    !resolved ||
    (emptyCells.length === 0 && !selectedFilledCell) ||
    imageBox.width <= 0 ||
    imageBox.height <= 0
  ) {
    return null
  }

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const rawFiles = e.target.files ? Array.from(e.target.files) : []
    e.target.value = ''
    if (rawFiles.length === 0) return

    const imageFiles = rawFiles.filter(isSupportedImageFile)
    if (imageFiles.length === 0) return

    const loaded = await Promise.all(
      imageFiles.map(async (file): Promise<CollageCellPhoto | null> => {
        try {
          const src = await readFileAsDataUrl(file)
          if (!src) return null
          const img = await loadHtmlImage(src)
          return createCollageCellPhoto(src, img.naturalWidth, img.naturalHeight, 'cover')
        } catch {
          return null
        }
      }),
    )
    const valid = loaded.filter((p): p is CollageCellPhoto => p !== null)
    if (valid.length === 0) return

    const latestCollage = useEditorStore.getState().collage
    if (!latestCollage) return
    const latestResolved = resolveTemplateDefinition(latestCollage)
    const total = latestResolved.cells.length
    if (total === 0) return

    const startCellIndex = Math.min(total - 1, Math.max(0, uploadCellRef.current))
    const nextPhotos = { ...latestCollage.photos }
    nextPhotos[startCellIndex] = valid[0]

    if (valid.length > 1) {
      const deletedSet = new Set(latestCollage.deletedCells ?? [])
      const remainingIndices: number[] = []
      for (let i = 0; i < total; i++) {
        if (i !== startCellIndex && !deletedSet.has(i) && !nextPhotos[i]) {
          remainingIndices.push(i)
        }
      }
      const visibleFallback: number[] = []
      for (let i = 1; i <= total; i++) {
        const idx = (startCellIndex + i) % total
        if (!deletedSet.has(idx)) visibleFallback.push(idx)
      }
      let cursor = 0
      let fallback = 0
      for (let i = 1; i < valid.length; i++) {
        if (cursor < remainingIndices.length) {
          nextPhotos[remainingIndices[cursor++]] = valid[i]
        } else if (visibleFallback.length > 0) {
          nextPhotos[visibleFallback[fallback % visibleFallback.length]] = valid[i]
          fallback++
        }
      }
    }

    setSelectedBackground(false)
    setSelectedCollageCell(startCellIndex)
    const nextCollage = { ...latestCollage, photos: nextPhotos }
    const seq = ++commitSeqRef.current
    void renderCollageImage(nextCollage).then((rendered) => {
      if (seq !== commitSeqRef.current) return
      setCollage(nextCollage, rendered, true)
    })
  }

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        multiple
        onChange={(e) => {
          void handleFileChange(e)
        }}
        className="hidden"
      />
      {selectedFilledCell && (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          style={{
            left: imageBox.left,
            top: imageBox.top,
            width: imageBox.width,
            height: imageBox.height,
          }}
          className="pointer-events-none absolute z-15"
        >
          <path
            d={selectedFilledCell.geom.overlayPathD}
            fill="none"
            stroke="#0d9488"
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      )}
      <div
        style={{
          left: imageBox.left,
          top: imageBox.top,
          width: imageBox.width,
          height: imageBox.height,
        }}
        className="pointer-events-none absolute z-15"
      >
        {emptyCells.map(({ index, geom }) => {
          const anchor = cellAnchors.get(index)
          const cx = anchor?.x ?? geom.overlayBBox.x + geom.overlayBBox.width / 2
          const cy = anchor?.y ?? geom.overlayBBox.y + geom.overlayBBox.height / 2
          const cellMinPx = Math.min(
            (geom.overlayBBox.width / 100) * imageBox.width,
            (geom.overlayBBox.height / 100) * imageBox.height,
          )
          const sizePx = Math.min(36, Math.max(22, Math.round(cellMinPx * 0.28)))

          return (
            <button
              key={`empty-plus-${index}`}
              type="button"
              tabIndex={-1}
              aria-label={`Add photo to slot ${index + 1}`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation()
                uploadCellRef.current = index
                fileInputRef.current?.click()
              }}
              style={{
                left: `${cx}%`,
                top: `${cy}%`,
                width: sizePx,
                height: sizePx,
              }}
              className="pointer-events-auto absolute flex -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-slate-300/95 text-white shadow-sm transition-transform before:absolute before:-inset-2 before:content-[''] hover:scale-110 hover:bg-teal-600 dark:bg-slate-500/90"
            >
              <Plus
                style={{
                  width: Math.round(sizePx * 0.52),
                  height: Math.round(sizePx * 0.52),
                }}
                strokeWidth={2.5}
              />
            </button>
          )
        })}
      </div>
    </>
  )
}

export function CollageCanvasOverlay({
  imageBox,
  scale,
  isTemplatePhotoEdit = false,
  onDoneTemplatePhotoEdit,
}: CollageCanvasOverlayProps) {
  const collage = useEditorStore((s) => s.collage)
  const selectedCollageCell = useEditorStore((s) => s.selectedCollageCell)
  const collageLivePreview = useEditorStore((s) => s.collageLivePreview)

  const setCollage = useEditorStore((s) => s.setCollage)
  const setSelectedCollageCell = useEditorStore((s) => s.setSelectedCollageCell)
  const setSelectedBackground = useEditorStore((s) => s.setSelectedBackground)
  const setCollageZoomEditCell = useEditorStore((s) => s.setCollageZoomEditCell)
  const setCollageLivePreview = useEditorStore((s) => s.setCollageLivePreview)

  const [hoveredCell, setHoveredCell] = useState<number | null>(null)
  const [dragTargetCell, setDragTargetCell] = useState<number | null>(null)
  const [dragTargetLabel, setDragTargetLabel] = useState<string>('Drop photo to fit')
  const [swapSourceCell, setSwapSourceCell] = useState<number | null>(null)
  const [pointerSwapTarget, setPointerSwapTarget] = useState<number | null>(null)
  const [swapGhostSrc, setSwapGhostSrc] = useState<string | null>(null)
  const [localLiveCell, setLocalLiveCell] = useState<{
    cellIndex: number
    photo: CollageCellPhoto
  } | null>(null)

  const svgRef = useRef<SVGSVGElement | null>(null)
  const liveImageElRef = useRef<SVGImageElement | null>(null)
  const ghostRef = useRef<HTMLDivElement | null>(null)
  const hitCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const uploadCellRef = useRef<number>(0)
  const commitSeqRef = useRef(0)
  const wheelCommitTimerRef = useRef<number | null>(null)
  const wheelDraftRef = useRef<{ cellIndex: number; photo: CollageCellPhoto } | null>(null)
  const collageRef = useRef(collage)
  const imageBoxRef = useRef(imageBox)
  const scaleRef = useRef(scale)
  const dragTargetRef = useRef<{ cell: number | null; label: string }>({
    cell: null,
    label: 'Drop photo to fit',
  })
  const lastTapRef = useRef<{ index: number; time: number } | null>(null)

  const panStateRef = useRef<{
    cellIndex: number
    startClientX: number
    startClientY: number
    startOffsetX: number
    startOffsetY: number
    maxPanX: number
    maxPanY: number
    pixelBBox: { x: number; y: number; width: number; height: number }
    moved: boolean
    isSwapping: boolean
    swapTarget: number | null
    latestPhoto: CollageCellPhoto
    originalCollage: NonNullable<typeof collage>
  } | null>(null)

  useEffect(() => {
    collageRef.current = collage
  }, [collage])

  useEffect(() => {
    imageBoxRef.current = imageBox
  }, [imageBox])

  useEffect(() => {
    scaleRef.current = scale
  }, [scale])

  useEffect(() => {
    return () => {
      if (wheelCommitTimerRef.current !== null) {
        window.clearTimeout(wheelCommitTimerRef.current)
      }
    }
  }, [])

  const resolved = useMemo(
    () => (collage ? resolveTemplateDefinition(collage) : null),
    [collage],
  )

  const orderedCells = useMemo(() => {
    if (!collage || !resolved || resolved.cells.length === 0) return []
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
          resolved.isStaticTemplate,
        ),
      }))
      .filter(({ index }) => !deletedSet.has(index))
      .sort((a, b) => (a.cell.zIndex ?? 0) - (b.cell.zIndex ?? 0) || a.index - b.index)
  }, [collage, resolved])

  const cellAnchors = useMemo(() => {
    const map = new Map<number, { x: number; y: number }>()
    if (!collage || orderedCells.length === 0) return map
    orderedCells.forEach((item, ordIdx) => {
      map.set(
        item.index,
        computeVisibleCellAnchor(orderedCells, ordIdx, collage.width, collage.height),
      )
    })
    return map
  }, [collage, orderedCells])

  const orderedCellsRef = useRef(orderedCells)
  useEffect(() => {
    orderedCellsRef.current = orderedCells
  }, [orderedCells])

  const getCellGeomByIndex = useCallback((index: number) => {
    return orderedCellsRef.current.find((item) => item.index === index)?.geom ?? null
  }, [])

  const applyLiveSvgAttrsDirectly = useCallback(
    (pixelBBox: { x: number; y: number; width: number; height: number }, photo: CollageCellPhoto) => {
      const el = liveImageElRef.current
      if (!el) return
      const attrs = buildSvgImageAttrs(pixelBBox, photo)
      el.setAttribute('x', String(attrs.x))
      el.setAttribute('y', String(attrs.y))
      el.setAttribute('width', String(attrs.width))
      el.setAttribute('height', String(attrs.height))
      el.setAttribute('transform', attrs.transform)
    },
    [],
  )

  const hitTestCell = useCallback((clientX: number, clientY: number): number | null => {
    const svg = svgRef.current
    const curCollage = collageRef.current
    if (!svg || !curCollage) return null
    const rect = svg.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    const px = ((clientX - rect.left) / rect.width) * curCollage.width
    const py = ((clientY - rect.top) / rect.height) * curCollage.height
    if (px < 0 || py < 0 || px > curCollage.width || py > curCollage.height) return null

    if (!hitCanvasRef.current) {
      hitCanvasRef.current = document.createElement('canvas')
    }
    const ctx = hitCanvasRef.current.getContext('2d')
    if (!ctx) return null

    const cells = orderedCellsRef.current
    for (let i = cells.length - 1; i >= 0; i--) {
      if (ctx.isPointInPath(cells[i].geom.pixelPath2D, px, py)) {
        return cells[i].index
      }
    }
    return null
  }, [])

  const commitCollageRender = useCallback(
    (nextCollage: NonNullable<typeof collage>, recordHistory = true, clearLive = true) => {
      const seq = ++commitSeqRef.current
      void renderCollageImage(nextCollage).then((rendered) => {
        if (seq !== commitSeqRef.current) return
        setCollage(nextCollage, rendered, recordHistory)
        if (clearLive) {
          requestAnimationFrame(() => {
            if (seq === commitSeqRef.current) {
              setLocalLiveCell(null)
              setCollageLivePreview(null)
            }
          })
        }
      })
    },
    [setCollage, setCollageLivePreview],
  )

  // Non-passive wheel listener: 120 FPS live SVG zoom, debounced lossless PNG commit
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const onWheel = (e: globalThis.WheelEvent) => {
      const curCollage = collageRef.current
      if (!curCollage) return
      const index = hitTestCell(e.clientX, e.clientY)
      if (index === null) return
      const basePhoto =
        wheelDraftRef.current?.cellIndex === index
          ? wheelDraftRef.current.photo
          : curCollage.photos[index]
      if (!basePhoto) return

      e.preventDefault()
      e.stopPropagation()

      const factor = Math.exp(-e.deltaY * 0.0022)
      const minScale = basePhoto.fitMode === 'contain' ? 0.5 : 1
      const nextScale = Math.max(minScale, Math.min(4, Number((basePhoto.scale * factor).toFixed(3))))
      if (nextScale === basePhoto.scale) return

      const nextPhoto: CollageCellPhoto = { ...basePhoto, scale: nextScale }
      const isNewSession = wheelDraftRef.current?.cellIndex !== index
      wheelDraftRef.current = { cellIndex: index, photo: nextPhoto }

      if (isNewSession) {
        setSelectedCollageCell(index)
        setLocalLiveCell({ cellIndex: index, photo: nextPhoto })
      } else {
        const geom = getCellGeomByIndex(index)
        if (geom) {
          applyLiveSvgAttrsDirectly(geom.pixelBBox, nextPhoto)
        }
      }

      if (wheelCommitTimerRef.current !== null) {
        window.clearTimeout(wheelCommitTimerRef.current)
      }
      wheelCommitTimerRef.current = window.setTimeout(() => {
        wheelCommitTimerRef.current = null
        const draft = wheelDraftRef.current
        const latestCollage = collageRef.current
        wheelDraftRef.current = null
        if (!draft || !latestCollage) return
        const nextCollage = {
          ...latestCollage,
          photos: {
            ...latestCollage.photos,
            [draft.cellIndex]: draft.photo,
          },
        }
        commitCollageRender(nextCollage, true, true)
      }, 140)
    }

    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      svg.removeEventListener('wheel', onWheel)
    }
  }, [applyLiveSvgAttrsDirectly, commitCollageRender, getCellGeomByIndex, hitTestCell, setSelectedCollageCell])

  if (
    !collage ||
    !resolved ||
    resolved.cells.length === 0 ||
    imageBox.width <= 0 ||
    imageBox.height <= 0
  ) {
    return null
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
          return createCollageCellPhoto(src, img.naturalWidth, img.naturalHeight, 'cover')
        } catch {
          return null
        }
      }),
    )
    const valid = loaded.filter((p): p is CollageCellPhoto => p !== null)
    if (valid.length === 0) return

    const latestCollage = useEditorStore.getState().collage
    if (!latestCollage) return
    const latestResolved = resolveTemplateDefinition(latestCollage)
    const total = latestResolved.cells.length
    if (total === 0) return

    const safeStart = Math.min(total - 1, Math.max(0, startCellIndex))
    const nextPhotos = { ...latestCollage.photos }
    nextPhotos[safeStart] = valid[0]

    if (valid.length > 1) {
      const deletedSet = new Set(latestCollage.deletedCells ?? [])
      const remainingIndices: number[] = []
      for (let i = 0; i < total; i++) {
        if (i !== safeStart && !deletedSet.has(i) && !nextPhotos[i]) {
          remainingIndices.push(i)
        }
      }
      const visibleFallback = []
      for (let i = 1; i <= total; i++) {
        const idx = (safeStart + i) % total
        if (!deletedSet.has(idx)) visibleFallback.push(idx)
      }
      let cursor = 0
      let fallback = 0
      for (let i = 1; i < valid.length; i++) {
        if (cursor < remainingIndices.length) {
          nextPhotos[remainingIndices[cursor++]] = valid[i]
        } else if (visibleFallback.length > 0) {
          nextPhotos[visibleFallback[fallback % visibleFallback.length]] = valid[i]
          fallback++
        }
      }
    }

    setSelectedCollageCell(safeStart)
    commitCollageRender({ ...latestCollage, photos: nextPhotos }, true, true)
  }

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const rawFiles = e.target.files ? Array.from(e.target.files) : []
    e.target.value = ''
    if (rawFiles.length > 0) {
      void applyCellFiles(rawFiles, uploadCellRef.current)
    }
  }

  const updateGhostPosition = (clientX: number, clientY: number) => {
    const svgRect = svgRef.current?.getBoundingClientRect()
    const el = ghostRef.current
    if (!svgRect || !el) return
    const x = imageBoxRef.current.left + (clientX - svgRect.left)
    const y = imageBoxRef.current.top + (clientY - svgRect.top)
    el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`
  }

  const handlePointerDown = (
    e: React.PointerEvent<SVGPathElement>,
    index: number,
    pixelBBox: { x: number; y: number; width: number; height: number },
  ) => {
    e.stopPropagation()

    let baseCollage = collage
    if (wheelCommitTimerRef.current !== null && wheelDraftRef.current) {
      window.clearTimeout(wheelCommitTimerRef.current)
      wheelCommitTimerRef.current = null
      const draft = wheelDraftRef.current
      wheelDraftRef.current = null
      baseCollage = {
        ...collage,
        photos: {
          ...collage.photos,
          [draft.cellIndex]: draft.photo,
        },
      }
    }

    if (swapSourceCell !== null) {
      if (swapSourceCell !== index) {
        const nextPhotos = swapCollagePhotos(baseCollage.photos, swapSourceCell, index)
        setSelectedCollageCell(index)
        commitCollageRender({ ...baseCollage, photos: nextPhotos }, true, true)
      }
      setSwapSourceCell(null)
      return
    }

    setSelectedCollageCell(index)
    const photo = baseCollage.photos[index]
    if (!photo) {
      panStateRef.current = {
        cellIndex: index,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startOffsetX: 0,
        startOffsetY: 0,
        maxPanX: 0,
        maxPanY: 0,
        pixelBBox,
        moved: false,
        isSwapping: false,
        swapTarget: null,
        latestPhoto: createCollageCellPhoto('', 1, 1),
        originalCollage: baseCollage,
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
      pixelBBox,
      moved: false,
      isSwapping: false,
      swapTarget: null,
      latestPhoto: photo,
      originalCollage: baseCollage,
    }
  }

  const handlePointerMove = (e: React.PointerEvent<SVGPathElement>) => {
    const pan = panStateRef.current
    if (!pan) return
    const originPhoto = pan.originalCollage.photos[pan.cellIndex]
    if (!originPhoto) return

    const dxScreen = e.clientX - pan.startClientX
    const dyScreen = e.clientY - pan.startClientY
    if (!pan.moved && Math.hypot(dxScreen, dyScreen) <= 4) return

    const justStartedMoving = !pan.moved
    pan.moved = true

    const canSwap = orderedCellsRef.current.length > 1
    const hoveredIdx = canSwap ? hitTestCell(e.clientX, e.clientY) : pan.cellIndex

    // Cross-cell drag: smooth GPU ghost + target highlight (0 React re-renders per frame)
    if (canSwap && hoveredIdx !== null && hoveredIdx !== pan.cellIndex) {
      if (!pan.isSwapping) {
        pan.isSwapping = true
        setLocalLiveCell(null)
        setSwapGhostSrc(originPhoto.src)
      }
      if (pan.swapTarget !== hoveredIdx) {
        pan.swapTarget = hoveredIdx
        setPointerSwapTarget(hoveredIdx)
      }
      requestAnimationFrame(() => updateGhostPosition(e.clientX, e.clientY))
      return
    }

    if (pan.isSwapping) {
      if (pan.swapTarget !== null) {
        pan.swapTarget = null
        setPointerSwapTarget(null)
      }
      if (hoveredIdx === pan.cellIndex) {
        pan.isSwapping = false
        setSwapGhostSrc(null)
        setLocalLiveCell({ cellIndex: pan.cellIndex, photo: pan.latestPhoto })
      } else {
        updateGhostPosition(e.clientX, e.clientY)
        return
      }
    }

    // Within origin cell: instant 60/120 FPS SVG pan (0 toDataURL, 0 Fabric rebuild)
    if (pan.maxPanX <= 0 && pan.maxPanY <= 0) return

    const safeScale = scaleRef.current || 1
    const dxCanvas = dxScreen / safeScale
    const dyCanvas = dyScreen / safeScale

    const nextOffsetX =
      pan.maxPanX > 0 ? Math.max(-1, Math.min(1, pan.startOffsetX + dxCanvas / pan.maxPanX)) : 0
    const nextOffsetY =
      pan.maxPanY > 0 ? Math.max(-1, Math.min(1, pan.startOffsetY + dyCanvas / pan.maxPanY)) : 0

    const nextPhoto: CollageCellPhoto = {
      ...originPhoto,
      offsetX: nextOffsetX,
      offsetY: nextOffsetY,
    }
    pan.latestPhoto = nextPhoto

    if (justStartedMoving || !liveImageElRef.current) {
      setLocalLiveCell({ cellIndex: pan.cellIndex, photo: nextPhoto })
    } else {
      applyLiveSvgAttrsDirectly(pan.pixelBBox, nextPhoto)
    }
  }

  const handlePointerUp = (e: React.PointerEvent<SVGPathElement>, index: number) => {
    const pan = panStateRef.current
    panStateRef.current = null
    setPointerSwapTarget(null)
    setSwapGhostSrc(null)

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }

    if (pan?.isSwapping) {
      setLocalLiveCell(null)
      const targetIdx = pan.swapTarget
      if (targetIdx !== null && targetIdx !== pan.cellIndex) {
        const nextPhotos = swapCollagePhotos(pan.originalCollage.photos, pan.cellIndex, targetIdx)
        setSelectedCollageCell(targetIdx)
        commitCollageRender({ ...pan.originalCollage, photos: nextPhotos }, true, true)
      }
      return
    }

    if (pan?.moved) {
      if (pan.maxPanX > 0 || pan.maxPanY > 0) {
        commitCollageRender(
          {
            ...pan.originalCollage,
            photos: {
              ...pan.originalCollage.photos,
              [pan.cellIndex]: pan.latestPhoto,
            },
          },
          true,
          true,
        )
      } else {
        setLocalLiveCell(null)
      }
      return
    }

    if (!collage.photos[index]) {
      uploadCellRef.current = index
      fileInputRef.current?.click()
      return
    }

    // Double-tap (touch & mouse) opens Zoom & Reframe mode
    const now = Date.now()
    const prevTap = lastTapRef.current
    if (prevTap && prevTap.index === index && now - prevTap.time < 320) {
      lastTapRef.current = null
      setCollageZoomEditCell(index)
    } else {
      lastTapRef.current = { index, time: now }
    }
  }

  const handleCellDragOver = (e: DragEvent<SVGPathElement>, index: number) => {
    e.preventDefault()
    e.stopPropagation()
    const hasCellMime = Array.from(e.dataTransfer.types).includes(COLLAGE_CELL_DRAG_MIME)
    const nextLabel = hasCellMime
      ? collage.photos[index]
        ? `Drop to swap #${index + 1}`
        : `Move to #${index + 1}`
      : 'Drop photo to fit'
    if (dragTargetRef.current.cell !== index || dragTargetRef.current.label !== nextLabel) {
      dragTargetRef.current = { cell: index, label: nextLabel }
      setDragTargetCell(index)
      setDragTargetLabel(nextLabel)
    }
  }

  const handleCellDrop = (e: DragEvent<SVGPathElement>, index: number) => {
    e.preventDefault()
    e.stopPropagation()
    dragTargetRef.current = { cell: null, label: 'Drop photo to fit' }
    setDragTargetCell(null)

    const draggedCellRaw = e.dataTransfer.getData(COLLAGE_CELL_DRAG_MIME)
    if (draggedCellRaw !== '') {
      const sourceIndex = Number(draggedCellRaw)
      if (Number.isInteger(sourceIndex) && sourceIndex >= 0 && sourceIndex !== index) {
        const nextPhotos = swapCollagePhotos(collage.photos, sourceIndex, index)
        setSelectedCollageCell(index)
        commitCollageRender({ ...collage, photos: nextPhotos }, true, true)
      }
      return
    }

    if (e.dataTransfer.files?.length) {
      void applyCellFiles(e.dataTransfer.files, index)
    }
  }

  const activeIndex =
    selectedCollageCell !== null &&
    selectedCollageCell < resolved.cells.length &&
    !collage.deletedCells?.includes(selectedCollageCell)
      ? selectedCollageCell
      : null
  const highlightedDropCell = pointerSwapTarget ?? dragTargetCell

  const activeLive = localLiveCell ?? collageLivePreview
  const liveGeom = activeLive
    ? (orderedCells.find((item) => item.index === activeLive.cellIndex)?.geom ?? null)
    : null
  const liveAttrs =
    activeLive && liveGeom ? buildSvgImageAttrs(liveGeom.pixelBBox, activeLive.photo) : null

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

      {/* 60/120 FPS GPU-accelerated live SVG preview during pan / wheel-zoom / zoom-slider */}
      {activeLive && liveGeom && liveAttrs && (
        <svg
          viewBox={`0 0 ${collage.width} ${collage.height}`}
          preserveAspectRatio="none"
          style={{
            left: imageBox.left,
            top: imageBox.top,
            width: imageBox.width,
            height: imageBox.height,
          }}
          className="pointer-events-none absolute z-15 will-change-transform"
        >
          <defs>
            <clipPath id="collage-active-live-clip">
              <path d={liveGeom.pixelPathD} />
            </clipPath>
          </defs>
          <g clipPath="url(#collage-active-live-clip)">
            <rect
              x={0}
              y={0}
              width={collage.width}
              height={collage.height}
              fill={collage.borderColor || '#f8fafc'}
            />
            <image
              ref={liveImageElRef}
              href={activeLive.photo.src}
              x={liveAttrs.x}
              y={liveAttrs.y}
              width={liveAttrs.width}
              height={liveAttrs.height}
              preserveAspectRatio="none"
              transform={liveAttrs.transform}
            />
          </g>
        </svg>
      )}

      {/* Interactive SVG hit zones & clean crisp borders */}
      <svg
        ref={svgRef}
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) {
            setSelectedBackground(true)
          }
        }}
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
          const isDropTarget = highlightedDropCell === index
          const isSwapOrigin =
            swapSourceCell === index || (swapGhostSrc !== null && activeIndex === index)

          return (
            <path
              key={index}
              d={geom.overlayPathD}
              fill={
                isDropTarget
                  ? 'rgba(13, 148, 136, 0.28)'
                  : isSwapOrigin
                    ? 'rgba(245, 158, 11, 0.16)'
                    : !hasPhoto && isHovered
                      ? 'rgba(13, 148, 136, 0.08)'
                      : 'rgba(0, 0, 0, 0.001)'
              }
              stroke={
                isDropTarget
                  ? '#0d9488'
                  : isSwapOrigin
                    ? '#f59e0b'
                    : isSelected
                      ? '#0d9488'
                      : isHovered
                        ? 'rgba(13, 148, 136, 0.72)'
                        : !hasPhoto
                          ? '#cbd5e1'
                          : 'transparent'
              }
              strokeDasharray={
                isDropTarget
                  ? '6 4'
                  : !hasPhoto && !isSelected && !isHovered && !isSwapOrigin
                    ? '5 4'
                    : undefined
              }
              strokeWidth={isDropTarget ? 3 : isSelected || isSwapOrigin ? 2 : 1.5}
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
              onDragOver={(e) => handleCellDragOver(e, index)}
              onDragLeave={(e) => {
                e.stopPropagation()
                if (dragTargetRef.current.cell === index) {
                  dragTargetRef.current = { cell: null, label: 'Drop photo to fit' }
                  setDragTargetCell(null)
                }
              }}
              onDrop={(e) => handleCellDrop(e, index)}
            />
          )
        })}
      </svg>

      {/* Drop target feedback pill */}
      {highlightedDropCell !== null && (
        <div
          style={{
            left: imageBox.left,
            top: imageBox.top,
            width: imageBox.width,
            height: imageBox.height,
          }}
          className="pointer-events-none absolute z-30"
        >
          {orderedCells
            .filter(({ index }) => index === highlightedDropCell)
            .map(({ index, geom }) => {
              const anchor = cellAnchors.get(index)
              const cx = anchor?.x ?? geom.overlayBBox.x + geom.overlayBBox.width / 2
              const cy = anchor?.y ?? geom.overlayBBox.y + geom.overlayBBox.height / 2
              const label =
                pointerSwapTarget !== null
                  ? collage.photos[index]
                    ? `Swap with #${index + 1}`
                    : `Move to #${index + 1}`
                  : dragTargetLabel
              return (
                <div
                  key={`drop-label-${index}`}
                  style={{ left: `${cx}%`, top: `${cy}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-teal-600 px-3 py-1 text-[11px] font-semibold text-white shadow-md"
                >
                  {label}
                </div>
              )
            })}
        </div>
      )}

      {/* GPU-accelerated floating thumbnail ghost */}
      {swapGhostSrc && (
        <div
          ref={ghostRef}
          style={{ left: 0, top: 0, transform: 'translate3d(-9999px, -9999px, 0)' }}
          className="pointer-events-none absolute z-40 h-14 w-14 overflow-hidden rounded-xl border-2 border-teal-500 bg-white shadow-xl ring-4 ring-teal-500/20 will-change-transform"
        >
          <img
            src={swapGhostSrc}
            alt="Moving photo"
            className="h-full w-full object-cover opacity-95"
          />
        </div>
      )}

      {/* Crisp perfectly-round HTML '+' buttons for empty slots */}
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
          if (collage.photos[index] || highlightedDropCell === index) return null
          const isActive = hoveredCell === index || activeIndex === index
          const anchor = cellAnchors.get(index)
          const cx = anchor?.x ?? geom.overlayBBox.x + geom.overlayBBox.width / 2
          const cy = anchor?.y ?? geom.overlayBBox.y + geom.overlayBBox.height / 2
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
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation()
                uploadCellRef.current = index
                fileInputRef.current?.click()
              }}
              style={{
                left: `${cx}%`,
                top: `${cy}%`,
                width: sizePx,
                height: sizePx,
              }}
              className={`pointer-events-auto absolute flex -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full shadow-sm transition-transform before:absolute before:-inset-2 before:content-[''] hover:scale-110 ${
                isActive
                  ? 'bg-teal-600 text-white'
                  : 'bg-slate-300/95 text-white hover:bg-teal-600 dark:bg-slate-500/90'
              }`}
            >
              <Plus
                style={{
                  width: Math.round(sizePx * 0.52),
                  height: Math.round(sizePx * 0.52),
                }}
                strokeWidth={2.5}
              />
            </button>
          )
        })}
      </div>

      {/* Replace button on selected filled slot */}
      {activeIndex !== null &&
        !activeLive &&
        !swapGhostSrc &&
        swapSourceCell === null &&
        highlightedDropCell === null &&
        collage.photos[activeIndex] && (
          <div
            style={{
              left: imageBox.left,
              top: imageBox.top,
              width: imageBox.width,
              height: imageBox.height,
            }}
            className="pointer-events-none absolute z-25"
          >
            {orderedCells
              .filter(({ index }) => index === activeIndex)
              .map(({ index, geom }) => {
                const cx = geom.overlayBBox.x + geom.overlayBBox.width / 2
                const bottomY = geom.overlayBBox.y + geom.overlayBBox.height
                return (
                  <button
                    key={`replace-${index}`}
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation()
                      uploadCellRef.current = index
                      fileInputRef.current?.click()
                    }}
                    style={{
                      left: `${cx}%`,
                      top: `${Math.max(10, bottomY - 4)}%`,
                    }}
                    aria-label={`Replace photo in slot ${index + 1}`}
                    title={`Click to replace photo ${index + 1}`}
                    className="pointer-events-auto absolute flex -translate-x-1/2 -translate-y-full cursor-pointer items-center gap-1 whitespace-nowrap rounded-full bg-slate-900/80 px-2.5 py-1 text-[10px] font-semibold text-white shadow-md backdrop-blur-xs transition hover:scale-105 hover:bg-teal-600 md:px-3 md:py-1.5 md:text-[11px]"
                  >
                    <Upload className="h-3 w-3 shrink-0" />
                    <span>Replace</span>
                  </button>
                )
              })}
          </div>
        )}

      {/* Minimal floating pill only while swapping or exiting template adjust mode */}
      {(swapSourceCell !== null || (isTemplatePhotoEdit && onDoneTemplatePhotoEdit)) && (
        <div
          style={{
            left: Math.max(12, imageBox.left + imageBox.width / 2),
            top: Math.max(8, imageBox.top - 42),
          }}
          className="absolute z-30 flex -translate-x-1/2 items-center gap-2 rounded-full border border-slate-200/90 bg-white/95 px-3 py-1 shadow-md backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95"
        >
          {swapSourceCell !== null ? (
            <>
              <span className="whitespace-nowrap text-[11px] font-semibold text-amber-600 dark:text-amber-400">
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
            onDoneTemplatePhotoEdit && (
              <>
                <span className="whitespace-nowrap text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Drag to pan or swap • Double-tap to zoom
                </span>
                <button
                  type="button"
                  onClick={onDoneTemplatePhotoEdit}
                  className="h-6 cursor-pointer whitespace-nowrap rounded-full bg-teal-600 px-3 text-[11px] font-semibold text-white transition hover:bg-teal-700"
                >
                  Done
                </button>
              </>
            )
          )}
        </div>
      )}
    </>
  )
}
