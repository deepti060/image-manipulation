import {
  DEFAULT_ADJUSTMENTS,
  DEFAULT_FRAME,
  type FilterPresetId,
  type FilterSettings,
  type FrameSettings,
  type ImageAdjustments,
} from '@/types/editor'
import {
  applyFilterToRgb,
  FILTER_PRESETS,
  getFilterRecipe,
  getVignetteMultiplier,
} from '@/lib/imageProcessing/filters'
import { applyFrameToCanvas } from '@/lib/imageProcessing/frames'
import { drawStraightenedImage, loadHtmlImage } from '@/lib/imageProcessing/transforms'

export function hasPendingAdjustments(
  adj: ImageAdjustments,
  filter: FilterSettings,
  frame: FrameSettings = DEFAULT_FRAME,
): boolean {
  return (
    adj.brightness !== DEFAULT_ADJUSTMENTS.brightness ||
    adj.contrast !== DEFAULT_ADJUSTMENTS.contrast ||
    adj.saturation !== DEFAULT_ADJUSTMENTS.saturation ||
    adj.exposure !== DEFAULT_ADJUSTMENTS.exposure ||
    adj.temperature !== DEFAULT_ADJUSTMENTS.temperature ||
    adj.tint !== DEFAULT_ADJUSTMENTS.tint ||
    adj.highlights !== DEFAULT_ADJUSTMENTS.highlights ||
    adj.shadows !== DEFAULT_ADJUSTMENTS.shadows ||
    adj.sharpness !== DEFAULT_ADJUSTMENTS.sharpness ||
    adj.detail !== DEFAULT_ADJUSTMENTS.detail ||
    adj.gradation !== DEFAULT_ADJUSTMENTS.gradation ||
    adj.blur !== DEFAULT_ADJUSTMENTS.blur ||
    adj.opacity !== DEFAULT_ADJUSTMENTS.opacity ||
    adj.invert !== DEFAULT_ADJUSTMENTS.invert ||
    adj.straighten !== DEFAULT_ADJUSTMENTS.straighten ||
    (filter.preset !== 'none' && filter.intensity > 0) ||
    frame.style !== 'none'
  )
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v
}

function applyStructureDetail(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  amount: number,
) {
  if (amount <= 0 || width < 5 || height < 5) return
  const total = width * height
  const lum = new Float32Array(total)
  for (let i = 0; i < total; i++) {
    const idx = i * 4
    lum[i] = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]
  }

  // Fast separable 5-tap box blur for local luminance average
  const temp = new Float32Array(total)
  const blurred = new Float32Array(total)
  const radius = 2

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width
    for (let x = 0; x < width; x++) {
      let sum = 0
      let count = 0
      const xStart = Math.max(0, x - radius)
      const xEnd = Math.min(width - 1, x + radius)
      for (let kx = xStart; kx <= xEnd; kx++) {
        sum += lum[rowOffset + kx]
        count++
      }
      temp[rowOffset + x] = sum / count
    }
  }

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width
    const yStart = Math.max(0, y - radius)
    const yEnd = Math.min(height - 1, y + radius)
    const count = yEnd - yStart + 1
    for (let x = 0; x < width; x++) {
      let sum = 0
      for (let ky = yStart; ky <= yEnd; ky++) {
        sum += temp[ky * width + x]
      }
      blurred[rowOffset + x] = sum / count
    }
  }

  const strength = (amount / 100) * 1.65
  for (let i = 0; i < total; i++) {
    const idx = i * 4
    if (data[idx + 3] === 0) continue
    const highFreq = lum[i] - blurred[i]
    const delta = highFreq * strength
    data[idx] = clampByte(data[idx] + delta)
    data[idx + 1] = clampByte(data[idx + 1] + delta)
    data[idx + 2] = clampByte(data[idx + 2] + delta)
  }
}

function applySharpen(data: Uint8ClampedArray, width: number, height: number, amount: number) {
  if (amount <= 0 || width < 3 || height < 3) return
  const copy = new Uint8ClampedArray(data)
  const strength = (amount / 100) * 1.4
  const stride = width * 4

  for (let y = 1; y < height - 1; y++) {
    const rowOffset = y * stride
    for (let x = 1; x < width - 1; x++) {
      const idx = rowOffset + x * 4
      if (copy[idx + 3] === 0) continue

      for (let c = 0; c < 3; c++) {
        const center = copy[idx + c]
        const neighbors =
          copy[idx - 4 + c] +
          copy[idx + 4 + c] +
          copy[idx - stride + c] +
          copy[idx + stride + c]
        const laplacian = center * 4 - neighbors
        data[idx + c] = clampByte(center + laplacian * (strength * 0.45))
      }
    }
  }
}

/**
 * Draws source image at target dimensions onto a fresh Canvas and applies
 * blur, pixel adjustments, filter preset + intensity, opacity, and sharpening.
 */
export function renderProcessedCanvas(
  sourceImg: HTMLImageElement | HTMLCanvasElement,
  width: number,
  height: number,
  adj: ImageAdjustments,
  filter: FilterSettings,
  blurScale = 1,
  frame: FrameSettings = DEFAULT_FRAME,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return canvas

  const w = canvas.width
  const h = canvas.height

  // Prepare straightened base if straighten angle is non-zero
  let baseSource: HTMLImageElement | HTMLCanvasElement = sourceImg
  if (Math.abs(adj.straighten) >= 0.01) {
    const straightCanvas = document.createElement('canvas')
    straightCanvas.width = w
    straightCanvas.height = h
    const sCtx = straightCanvas.getContext('2d')
    if (sCtx) {
      drawStraightenedImage(sCtx, sourceImg, w, h, adj.straighten)
      baseSource = straightCanvas
    }
  }

  // Apply blur with edge padding so edges do not bleed transparency
  const scaledBlur = adj.blur * blurScale
  if (scaledBlur > 0.05) {
    const pad = Math.ceil(scaledBlur * 2)
    const blurCanvas = document.createElement('canvas')
    blurCanvas.width = w + pad * 2
    blurCanvas.height = h + pad * 2
    const bCtx = blurCanvas.getContext('2d')
    if (bCtx) {
      bCtx.drawImage(baseSource, 0, 0, blurCanvas.width, blurCanvas.height)
      bCtx.filter = `blur(${scaledBlur.toFixed(2)}px)`
      bCtx.drawImage(baseSource, pad, pad, w, h)
      bCtx.filter = 'none'
      ctx.drawImage(blurCanvas, pad, pad, w, h, 0, 0, w, h)
    } else {
      ctx.drawImage(baseSource, 0, 0, w, h)
    }
  } else {
    ctx.drawImage(baseSource, 0, 0, w, h)
  }

  const needsPixelPass =
    adj.brightness !== 0 ||
    adj.contrast !== 0 ||
    adj.saturation !== 0 ||
    adj.exposure !== 0 ||
    adj.temperature !== 0 ||
    adj.tint !== 0 ||
    adj.highlights !== 0 ||
    adj.shadows !== 0 ||
    adj.opacity !== 100 ||
    adj.invert ||
    adj.sharpness > 0 ||
    adj.detail > 0 ||
    adj.gradation !== 0 ||
    (filter.preset !== 'none' && filter.intensity > 0)

  if (!needsPixelPass) {
    return frame.style !== 'none' ? applyFrameToCanvas(canvas, frame) : canvas
  }

  const imgData = ctx.getImageData(0, 0, w, h)
  const data = imgData.data

  const exposureMul = Math.pow(2, adj.exposure / 50)
  const brightnessOffset = adj.brightness * 1.4
  const contrastVal = adj.contrast * 1.28
  const contrastFactor =
    adj.contrast !== 0 ? (259 * (contrastVal + 255)) / (255 * (259 - contrastVal)) : 1
  const satFactor = 1 + adj.saturation / 100
  const tempShift = adj.temperature * 0.55
  const tintShift = adj.tint * 0.45
  const highlightAmt = adj.highlights * 1.1
  const shadowAmt = adj.shadows * 1.1
  const opacityMul = adj.opacity / 100
  const gradationStrength = (adj.gradation / 100) * 0.14
  const doFilter = filter.preset !== 'none' && filter.intensity > 0
  const filterRecipe = doFilter ? getFilterRecipe(filter.preset) : null
  const vigStrength = filterRecipe?.vignette ?? 0

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]
    if (a === 0) continue

    let r = data[i]
    let g = data[i + 1]
    let b = data[i + 2]

    // 1. Exposure
    if (adj.exposure !== 0) {
      r *= exposureMul
      g *= exposureMul
      b *= exposureMul
    }

    // 2. Brightness
    if (adj.brightness !== 0) {
      r += brightnessOffset
      g += brightnessOffset
      b += brightnessOffset
    }

    // 3. Contrast
    if (adj.contrast !== 0) {
      r = contrastFactor * (r - 128) + 128
      g = contrastFactor * (g - 128) + 128
      b = contrastFactor * (b - 128) + 128
    }

    // 4. Highlights & Shadows (luminance-weighted)
    if (adj.highlights !== 0 || adj.shadows !== 0) {
      const lum = (0.299 * clampByte(r) + 0.587 * clampByte(g) + 0.114 * clampByte(b)) / 255
      if (adj.highlights !== 0 && lum > 0.45) {
        const weight = Math.pow((lum - 0.45) / 0.55, 1.35)
        const delta = highlightAmt * weight
        r += delta
        g += delta
        b += delta
      }
      if (adj.shadows !== 0 && lum < 0.55) {
        const weight = Math.pow((0.55 - lum) / 0.55, 1.35)
        const delta = shadowAmt * weight
        r += delta
        g += delta
        b += delta
      }
    }

    // 5. Temperature & Tint
    if (adj.temperature !== 0) {
      r += tempShift
      b -= tempShift
    }
    if (adj.tint !== 0) {
      g -= tintShift
      r += tintShift * 0.45
      b += tintShift * 0.45
    }

    // 6. Saturation
    if (adj.saturation !== 0) {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b
      r = lum + (r - lum) * satFactor
      g = lum + (g - lum) * satFactor
      b = lum + (b - lum) * satFactor
    }

    // 6b. Structure Gradation (smooth tonal S-curve)
    if (adj.gradation !== 0) {
      const tr = clampByte(r) / 255
      const tg = clampByte(g) / 255
      const tb = clampByte(b) / 255
      r = (tr - gradationStrength * Math.sin(Math.PI * 2 * tr)) * 255
      g = (tg - gradationStrength * Math.sin(Math.PI * 2 * tg)) * 255
      b = (tb - gradationStrength * Math.sin(Math.PI * 2 * tb)) * 255
    }

    r = clampByte(r)
    g = clampByte(g)
    b = clampByte(b)

    // 7. Invert
    if (adj.invert) {
      r = 255 - r
      g = 255 - g
      b = 255 - b
    }

    // 8. Filter preset + intensity (with optional radial vignette)
    if (doFilter) {
      let vig = 1
      if (vigStrength > 0) {
        const px = (i / 4) % w
        const py = Math.floor(i / 4 / w)
        vig = getVignetteMultiplier(px, py, w, h, vigStrength)
      }
      const [fr, fg, fb] = applyFilterToRgb(r, g, b, filter.preset, filter.intensity, vig)
      r = fr
      g = fg
      b = fb
    }

    data[i] = r
    data[i + 1] = g
    data[i + 2] = b
    if (adj.opacity !== 100) {
      data[i + 3] = clampByte(a * opacityMul)
    }
  }

  // 9. Structure Detail & Sharpness convolution
  if (adj.detail > 0) {
    applyStructureDetail(data, w, h, adj.detail)
  }
  if (adj.sharpness > 0) {
    applySharpen(data, w, h, adj.sharpness)
  }

  ctx.putImageData(imgData, 0, 0)
  return frame.style !== 'none' ? applyFrameToCanvas(canvas, frame) : canvas
}

export async function renderProcessedDataUrl(
  src: string,
  width: number,
  height: number,
  adj: ImageAdjustments,
  filter: FilterSettings,
  frame: FrameSettings = DEFAULT_FRAME,
): Promise<string> {
  const imgEl = await loadHtmlImage(src)
  const canvas = renderProcessedCanvas(imgEl, width, height, adj, filter, 1, frame)
  return canvas.toDataURL('image/png')
}

export async function generateFilterThumbnails(
  src: string,
  size = 76,
  presetIds?: FilterPresetId[],
): Promise<Record<string, string>> {
  const imgEl = await loadHtmlImage(src)
  const ratio = imgEl.naturalWidth / Math.max(1, imgEl.naturalHeight)
  const w = ratio >= 1 ? size : Math.max(28, Math.round(size * ratio))
  const h = ratio >= 1 ? Math.max(28, Math.round(size / ratio)) : size

  const baseCanvas = document.createElement('canvas')
  baseCanvas.width = w
  baseCanvas.height = h
  const baseCtx = baseCanvas.getContext('2d')
  baseCtx?.drawImage(imgEl, 0, 0, w, h)

  const targetPresets = presetIds
    ? FILTER_PRESETS.filter((p) => presetIds.includes(p.id))
    : FILTER_PRESETS

  const result: Record<string, string> = {}
  for (const preset of targetPresets) {
    const canvas = renderProcessedCanvas(
      baseCanvas,
      w,
      h,
      DEFAULT_ADJUSTMENTS,
      { preset: preset.id, intensity: 100 },
    )
    result[preset.id] = canvas.toDataURL('image/jpeg', 0.78)
  }
  return result
}
