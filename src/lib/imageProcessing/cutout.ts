import { loadHtmlImage } from '@/lib/imageProcessing/transforms'
import type { ImageState } from '@/types/editor'

function canvasHasVisiblePixels(canvas: HTMLCanvasElement): boolean {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return false
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
  for (let i = 3; i < data.length; i += 16) {
    if (data[i] > 8) return true
  }
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] > 8) return true
  }
  return false
}

/**
 * Builds the composite alpha mask (white = keep, transparent = cut out):
 * - Only Keep strokes painted: keep painted area, remove everything else.
 * - Only Remove strokes painted: remove painted area, keep everything else.
 * - Both painted: Keep stays opaque, Remove becomes transparent, untouched stays opaque.
 */
export function buildCutoutAlphaMask(
  keepMask: HTMLCanvasElement,
  removeMask: HTMLCanvasElement,
  width: number,
  height: number,
  smoothEdgesPx: number,
): HTMLCanvasElement {
  const hasKeep = canvasHasVisiblePixels(keepMask)
  const hasRemove = canvasHasVisiblePixels(removeMask)

  const rawMask = document.createElement('canvas')
  rawMask.width = width
  rawMask.height = height
  const rCtx = rawMask.getContext('2d')
  if (!rCtx) return rawMask

  if (hasKeep && !hasRemove) {
    rCtx.drawImage(keepMask, 0, 0, width, height)
  } else if (!hasKeep && hasRemove) {
    rCtx.fillStyle = '#ffffff'
    rCtx.fillRect(0, 0, width, height)
    rCtx.globalCompositeOperation = 'destination-out'
    rCtx.drawImage(removeMask, 0, 0, width, height)
    rCtx.globalCompositeOperation = 'source-over'
  } else if (hasKeep && hasRemove) {
    rCtx.fillStyle = '#ffffff'
    rCtx.fillRect(0, 0, width, height)
    rCtx.globalCompositeOperation = 'destination-out'
    rCtx.drawImage(removeMask, 0, 0, width, height)
    rCtx.globalCompositeOperation = 'source-over'
    rCtx.drawImage(keepMask, 0, 0, width, height)
  } else {
    rCtx.fillStyle = '#ffffff'
    rCtx.fillRect(0, 0, width, height)
  }

  if (smoothEdgesPx <= 0.1) return rawMask

  const blurred = document.createElement('canvas')
  blurred.width = width
  blurred.height = height
  const bCtx = blurred.getContext('2d')
  if (!bCtx) return rawMask
  bCtx.filter = `blur(${smoothEdgesPx}px)`
  bCtx.drawImage(rawMask, 0, 0)
  bCtx.filter = 'none'
  return blurred
}

export function renderCutoutPreviewToCanvas(
  target: HTMLCanvasElement,
  sourceImg: HTMLImageElement,
  keepMask: HTMLCanvasElement,
  removeMask: HTMLCanvasElement,
  smoothEdgesPx: number,
): void {
  const ctx = target.getContext('2d')
  if (!ctx) return
  const w = target.width
  const h = target.height
  ctx.clearRect(0, 0, w, h)
  const scaleRatio = w / Math.max(1, sourceImg.naturalWidth || w)
  const scaledBlur = Math.max(0, smoothEdgesPx * scaleRatio)
  const alphaMask = buildCutoutAlphaMask(keepMask, removeMask, w, h, scaledBlur)
  ctx.drawImage(sourceImg, 0, 0, w, h)
  ctx.globalCompositeOperation = 'destination-in'
  ctx.drawImage(alphaMask, 0, 0, w, h)
  ctx.globalCompositeOperation = 'source-over'
}

export type CutoutApplyResult = {
  image: ImageState
  offsetX: number
  offsetY: number
}

export async function applyCutoutWithMasks(
  src: string,
  width: number,
  height: number,
  keepMask: HTMLCanvasElement,
  removeMask: HTMLCanvasElement,
  smoothEdgesPx: number,
  cropToMinimal: boolean,
): Promise<CutoutApplyResult> {
  const imgEl = await loadHtmlImage(src)
  const w = Math.max(1, Math.round(width))
  const h = Math.max(1, Math.round(height))

  const outCanvas = document.createElement('canvas')
  outCanvas.width = w
  outCanvas.height = h
  const ctx = outCanvas.getContext('2d')
  if (!ctx) {
    return { image: { src, width: w, height: h }, offsetX: 0, offsetY: 0 }
  }

  const alphaMask = buildCutoutAlphaMask(keepMask, removeMask, w, h, Math.max(0, smoothEdgesPx))
  ctx.drawImage(imgEl, 0, 0, w, h)
  ctx.globalCompositeOperation = 'destination-in'
  ctx.drawImage(alphaMask, 0, 0, w, h)
  ctx.globalCompositeOperation = 'source-over'

  if (!cropToMinimal) {
    return {
      image: { src: outCanvas.toDataURL('image/png'), width: w, height: h },
      offsetX: 0,
      offsetY: 0,
    }
  }

  const imgData = ctx.getImageData(0, 0, w, h).data
  let minX = w
  let minY = h
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < h; y++) {
    const rowStart = y * w * 4
    for (let x = 0; x < w; x++) {
      if (imgData[rowStart + x * 4 + 3] > 8) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return {
      image: { src: outCanvas.toDataURL('image/png'), width: w, height: h },
      offsetX: 0,
      offsetY: 0,
    }
  }

  const cropW = Math.max(1, maxX - minX + 1)
  const cropH = Math.max(1, maxY - minY + 1)
  const trimmed = document.createElement('canvas')
  trimmed.width = cropW
  trimmed.height = cropH
  const tCtx = trimmed.getContext('2d')
  tCtx?.drawImage(outCanvas, minX, minY, cropW, cropH, 0, 0, cropW, cropH)

  return {
    image: { src: trimmed.toDataURL('image/png'), width: cropW, height: cropH },
    offsetX: minX,
    offsetY: minY,
  }
}
