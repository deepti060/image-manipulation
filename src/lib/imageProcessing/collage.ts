import {
  findCollageTemplate,
  roundedRectSvgPath,
  type CollageCellSpec,
} from '@/lib/collageLayouts'
import {
  findStaticCollageTemplate,
  type StaticCollageTemplate,
  type StaticTemplateDecoration,
} from '@/lib/collageTemplates'
import {
  hasPendingAdjustments,
  renderProcessedCanvasAsync,
} from '@/lib/imageProcessing/adjustments'
import { applyFrameToCanvasAsync } from '@/lib/imageProcessing/frames'
import { loadHtmlImage } from '@/lib/imageProcessing/transforms'
import {
  DEFAULT_ADJUSTMENTS,
  DEFAULT_FILTER,
  DEFAULT_FRAME,
  type CollageCellPhoto,
  type CollageState,
  type ImageState,
} from '@/types/editor'

const collageImgCache = new Map<string, HTMLImageElement>()
const processedCellCache = new Map<string, HTMLCanvasElement>()

function cellStyleCacheKey(photo: CollageCellPhoto): string | null {
  const adj = photo.adjustments
  const flt = photo.filter
  if (!adj && !flt) return null
  const safeAdj = adj ?? DEFAULT_ADJUSTMENTS
  const safeFlt = flt ?? DEFAULT_FILTER
  if (!hasPendingAdjustments(safeAdj, safeFlt, DEFAULT_FRAME)) return null
  return `${photo.src.slice(0, 80)}|${photo.src.length}|${JSON.stringify(safeAdj)}|${JSON.stringify(safeFlt)}`
}

async function getProcessedCellDrawable(
  photo: CollageCellPhoto,
  baseImg: HTMLImageElement,
): Promise<HTMLImageElement | HTMLCanvasElement> {
  const key = cellStyleCacheKey(photo)
  if (!key) return baseImg
  const cached = processedCellCache.get(key)
  if (cached) return cached

  const maxSide = 1400
  const scale = Math.min(1, maxSide / Math.max(baseImg.naturalWidth, baseImg.naturalHeight, 1))
  const w = Math.max(1, Math.round(baseImg.naturalWidth * scale))
  const h = Math.max(1, Math.round(baseImg.naturalHeight * scale))
  const srcCanvas = document.createElement('canvas')
  srcCanvas.width = w
  srcCanvas.height = h
  const sCtx = srcCanvas.getContext('2d')
  if (!sCtx) return baseImg
  sCtx.drawImage(baseImg, 0, 0, w, h)

  const processed = await renderProcessedCanvasAsync(
    srcCanvas,
    w,
    h,
    photo.adjustments ?? DEFAULT_ADJUSTMENTS,
    photo.filter ?? DEFAULT_FILTER,
    1,
    DEFAULT_FRAME,
  )
  if (processedCellCache.size > 24) {
    const oldest = processedCellCache.keys().next().value
    if (oldest) processedCellCache.delete(oldest)
  }
  processedCellCache.set(key, processed)
  return processed
}

async function getCachedCollageImg(src: string): Promise<HTMLImageElement> {
  const cached = collageImgCache.get(src)
  if (cached && cached.complete && cached.naturalWidth > 0) return cached
  const loaded = await loadHtmlImage(src)
  if (collageImgCache.size > 40) {
    const oldest = collageImgCache.keys().next().value
    if (oldest) collageImgCache.delete(oldest)
  }
  collageImgCache.set(src, loaded)
  return loaded
}

export type ResolvedCellGeometry = {
  /** Path string in normalized 0..100 canvas coordinates (for SVG overlay) */
  overlayPathD: string
  /** Path string in actual canvas pixel coordinates (for 1:1 live SVG clipPath preview) */
  pixelPathD: string
  /** Bounding box in normalized 0..100 canvas coordinates */
  overlayBBox: { x: number; y: number; width: number; height: number }
  /** Bounding box in actual canvas pixel coordinates */
  pixelBBox: { x: number; y: number; width: number; height: number }
  /** Path2D in actual canvas pixel coordinates */
  pixelPath2D: Path2D
  /** Whether this cell is a clean grid rect (no extra stroke needed when gap already inset) */
  isInsetRect: boolean
}

function computeContentBox(cells: CollageCellSpec[]): {
  minX: number
  minY: number
  width: number
  height: number
} {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  cells.forEach((c) => {
    minX = Math.min(minX, c.bbox.x)
    minY = Math.min(minY, c.bbox.y)
    maxX = Math.max(maxX, c.bbox.x + c.bbox.width)
    maxY = Math.max(maxY, c.bbox.y + c.bbox.height)
  })
  if (!Number.isFinite(minX)) return { minX: 0, minY: 0, width: 100, height: 100 }
  return {
    minX,
    minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  }
}

export function isCollageCellDeleted(collage: CollageState, index: number): boolean {
  return Boolean(collage.deletedCells?.includes(index))
}

export function isCollageCellLocked(collage: CollageState, index: number): boolean {
  return Boolean(collage.lockedCells?.includes(index))
}

export function toggleCollageCellLock(collage: CollageState, cellIndex: number): CollageState {
  const locked = new Set(collage.lockedCells ?? [])
  if (locked.has(cellIndex)) locked.delete(cellIndex)
  else locked.add(cellIndex)
  const next = Array.from(locked).sort((a, b) => a - b)
  return {
    ...collage,
    lockedCells: next.length > 0 ? next : undefined,
  }
}

export function isCollageCellHidden(collage: CollageState, index: number): boolean {
  return Boolean(collage.hiddenCells?.includes(index))
}

export function toggleCollageCellHidden(collage: CollageState, cellIndex: number): CollageState {
  const hidden = new Set(collage.hiddenCells ?? [])
  if (hidden.has(cellIndex)) hidden.delete(cellIndex)
  else hidden.add(cellIndex)
  const next = Array.from(hidden).sort((a, b) => a - b)
  return {
    ...collage,
    hiddenCells: next.length > 0 ? next : undefined,
  }
}

export function getVisibleCollageCellIndices(
  collage: CollageState,
  totalCells: number,
): number[] {
  const deleted = new Set(collage.deletedCells ?? [])
  const out: number[] = []
  for (let i = 0; i < totalCells; i++) {
    if (!deleted.has(i)) out.push(i)
  }
  return out
}

export function deleteCollageCellElement(
  collage: CollageState,
  cellIndex: number,
): CollageState {
  const nextPhotos = { ...collage.photos }
  delete nextPhotos[cellIndex]
  const deleted = new Set(collage.deletedCells ?? [])
  deleted.add(cellIndex)
  return {
    ...collage,
    photos: nextPhotos,
    deletedCells: Array.from(deleted).sort((a, b) => a - b),
  }
}

export function deleteCollageCellImage(
  collage: CollageState,
  cellIndex: number,
): CollageState {
  const nextPhotos = { ...collage.photos }
  delete nextPhotos[cellIndex]
  return {
    ...collage,
    photos: nextPhotos,
  }
}

export function resolveTemplateDefinition(collage: CollageState): {
  cells: CollageCellSpec[]
  strokeMode: 'grid' | 'framed'
  isStaticTemplate: boolean
  staticTemplate: ReturnType<typeof findStaticCollageTemplate>
} {
  const staticTpl = collage.activeStaticTemplateId
    ? findStaticCollageTemplate(collage.activeStaticTemplateId)
    : null
  if (staticTpl) {
    return {
      cells: staticTpl.cells,
      strokeMode: 'framed',
      isStaticTemplate: true,
      staticTemplate: staticTpl,
    }
  }
  const layoutTpl = findCollageTemplate(collage.templateId)
  return {
    cells: layoutTpl?.cells ?? [],
    strokeMode: layoutTpl?.strokeMode ?? 'grid',
    isStaticTemplate: false,
    staticTemplate: null,
  }
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim()
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean
  if (!/^[0-9a-f]{6}$/i.test(full)) {
    return `rgba(0, 0, 0, ${Math.max(0, Math.min(1, alpha))})`
  }
  const r = parseInt(full.slice(0, 2), 16)
  const g = parseInt(full.slice(2, 4), 16)
  const b = parseInt(full.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`
}

export type AlignToPageTarget = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom'

export function alignCollageCellToPage(
  collage: CollageState,
  cellIndex: number,
  target: AlignToPageTarget,
): CollageState {
  const { cells, strokeMode, isStaticTemplate } = resolveTemplateDefinition(collage)
  const cell = cells[cellIndex]
  if (!cell) return collage
  // Measure unshifted geometry so alignment positions relative to the full page (0..100)
  const baseCollage: CollageState = { ...collage, cellOffsets: undefined }
  const geom = resolveCollageCellGeometry(baseCollage, cell, cells, strokeMode, isStaticTemplate)
  const { x: bx, y: by, width: bw, height: bh } = geom.overlayBBox
  const cur = collage.cellOffsets?.[cellIndex] ?? { x: 0, y: 0 }

  let nextX = cur.x
  let nextY = cur.y
  if (target === 'left') nextX = -bx
  else if (target === 'center') nextX = (100 - bw) / 2 - bx
  else if (target === 'right') nextX = 100 - bw - bx
  else if (target === 'top') nextY = -by
  else if (target === 'middle') nextY = (100 - bh) / 2 - by
  else if (target === 'bottom') nextY = 100 - bh - by

  return {
    ...collage,
    cellOffsets: {
      ...(collage.cellOffsets ?? {}),
      [cellIndex]: { x: nextX, y: nextY },
    },
  }
}

export function resetCollageCellOffset(
  collage: CollageState,
  cellIndex: number,
): CollageState {
  if (!collage.cellOffsets?.[cellIndex]) return collage
  const next = { ...collage.cellOffsets }
  delete next[cellIndex]
  return {
    ...collage,
    cellOffsets: Object.keys(next).length > 0 ? next : undefined,
  }
}

export function resolveCollageCellGeometry(
  collage: CollageState,
  cell: CollageCellSpec,
  allCells: CollageCellSpec[],
  strokeMode: 'grid' | 'framed',
  isStaticTemplate: boolean,
): ResolvedCellGeometry {
  const { width, height } = collage
  const cellIdx = allCells.indexOf(cell)
  const shift = cellIdx >= 0 ? collage.cellOffsets?.[cellIdx] : undefined
  const shiftXPx = shift ? (shift.x / 100) * width : 0
  const shiftYPx = shift ? (shift.y / 100) * height : 0
  const minSide = Math.min(width, height)
  const marginPx = isStaticTemplate ? 0 : (Math.max(0, collage.margins) / 1000) * minSide
  const spacingPx = (Math.max(0, collage.spacing) / 1000) * minSide
  const innerW = Math.max(20, width - marginPx * 2)
  const innerH = Math.max(20, height - marginPx * 2)

  const contentBox = isStaticTemplate
    ? { minX: 0, minY: 0, width: 100, height: 100 }
    : computeContentBox(allCells)

  // Grid rectangle with exact margin + interior spacing inset + corner radius
  if (cell.rect && strokeMode === 'grid') {
    const { x, y, width: rw, height: rh } = cell.rect
    let px1 = marginPx + ((x - contentBox.minX) / contentBox.width) * innerW
    let py1 = marginPx + ((y - contentBox.minY) / contentBox.height) * innerH
    let px2 = marginPx + ((x + rw - contentBox.minX) / contentBox.width) * innerW
    let py2 = marginPx + ((y + rh - contentBox.minY) / contentBox.height) * innerH

    const halfGap = spacingPx / 2
    if (x > contentBox.minX + 0.25) px1 += halfGap
    if (y > contentBox.minY + 0.25) py1 += halfGap
    if (x + rw < contentBox.minX + contentBox.width - 0.25) px2 -= halfGap
    if (y + rh < contentBox.minY + contentBox.height - 0.25) py2 -= halfGap

    px1 += shiftXPx
    px2 += shiftXPx
    py1 += shiftYPx
    py2 += shiftYPx

    const cw = Math.max(4, px2 - px1)
    const ch = Math.max(4, py2 - py1)
    const radiusPx = Math.min(cw / 2, ch / 2, (Math.max(0, collage.cornerRadius) / 1000) * minSide * 1.4)

    const pixelPathD = roundedRectSvgPath(px1, py1, cw, ch, radiusPx, radiusPx, radiusPx, radiusPx)
    const ox = (px1 / width) * 100
    const oy = (py1 / height) * 100
    const ow = (cw / width) * 100
    const oh = (ch / height) * 100
    const orx = (radiusPx / width) * 100
    const overlayPathD = roundedRectSvgPath(ox, oy, ow, oh, orx, orx, orx, orx)

    return {
      overlayPathD,
      pixelPathD,
      overlayBBox: { x: ox, y: oy, width: ow, height: oh },
      pixelBBox: { x: px1, y: py1, width: cw, height: ch },
      pixelPath2D: new Path2D(pixelPathD),
      isInsetRect: true,
    }
  }

  // Non-rect or framed/overlapping cell:
  // Static templates map 0..100 directly to the template canvas.
  // Non-static collage shapes preserve uniform aspect ratio and center cleanly inside margins.
  let sx: number
  let sy: number
  let offsetX: number
  let offsetY: number

  if (isStaticTemplate) {
    sx = innerW / contentBox.width
    sy = innerH / contentBox.height
    offsetX = marginPx - contentBox.minX * sx
    offsetY = marginPx - contentBox.minY * sy
  } else {
    const uniformScale = Math.min(innerW / contentBox.width, innerH / contentBox.height)
    sx = uniformScale
    sy = uniformScale
    const scaledW = contentBox.width * uniformScale
    const scaledH = contentBox.height * uniformScale
    offsetX = marginPx + (innerW - scaledW) / 2 - contentBox.minX * uniformScale
    offsetY = marginPx + (innerH - scaledH) / 2 - contentBox.minY * uniformScale
  }

  offsetX += shiftXPx
  offsetY += shiftYPx

  const rawD =
    cell.rect && collage.cornerRadius > 0
      ? roundedRectSvgPath(
          cell.rect.x,
          cell.rect.y,
          cell.rect.width,
          cell.rect.height,
          Math.max(cell.rect.tl ?? 0, collage.cornerRadius * 0.45),
          Math.max(cell.rect.tr ?? 0, collage.cornerRadius * 0.45),
          Math.max(cell.rect.br ?? 0, collage.cornerRadius * 0.45),
          Math.max(cell.rect.bl ?? 0, collage.cornerRadius * 0.45),
        )
      : cell.d

  const rawPath = new Path2D(rawD)
  const pixelPath2D = new Path2D()
  const pixelMatrix = new DOMMatrix().translate(offsetX, offsetY).scale(sx, sy)
  pixelPath2D.addPath(rawPath, pixelMatrix)

  const px = offsetX + cell.bbox.x * sx
  const py = offsetY + cell.bbox.y * sy
  const pw = Math.max(4, cell.bbox.width * sx)
  const ph = Math.max(4, cell.bbox.height * sy)

  const ox = (px / width) * 100
  const oy = (py / height) * 100
  const ow = (pw / width) * 100
  const oh = (ph / height) * 100

  // Transform SVG path string coordinates for overlay (in 0..100 canvas coordinates)
  const normScaleX = (sx / width) * 100
  const normScaleY = (sy / height) * 100
  const normOffX = (offsetX / width) * 100
  const normOffY = (offsetY / height) * 100

  const overlayPathD = transformSvgPathForOverlay(rawD, normScaleX, normScaleY, normOffX, normOffY)
  const pixelPathD = transformSvgPathForOverlay(rawD, sx, sy, offsetX, offsetY)

  return {
    overlayPathD,
    pixelPathD,
    overlayBBox: { x: ox, y: oy, width: ow, height: oh },
    pixelBBox: { x: px, y: py, width: pw, height: ph },
    pixelPath2D,
    isInsetRect: false,
  }
}

function transformSvgPathForOverlay(
  d: string,
  sx: number,
  sy: number,
  ox: number,
  oy: number,
): string {
  // Fast exact coordinate transform for M, L, Q, C, A, Z commands in 0..100 space
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+/g)
  if (!tokens) return d
  const out: string[] = []
  let i = 0
  let cmd = ''
  const num = () => Number(tokens[i++])
  const tx = (v: number) => (v * sx + ox).toFixed(2)
  const ty = (v: number) => (v * sy + oy).toFixed(2)

  while (i < tokens.length) {
    if (/^[a-zA-Z]$/.test(tokens[i])) {
      cmd = tokens[i++]
      out.push(cmd)
      if (cmd === 'Z' || cmd === 'z') continue
    }
    if (cmd === 'M' || cmd === 'L') {
      out.push(tx(num()), ty(num()))
    } else if (cmd === 'Q') {
      out.push(tx(num()), ty(num()), tx(num()), ty(num()))
    } else if (cmd === 'C') {
      out.push(tx(num()), ty(num()), tx(num()), ty(num()), tx(num()), ty(num()))
    } else if (cmd === 'A') {
      const rx = num() * sx
      const ry = num() * sy
      const rot = num()
      const large = num()
      const sweep = num()
      const ex = tx(num())
      const ey = ty(num())
      out.push(rx.toFixed(2), ry.toFixed(2), String(rot), String(large), String(sweep), ex, ey)
    } else {
      out.push(tokens[i++])
    }
  }
  return out.join(' ')
}

export const COLLAGE_CELL_DRAG_MIME = 'application/x-collage-cell-index'

export function createCollageCellPhoto(
  src: string,
  naturalWidth: number,
  naturalHeight: number,
  fitMode: 'cover' | 'contain' = 'cover',
): CollageCellPhoto {
  return {
    src,
    naturalWidth: Math.max(1, naturalWidth || 800),
    naturalHeight: Math.max(1, naturalHeight || 800),
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    rotation: 0,
    fitMode,
    flipX: false,
    flipY: false,
  }
}

export function swapCollagePhotos(
  photos: Record<number, CollageCellPhoto>,
  fromIndex: number,
  toIndex: number,
): Record<number, CollageCellPhoto> {
  if (fromIndex === toIndex) return photos
  const nextPhotos = { ...photos }
  const source = nextPhotos[fromIndex]
  const target = nextPhotos[toIndex]

  if (target) {
    nextPhotos[fromIndex] = {
      ...target,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
    }
  } else {
    delete nextPhotos[fromIndex]
  }

  if (source) {
    nextPhotos[toIndex] = {
      ...source,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
    }
  } else {
    delete nextPhotos[toIndex]
  }

  return nextPhotos
}

export function setAllPhotosFitMode(
  photos: Record<number, CollageCellPhoto>,
  fitMode: 'cover' | 'contain',
): Record<number, CollageCellPhoto> {
  const next: Record<number, CollageCellPhoto> = {}
  for (const [key, photo] of Object.entries(photos)) {
    next[Number(key)] = {
      ...photo,
      fitMode,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
    }
  }
  return next
}

export function computeCellCoverDrawMetrics(
  pixelBBox: { x: number; y: number; width: number; height: number },
  photo: CollageCellPhoto,
): {
  cx: number
  cy: number
  drawW: number
  drawH: number
  maxPanX: number
  maxPanY: number
} {
  const { x: bx, y: by, width: bw, height: bh } = pixelBBox

  const rotNorm = ((Math.round(photo.rotation) % 360) + 360) % 360
  const swapped = rotNorm === 90 || rotNorm === 270
  const effW = swapped ? photo.naturalHeight : photo.naturalWidth
  const effH = swapped ? photo.naturalWidth : photo.naturalHeight

  const baseScale =
    photo.fitMode === 'contain'
      ? Math.min(bw / Math.max(1, effW), bh / Math.max(1, effH))
      : Math.max(bw / Math.max(1, effW), bh / Math.max(1, effH))
  const totalScale = baseScale * Math.max(0.5, Math.min(4, photo.scale))

  const drawW = photo.naturalWidth * totalScale
  const drawH = photo.naturalHeight * totalScale
  const effDrawW = effW * totalScale
  const effDrawH = effH * totalScale

  const maxPanX =
    photo.fitMode === 'contain'
      ? Math.max(0, Math.abs(effDrawW - bw) / 2)
      : Math.max(0, (effDrawW - bw) / 2)
  const maxPanY =
    photo.fitMode === 'contain'
      ? Math.max(0, Math.abs(effDrawH - bh) / 2)
      : Math.max(0, (effDrawH - bh) / 2)

  const clampedX = Math.max(-1, Math.min(1, photo.offsetX))
  const clampedY = Math.max(-1, Math.min(1, photo.offsetY))

  return {
    cx: bx + bw / 2 + clampedX * maxPanX,
    cy: by + bh / 2 + clampedY * maxPanY,
    drawW,
    drawH,
    maxPanX,
    maxPanY,
  }
}

function drawDecorations(
  ctx: CanvasRenderingContext2D,
  decorations: StaticTemplateDecoration[] | undefined,
  width: number,
  height: number,
) {
  if (!decorations || decorations.length === 0) return
  const scaleX = width / 100
  const scaleY = height / 100
  const minScale = Math.min(scaleX, scaleY)

  decorations.forEach((dec) => {
    ctx.save()
    if (dec.opacity !== undefined) ctx.globalAlpha = dec.opacity

    if (dec.kind === 'rect') {
      const rx = (dec.rx ?? 0) * minScale
      const x = dec.x * scaleX
      const y = dec.y * scaleY
      const w = dec.width * scaleX
      const h = dec.height * scaleY
      const p = new Path2D(roundedRectSvgPath(x, y, w, h, rx, rx, rx, rx))
      if (dec.fill && dec.fill !== 'none') {
        ctx.fillStyle = dec.fill
        ctx.fill(p)
      }
      if (dec.stroke && dec.strokeWidth) {
        ctx.strokeStyle = dec.stroke
        ctx.lineWidth = dec.strokeWidth * minScale
        ctx.stroke(p)
      }
    } else if (dec.kind === 'path') {
      const p = new Path2D()
      p.addPath(new Path2D(dec.d), new DOMMatrix().scale(scaleX, scaleY))
      if (dec.fill && dec.fill !== 'none') {
        ctx.fillStyle = dec.fill
        ctx.fill(p)
      }
      if (dec.stroke && dec.strokeWidth) {
        ctx.strokeStyle = dec.stroke
        ctx.lineWidth = dec.strokeWidth * minScale
        ctx.lineJoin = 'round'
        ctx.stroke(p)
      }
    } else if (dec.kind === 'line') {
      ctx.strokeStyle = dec.stroke
      ctx.lineWidth = dec.strokeWidth * minScale
      ctx.beginPath()
      ctx.moveTo(dec.x1 * scaleX, dec.y1 * scaleY)
      ctx.lineTo(dec.x2 * scaleX, dec.y2 * scaleY)
      ctx.stroke()
    }

    ctx.restore()
  })
}

export async function extractTemplateDefaultPhotos(
  tpl: StaticCollageTemplate,
): Promise<Record<number, CollageCellPhoto>> {
  const photos: Record<number, CollageCellPhoto> = {}
  const extractSrc = tpl.previewImageSrc ?? tpl.backgroundImageSrc
  if (!extractSrc) {
    await Promise.all(
      tpl.cells.map(async (_, idx) => {
        const src = tpl.defaultPhotoSrcs[idx % tpl.defaultPhotoSrcs.length]
        if (!src) return
        try {
          const img = await loadHtmlImage(src)
          photos[idx] = createCollageCellPhoto(src, img.naturalWidth, img.naturalHeight, 'cover')
        } catch {
          // Skip if sample image fails
        }
      }),
    )
    return photos
  }

  const baseImg = await getCachedCollageImg(extractSrc)
  const srcW = baseImg.naturalWidth || tpl.width
  const srcH = baseImg.naturalHeight || tpl.height

  tpl.cells.forEach((cell, idx) => {
    const sx = Math.max(0, Math.round((cell.bbox.x / 100) * srcW))
    const sy = Math.max(0, Math.round((cell.bbox.y / 100) * srcH))
    const sw = Math.max(1, Math.min(srcW - sx, Math.round((cell.bbox.width / 100) * srcW)))
    const sh = Math.max(1, Math.min(srcH - sy, Math.round((cell.bbox.height / 100) * srcH)))
    const cropCanvas = document.createElement('canvas')
    cropCanvas.width = sw
    cropCanvas.height = sh
    const cCtx = cropCanvas.getContext('2d')
    if (!cCtx) return
    cCtx.drawImage(baseImg, sx, sy, sw, sh, 0, 0, sw, sh)
    photos[idx] = createCollageCellPhoto(
      cropCanvas.toDataURL('image/jpeg', 0.92),
      sw,
      sh,
      'cover',
    )
  })
  return photos
}

let sharedRenderCanvas: HTMLCanvasElement | null = null

function getSharedRenderCanvas(width: number, height: number): HTMLCanvasElement {
  if (!sharedRenderCanvas) {
    sharedRenderCanvas = document.createElement('canvas')
  }
  if (sharedRenderCanvas.width !== width) sharedRenderCanvas.width = width
  if (sharedRenderCanvas.height !== height) sharedRenderCanvas.height = height
  return sharedRenderCanvas
}

export async function renderCollageImage(
  collage: CollageState,
  options?: { preview?: boolean },
): Promise<ImageState> {
  const { cells, strokeMode, isStaticTemplate, staticTemplate } =
    resolveTemplateDefinition(collage)

  const canvas = getSharedRenderCanvas(collage.width, collage.height)
  const ctx = canvas.getContext('2d')

  if (!ctx) {
    return {
      src: canvas.toDataURL('image/png'),
      width: collage.width,
      height: collage.height,
    }
  }

  ctx.fillStyle = collage.borderColor || '#ffffff'
  ctx.fillRect(0, 0, collage.width, collage.height)

  if (collage.backgroundImageSrc) {
    try {
      const bgImg = await getCachedCollageImg(collage.backgroundImageSrc)
      const natW = Math.max(1, bgImg.naturalWidth || collage.width)
      const natH = Math.max(1, bgImg.naturalHeight || collage.height)
      const fit = collage.backgroundImageFit ?? 'cover'
      const scale =
        fit === 'contain'
          ? Math.min(collage.width / natW, collage.height / natH)
          : Math.max(collage.width / natW, collage.height / natH)
      const drawW = natW * scale
      const drawH = natH * scale
      const dx = (collage.width - drawW) / 2
      const dy = (collage.height - drawH) / 2
      ctx.save()
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(bgImg, dx, dy, drawW, drawH)
      ctx.restore()
    } catch {
      // Fall back to solid background color if image fails to load
    }
  } else if (staticTemplate?.backgroundImageSrc) {
    try {
      const bgImg = await getCachedCollageImg(staticTemplate.backgroundImageSrc)
      ctx.drawImage(bgImg, 0, 0, collage.width, collage.height)
    } catch {
      // Fall back to solid background color if PNG fails to load
    }
  }

  if (cells.length === 0) {
    if (staticTemplate?.overlayImageSrc) {
      try {
        const ovImg = await getCachedCollageImg(staticTemplate.overlayImageSrc)
        ctx.drawImage(ovImg, 0, 0, collage.width, collage.height)
      } catch {
        // Ignore broken overlay load
      }
    }
    const src = options?.preview
      ? canvas.toDataURL('image/webp', 0.88)
      : canvas.toDataURL('image/png')
    return {
      src,
      width: collage.width,
      height: collage.height,
    }
  }

  if (staticTemplate?.decorationsBefore) {
    drawDecorations(ctx, staticTemplate.decorationsBefore, collage.width, collage.height)
  }

  const loadedImages = new Map<string, HTMLImageElement>()
  await Promise.all(
    Array.from(new Set(Object.values(collage.photos).map((p) => p.src))).map(async (src) => {
      try {
        const img = await getCachedCollageImg(src)
        loadedImages.set(src, img)
      } catch {
        // Ignore broken image load
      }
    }),
  )

  const cellDrawables = new Map<number, HTMLImageElement | HTMLCanvasElement>()
  await Promise.all(
    Object.entries(collage.photos).map(async ([idxStr, photo]) => {
      const idx = Number(idxStr)
      const baseImg = loadedImages.get(photo.src)
      if (!baseImg) return
      try {
        const drawable = await getProcessedCellDrawable(photo, baseImg)
        cellDrawables.set(idx, drawable)
      } catch {
        cellDrawables.set(idx, baseImg)
      }
    }),
  )

  const deletedSet = new Set(collage.deletedCells ?? [])
  const hiddenSet = new Set(collage.hiddenCells ?? [])
  const orderedCells = cells
    .map((cell, index) => ({ cell, index }))
    .filter(({ index }) => !deletedSet.has(index) && !hiddenSet.has(index))
    .sort((a, b) => (a.cell.zIndex ?? 0) - (b.cell.zIndex ?? 0) || a.index - b.index)

  // Pre-render per-cell frames at exact cell pixel dimensions so cover-crop never slices the frame
  const framedCellCanvases = new Map<number, HTMLCanvasElement>()
  await Promise.all(
    orderedCells.map(async ({ cell, index }) => {
      const photo = collage.photos[index]
      if (!photo?.frame || photo.frame.style === 'none') return
      const imgEl = cellDrawables.get(index) ?? loadedImages.get(photo.src)
      if (!imgEl) return
      const geom = resolveCollageCellGeometry(
        collage,
        cell,
        cells,
        strokeMode,
        isStaticTemplate,
      )
      const cw = Math.max(1, Math.round(geom.pixelBBox.width))
      const ch = Math.max(1, Math.round(geom.pixelBBox.height))
      const cellCanvas = document.createElement('canvas')
      cellCanvas.width = cw
      cellCanvas.height = ch
      const cCtx = cellCanvas.getContext('2d')
      if (!cCtx) return
      if (photo.fitMode === 'contain') {
        cCtx.fillStyle = collage.borderColor || '#f8fafc'
        cCtx.fillRect(0, 0, cw, ch)
      }
      const { cx, cy, drawW, drawH } = computeCellCoverDrawMetrics(geom.pixelBBox, photo)
      cCtx.save()
      cCtx.translate(cx - geom.pixelBBox.x, cy - geom.pixelBBox.y)
      if (photo.rotation) {
        cCtx.rotate((photo.rotation * Math.PI) / 180)
      }
      if (photo.flipX || photo.flipY) {
        cCtx.scale(photo.flipX ? -1 : 1, photo.flipY ? -1 : 1)
      }
      cCtx.imageSmoothingEnabled = true
      cCtx.imageSmoothingQuality = 'high'
      cCtx.drawImage(imgEl, -drawW / 2, -drawH / 2, drawW, drawH)
      cCtx.restore()
      try {
        const framed = await applyFrameToCanvasAsync(cellCanvas, photo.frame)
        framedCellCanvases.set(index, framed)
      } catch {
        framedCellCanvases.set(index, cellCanvas)
      }
    }),
  )

  const minSide = Math.min(collage.width, collage.height)
  const spacingPx = (Math.max(0, collage.spacing) / 1000) * minSide

  orderedCells.forEach(({ cell, index }) => {
    const geom = resolveCollageCellGeometry(
      collage,
      cell,
      cells,
      strokeMode,
      isStaticTemplate,
    )
    const photo = collage.photos[index]
    const imgEl = cellDrawables.get(index) ?? (photo ? loadedImages.get(photo.src) : undefined)

    // Optional mat frame behind cell (for static templates like Fashion Collection & Travel Anywhere)
    if (staticTemplate?.cellFrameStyle) {
      const f = staticTemplate.cellFrameStyle
      const fx = geom.pixelBBox.x - (f.padX / 100) * collage.width
      const fy = geom.pixelBBox.y - (f.padTop / 100) * collage.height
      const fw = geom.pixelBBox.width + ((f.padX * 2) / 100) * collage.width
      const fh = geom.pixelBBox.height + ((f.padTop + f.padBottom) / 100) * collage.height
      const fr = (Math.max(0, collage.cornerRadius) / 1000) * minSide
      const framePath = new Path2D(roundedRectSvgPath(fx, fy, fw, fh, fr, fr, fr, fr))
      ctx.save()
      if (f.shadow) {
        ctx.shadowColor = 'rgba(15, 23, 42, 0.18)'
        ctx.shadowBlur = 18
        ctx.shadowOffsetY = 6
      }
      ctx.fillStyle = f.color
      ctx.fill(framePath)
      ctx.restore()
    }

    // Outer drop shadow / neon dual-shadow (clipped to outside so transparent photos show pure shadow)
    if (photo?.shadow?.enabled) {
      const sh = photo.shadow
      const rad = ((sh.angle ?? 135) * Math.PI) / 180
      const dist = (sh.distance ?? 12) * (minSide / 600)
      const blur = (sh.blur ?? 18) * (minSide / 600)
      const alpha = Math.max(0, Math.min(1, (sh.opacity ?? 45) / 100))
      const cellAlpha = Math.max(0, Math.min(1, (photo.opacity ?? 100) / 100))
      const outsidePath = new Path2D()
      outsidePath.rect(-250, -250, collage.width + 500, collage.height + 500)
      outsidePath.addPath(geom.pixelPath2D)

      ctx.save()
      ctx.clip(outsidePath, 'evenodd')
      ctx.shadowColor = hexToRgba(sh.color || '#000000', alpha * cellAlpha)
      ctx.shadowBlur = blur
      ctx.shadowOffsetX = Math.cos(rad) * dist
      ctx.shadowOffsetY = Math.sin(rad) * dist
      ctx.fillStyle = sh.color || '#000000'
      ctx.fill(geom.pixelPath2D)

      if (sh.secondaryColor) {
        ctx.shadowColor = hexToRgba(sh.secondaryColor, alpha * cellAlpha)
        ctx.shadowOffsetX = -Math.cos(rad) * dist
        ctx.shadowOffsetY = -Math.sin(rad) * dist
        ctx.fillStyle = sh.secondaryColor
        ctx.fill(geom.pixelPath2D)
      }
      ctx.restore()
    }

    ctx.save()
    ctx.clip(geom.pixelPath2D)

    if (photo && imgEl) {
      const cellAlpha = Math.max(0, Math.min(1, (photo.opacity ?? 100) / 100))
      ctx.globalAlpha = cellAlpha
      const framedCanvas = framedCellCanvases.get(index)
      if (framedCanvas) {
        const bx = geom.pixelBBox.x
        const by = geom.pixelBBox.y
        const bw = geom.pixelBBox.width
        const bh = geom.pixelBBox.height
        if (framedCanvas.width === Math.round(bw) && framedCanvas.height === Math.round(bh)) {
          ctx.drawImage(framedCanvas, bx, by, bw, bh)
        } else {
          ctx.fillStyle = collage.borderColor || '#f8fafc'
          ctx.fillRect(bx, by, bw, bh)
          const fit = Math.min(bw / Math.max(1, framedCanvas.width), bh / Math.max(1, framedCanvas.height))
          const fw = framedCanvas.width * fit
          const fh = framedCanvas.height * fit
          ctx.drawImage(framedCanvas, bx + (bw - fw) / 2, by + (bh - fh) / 2, fw, fh)
        }
      } else {
        if (photo.fitMode === 'contain') {
          ctx.fillStyle = collage.borderColor || '#f8fafc'
          ctx.fillRect(0, 0, collage.width, collage.height)
        }
        const { cx, cy, drawW, drawH } = computeCellCoverDrawMetrics(geom.pixelBBox, photo)
        ctx.translate(cx, cy)
        if (photo.rotation) {
          ctx.rotate((photo.rotation * Math.PI) / 180)
        }
        if (photo.flipX || photo.flipY) {
          ctx.scale(photo.flipX ? -1 : 1, photo.flipY ? -1 : 1)
        }
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(imgEl, -drawW / 2, -drawH / 2, drawW, drawH)
      }
    } else {
      ctx.fillStyle = '#f8fafc'
      ctx.fillRect(0, 0, collage.width, collage.height)
    }

    ctx.restore()

    // Optional cell stroke (from Shadows -> Advanced Settings -> Thickness & Color)
    const shStrokeW =
      photo?.shadow?.enabled && (photo.shadow.strokeWidth ?? 0) > 0
        ? (photo.shadow.strokeWidth ?? 0) * (minSide / 500) * 2
        : 0
    if (shStrokeW > 0 && photo?.shadow) {
      ctx.save()
      ctx.strokeStyle = photo.shadow.strokeColor || photo.shadow.color || '#000000'
      ctx.lineWidth = shStrokeW
      ctx.lineJoin = photo.shadow.roundedCorner ? 'round' : 'miter'
      ctx.lineCap = photo.shadow.roundedCorner ? 'round' : 'butt'
      ctx.stroke(geom.pixelPath2D)
      ctx.restore()
    } else if (!geom.isInsetRect) {
      // Border / spacing stroke
      const strokeW =
        strokeMode === 'framed' && (cell.zIndex ?? 0) > 0
          ? Math.max(6, spacingPx * 1.2)
          : spacingPx
      if (strokeW > 0) {
        ctx.save()
        ctx.strokeStyle = collage.borderColor || '#ffffff'
        ctx.lineWidth = strokeW
        ctx.lineJoin = 'round'
        ctx.lineCap = 'round'
        ctx.stroke(geom.pixelPath2D)
        ctx.restore()
      }
    }
  })

  if (staticTemplate?.overlayImageSrc) {
    try {
      const ovImg = await getCachedCollageImg(staticTemplate.overlayImageSrc)
      ctx.drawImage(ovImg, 0, 0, collage.width, collage.height)
    } catch {
      // Ignore broken overlay load
    }
  }

  if (staticTemplate?.decorationsAfter) {
    drawDecorations(ctx, staticTemplate.decorationsAfter, collage.width, collage.height)
  }

  const src = options?.preview
    ? canvas.toDataURL('image/webp', 0.88)
    : canvas.toDataURL('image/png')

  return {
    src,
    width: collage.width,
    height: collage.height,
  }
}
