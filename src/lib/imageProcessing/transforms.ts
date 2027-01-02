import { cache, FabricImage, FabricText, filters, Shadow, StaticCanvas, Textbox } from 'fabric'
import { ensureFontLoaded } from '@/lib/fontLoader'
import { createFabricShape } from '@/lib/shapes'
import { buildCurvedTextPath, getGlitchOffsets } from '@/lib/textEffects'
import { hasPendingAdjustments, renderProcessedDataUrl } from '@/lib/imageProcessing/adjustments'
import {
  DEFAULT_FRAME,
  type ExportFormat,
  type FilterSettings,
  type FrameSettings,
  type ImageAdjustments,
  type ImageState,
  type OverlayImageObject,
  type ShapeObject,
  type TextGraphicObject,
  type TextObject,
} from '@/types/editor'

export function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Failed to load image'))
    img.src = src
  })
}

export async function createWorkingBitmap(
  src: string,
  maxSide = 1100,
): Promise<{ canvas: HTMLCanvasElement; width: number; height: number }> {
  const img = await loadHtmlImage(src)
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight, 1))
  const width = Math.max(1, Math.round(img.naturalWidth * scale))
  const height = Math.max(1, Math.round(img.naturalHeight * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  ctx?.drawImage(img, 0, 0, width, height)
  return { canvas, width, height }
}

export async function resizeImageDataUrl(
  src: string,
  targetW: number,
  targetH: number,
): Promise<{ src: string; width: number; height: number }> {
  const w = Math.min(8000, Math.max(1, Math.round(targetW)))
  const h = Math.min(8000, Math.max(1, Math.round(targetH)))
  const imgEl = await loadHtmlImage(src)
  const offscreen = document.createElement('canvas')
  offscreen.width = w
  offscreen.height = h
  const ctx = offscreen.getContext('2d')
  if (!ctx) throw new Error('Could not create a canvas to resize the image.')
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(imgEl, 0, 0, w, h)
  return { src: offscreen.toDataURL('image/png'), width: w, height: h }
}

export async function rotateImageDataUrl(
  src: string,
  width: number,
  height: number,
  degrees: 90 | -90,
): Promise<{ src: string; width: number; height: number }> {
  const imgEl = await loadHtmlImage(src)
  const nextW = height
  const nextH = width
  const offscreen = document.createElement('canvas')
  offscreen.width = nextW
  offscreen.height = nextH
  const ctx = offscreen.getContext('2d')
  if (!ctx) return { src, width, height }

  ctx.translate(nextW / 2, nextH / 2)
  ctx.rotate((degrees * Math.PI) / 180)
  ctx.drawImage(imgEl, -width / 2, -height / 2)
  return { src: offscreen.toDataURL('image/png'), width: nextW, height: nextH }
}

export function drawStraightenedImage(
  ctx: CanvasRenderingContext2D,
  sourceImg: HTMLImageElement | HTMLCanvasElement,
  width: number,
  height: number,
  degrees: number,
) {
  if (Math.abs(degrees) < 0.01) {
    ctx.drawImage(sourceImg, 0, 0, width, height)
    return
  }

  const rad = (degrees * Math.PI) / 180
  const absCos = Math.abs(Math.cos(rad))
  const absSin = Math.abs(Math.sin(rad))
  const fillScale = Math.max(
    absCos + (height / Math.max(1, width)) * absSin,
    (width / Math.max(1, height)) * absSin + absCos,
  )

  ctx.save()
  ctx.translate(width / 2, height / 2)
  ctx.rotate(rad)
  ctx.scale(fillScale, fillScale)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(sourceImg, -width / 2, -height / 2, width, height)
  ctx.restore()
}

export async function straightenImageDataUrl(
  src: string,
  width: number,
  height: number,
  degrees: number,
): Promise<{ src: string; width: number; height: number }> {
  const imgEl = await loadHtmlImage(src)
  const offscreen = document.createElement('canvas')
  offscreen.width = width
  offscreen.height = height
  const ctx = offscreen.getContext('2d')
  if (!ctx) return { src, width, height }
  drawStraightenedImage(ctx, imgEl, width, height, degrees)
  return { src: offscreen.toDataURL('image/png'), width, height }
}

export async function flipImageDataUrl(
  src: string,
  width: number,
  height: number,
  direction: 'horizontal' | 'vertical',
): Promise<{ src: string; width: number; height: number }> {
  const imgEl = await loadHtmlImage(src)
  const offscreen = document.createElement('canvas')
  offscreen.width = width
  offscreen.height = height
  const ctx = offscreen.getContext('2d')
  if (!ctx) return { src, width, height }

  ctx.translate(direction === 'horizontal' ? width : 0, direction === 'vertical' ? height : 0)
  ctx.scale(direction === 'horizontal' ? -1 : 1, direction === 'vertical' ? -1 : 1)
  ctx.drawImage(imgEl, 0, 0)
  return { src: offscreen.toDataURL('image/png'), width, height }
}

export async function exportComposition(params: {
  image: ImageState
  adjustments: ImageAdjustments
  filter: FilterSettings
  frame?: FrameSettings
  shapes: ShapeObject[]
  overlayImages?: OverlayImageObject[]
  texts: TextObject[]
  textGraphics?: TextGraphicObject[]
  format: ExportFormat
  quality?: number
}): Promise<string> {
  const {
    image,
    adjustments,
    filter,
    frame = DEFAULT_FRAME,
    shapes,
    overlayImages = [],
    texts,
    textGraphics = [],
    format,
    quality = 0.92,
  } = params

  const sourceToExport = hasPendingAdjustments(adjustments, filter, frame)
    ? await renderProcessedDataUrl(image.src, image.width, image.height, adjustments, filter, frame)
    : image.src

  const exportEl = document.createElement('canvas')
  exportEl.width = image.width
  exportEl.height = image.height
  const staticCanvas = new StaticCanvas(exportEl, {
    width: image.width,
    height: image.height,
    backgroundColor: format === 'jpeg' ? '#ffffff' : undefined,
  })

  const fabricImg = await FabricImage.fromURL(sourceToExport)
  fabricImg.set({ left: 0, top: 0, originX: 'left', originY: 'top' })
  staticCanvas.add(fabricImg)

  shapes.forEach((sh) => {
    staticCanvas.add(createFabricShape(sh, 1, 0, 0, false))
  })

  for (const item of overlayImages) {
    if (item.hidden) continue
    const overlayNode = await FabricImage.fromURL(item.src)
    const srcW = overlayNode.width || item.width || 200
    const srcH = overlayNode.height || item.height || 200
    overlayNode.set({
      left: item.x,
      top: item.y,
      scaleX: item.width / srcW,
      scaleY: item.height / srcH,
      angle: item.rotation,
      opacity: (item.opacity ?? 100) / 100,
      flipX: Boolean(item.flipX),
      flipY: Boolean(item.flipY),
      originX: 'left',
      originY: 'top',
    })
    staticCanvas.add(overlayNode)
  }

  for (const item of textGraphics) {
    if (item.hidden) continue
    const graphicNode = await FabricImage.fromURL(item.src)
    const srcW = graphicNode.width || item.width || 320
    const srcH = graphicNode.height || item.height || 220
    graphicNode.set({
      left: item.x,
      top: item.y,
      scaleX: item.width / srcW,
      scaleY: item.height / srcH,
      angle: item.rotation,
      opacity: (item.opacity ?? 100) / 100,
      shadow: item.shadow?.enabled
        ? new Shadow({
            color: item.shadow.color,
            blur: item.shadow.blur,
            offsetX: item.shadow.offsetX,
            offsetY: item.shadow.offsetY,
            nonScaling: true,
          })
        : undefined,
      originX: 'left',
      originY: 'top',
    })
    if (!item.baseSvgMarkup && item.tintColor) {
      graphicNode.filters = [
        new filters.BlendColor({
          color: item.tintColor,
          mode: 'tint',
          alpha: 0.85,
        }),
      ]
      graphicNode.applyFilters()
    }
    staticCanvas.add(graphicNode)
  }

  if (texts.length > 0) {
    const loadedAny = await Promise.all(
      texts.map((t) => ensureFontLoaded(t.fontFamily, t.fontWeight, t.fontStyle)),
    )
    if (loadedAny.some(Boolean)) {
      cache.clearFontCache()
    }
  }

  texts.forEach((item) => {
    if (item.hidden) return
    const isCurved = Math.abs(item.effectCurve ?? 0) >= 1

    if (item.textEffect === 'glitch') {
      const { c1, c2 } = getGlitchOffsets(item, 1)
      for (const layer of [c1, c2]) {
        const ghostOpts = {
          left: item.x + layer.x,
          top: item.y + layer.y,
          angle: item.rotation,
          fontSize: Math.max(6, item.fontSize),
          fontFamily: item.fontFamily,
          fontWeight: item.fontWeight,
          fontStyle: item.fontStyle,
          underline: item.underline,
          textAlign: item.textAlign,
          fill: layer.color,
          charSpacing: item.charSpacing ?? 0,
          lineHeight: item.lineHeight ?? 1.16,
          opacity: ((item.opacity ?? 100) / 100) * 0.9,
          originX: 'left' as const,
          originY: 'top' as const,
        }
        staticCanvas.add(
          isCurved
            ? new FabricText(item.text.replace(/\n/g, ' '), {
                ...ghostOpts,
                path: buildCurvedTextPath(Math.max(40, item.width), item.effectCurve ?? 0),
                pathSide: 'left',
              })
            : new Textbox(item.text, { ...ghostOpts, width: Math.max(8, item.width) }),
        )
      }
    }

    const commonOpts = {
      left: item.x,
      top: item.y,
      angle: item.rotation,
      fontSize: Math.max(6, item.fontSize),
      fontFamily: item.fontFamily,
      fontWeight: item.fontWeight,
      fontStyle: item.fontStyle,
      underline: item.underline,
      textAlign: item.textAlign,
      fill: item.fill,
      stroke: item.stroke,
      strokeWidth: item.stroke ? (item.strokeWidth ?? 1) : 0,
      paintFirst: item.paintFirst ?? 'fill',
      charSpacing: item.charSpacing ?? 0,
      lineHeight: item.lineHeight ?? 1.16,
      textBackgroundColor: item.textBackgroundColor || undefined,
      opacity: (item.opacity ?? 100) / 100,
      shadow: item.shadow?.enabled
        ? new Shadow({
            color: item.shadow.color,
            blur: item.shadow.blur,
            offsetX: item.shadow.offsetX,
            offsetY: item.shadow.offsetY,
            nonScaling: true,
          })
        : undefined,
      originX: 'left' as const,
      originY: 'top' as const,
    }
    const textNode = isCurved
      ? new FabricText(item.text.replace(/\n/g, ' '), {
          ...commonOpts,
          path: buildCurvedTextPath(Math.max(40, item.width), item.effectCurve ?? 0),
          pathSide: 'left',
        })
      : new Textbox(item.text, {
          ...commonOpts,
          width: Math.max(8, item.width),
        })
    staticCanvas.add(textNode)
  })

  staticCanvas.renderAll()
  if (format === 'svg') {
    const pngUrl = staticCanvas.toDataURL({
      format: 'png',
      quality: 1,
      multiplier: 1,
    })
    staticCanvas.dispose()
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${image.width}" height="${image.height}" viewBox="0 0 ${image.width} ${image.height}"><image href="${pngUrl}" width="${image.width}" height="${image.height}" /></svg>`
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  }
  const dataUrl = staticCanvas.toDataURL({
    format,
    quality,
    multiplier: 1,
  })
  staticCanvas.dispose()
  return dataUrl
}
