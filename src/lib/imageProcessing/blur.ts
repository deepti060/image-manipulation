import { loadHtmlImage } from '@/lib/imageProcessing/transforms'
import type { BlurMode, BlurRegion } from '@/types/editor'

/**
 * Converts a 0–100% blur intensity into a resolution-proportional CSS blur radius.
 * Using min(width, height) keeps preview and full-resolution export visually identical.
 */
export function getFocusBlurRadiusPx(width: number, height: number, intensity: number): number {
  const clamped = Math.min(100, Math.max(0, intensity))
  if (clamped <= 0) return 0
  const minDim = Math.max(120, Math.min(width, height))
  return (clamped / 100) * (minDim * 0.045)
}

/**
 * Builds a padded, edge-safe blurred copy of the source image.
 */
export function generateBlurredCanvas(
  sourceImg: HTMLImageElement | HTMLCanvasElement,
  width: number,
  height: number,
  intensity: number,
): HTMLCanvasElement {
  const w = Math.max(1, Math.round(width))
  const h = Math.max(1, Math.round(height))
  const blurPx = getFocusBlurRadiusPx(w, h, intensity)

  const outCanvas = document.createElement('canvas')
  outCanvas.width = w
  outCanvas.height = h
  const outCtx = outCanvas.getContext('2d')
  if (!outCtx) return outCanvas

  if (blurPx <= 0.05) {
    outCtx.drawImage(sourceImg, 0, 0, w, h)
    return outCanvas
  }

  const pad = Math.ceil(blurPx * 2.2)
  const padded = document.createElement('canvas')
  padded.width = w + pad * 2
  padded.height = h + pad * 2
  const pCtx = padded.getContext('2d')
  if (!pCtx) {
    outCtx.drawImage(sourceImg, 0, 0, w, h)
    return outCanvas
  }

  // Fill padded perimeter first so blur never bleeds transparent or dark borders.
  pCtx.drawImage(sourceImg, 0, 0, padded.width, padded.height)
  pCtx.filter = `blur(${blurPx.toFixed(2)}px)`
  pCtx.drawImage(sourceImg, pad, pad, w, h)
  pCtx.filter = 'none'

  outCtx.drawImage(padded, pad, pad, w, h, 0, 0, w, h)
  return outCanvas
}

/**
 * Composites the sharp source image over a pre-blurred canvas using a feathered
 * Circular or Linear focus mask.
 */
export function renderFocusBlurToCanvas(
  targetCanvas: HTMLCanvasElement,
  sharpSource: HTMLImageElement | HTMLCanvasElement,
  blurredSource: HTMLCanvasElement,
  sharpMaskTmp: HTMLCanvasElement,
  mode: BlurMode,
  intensity: number,
  region: BlurRegion,
) {
  const w = targetCanvas.width
  const h = targetCanvas.height
  const ctx = targetCanvas.getContext('2d')
  if (!ctx || w <= 0 || h <= 0) return

  if (intensity <= 0) {
    ctx.clearRect(0, 0, w, h)
    ctx.drawImage(sharpSource, 0, 0, w, h)
    return
  }

  // 1. Draw blurred background full-frame
  ctx.clearRect(0, 0, w, h)
  ctx.drawImage(blurredSource, 0, 0, w, h)

  // 2. Mask sharp original inside the selected focus area on a scratch canvas
  if (sharpMaskTmp.width !== w) sharpMaskTmp.width = w
  if (sharpMaskTmp.height !== h) sharpMaskTmp.height = h
  const sCtx = sharpMaskTmp.getContext('2d')
  if (!sCtx) return

  sCtx.globalCompositeOperation = 'source-over'
  sCtx.clearRect(0, 0, w, h)
  sCtx.drawImage(sharpSource, 0, 0, w, h)
  sCtx.globalCompositeOperation = 'destination-in'

  const minDim = Math.min(w, h)
  const cxPx = region.cx * w
  const cyPx = region.cy * h

  if (mode === 'circular') {
    const rPx = Math.max(12, region.radius * minDim)
    const innerR = rPx * 0.62
    const outerR = Math.max(innerR + 2, rPx * 1.25)
    const grad = sCtx.createRadialGradient(cxPx, cyPx, innerR, cxPx, cyPx, outerR)
    grad.addColorStop(0, 'rgba(0,0,0,1)')
    grad.addColorStop(0.5, 'rgba(0,0,0,0.88)')
    grad.addColorStop(0.78, 'rgba(0,0,0,0.35)')
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    sCtx.fillStyle = grad
    sCtx.fillRect(0, 0, w, h)
  } else {
    const halfBand = Math.max(8, region.linearSize * minDim)
    const outerHalf = Math.max(halfBand + 2, halfBand * 1.75)
    const rad = (region.angle * Math.PI) / 180
    const nx = -Math.sin(rad)
    const ny = Math.cos(rad)
    const grad = sCtx.createLinearGradient(
      cxPx - nx * outerHalf,
      cyPx - ny * outerHalf,
      cxPx + nx * outerHalf,
      cyPx + ny * outerHalf,
    )
    grad.addColorStop(0, 'rgba(0,0,0,0)')
    grad.addColorStop(0.24, 'rgba(0,0,0,0.58)')
    grad.addColorStop(0.36, 'rgba(0,0,0,1)')
    grad.addColorStop(0.64, 'rgba(0,0,0,1)')
    grad.addColorStop(0.76, 'rgba(0,0,0,0.58)')
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    sCtx.fillStyle = grad
    sCtx.fillRect(0, 0, w, h)
  }

  sCtx.globalCompositeOperation = 'source-over'

  // 3. Draw sharp focus zone onto blurred background
  ctx.drawImage(sharpMaskTmp, 0, 0, w, h)
}

/**
 * Applies selective Circular or Linear focus blur at full image resolution
 * and returns a PNG data URL.
 */
export async function applyFocusBlur(
  sourceSrc: string,
  width: number,
  height: number,
  mode: BlurMode,
  intensity: number,
  region: BlurRegion,
): Promise<{ src: string; width: number; height: number }> {
  const imgEl = await loadHtmlImage(sourceSrc)
  const w = Math.max(1, Math.round(width))
  const h = Math.max(1, Math.round(height))

  if (intensity <= 0) {
    return { src: sourceSrc, width: w, height: h }
  }

  const blurredCanvas = generateBlurredCanvas(imgEl, w, h, intensity)
  const sharpMaskTmp = document.createElement('canvas')
  sharpMaskTmp.width = w
  sharpMaskTmp.height = h

  const outCanvas = document.createElement('canvas')
  outCanvas.width = w
  outCanvas.height = h

  renderFocusBlurToCanvas(outCanvas, imgEl, blurredCanvas, sharpMaskTmp, mode, intensity, region)

  return { src: outCanvas.toDataURL('image/png'), width: w, height: h }
}
