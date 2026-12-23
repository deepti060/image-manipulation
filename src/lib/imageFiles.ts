import type { ImageState } from '@/types/editor'

export const SUPPORTED_IMAGE_EXTENSIONS = [
  'png',
  'jpg',
  'jpeg',
  'jpe',
  'jfif',
  'pjpeg',
  'pjp',
  'webp',
  'gif',
  'svg',
  'svgz',
  'bmp',
  'dib',
  'avif',
  'avifs',
  'apng',
  'ico',
  'cur',
  'tif',
  'tiff',
  'heic',
  'heif',
  'jxl',
] as const

const EXTENSION_MIME_MAP: Record<string, string> = {
  png: 'image/png',
  apng: 'image/apng',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  jpe: 'image/jpeg',
  jfif: 'image/jpeg',
  pjpeg: 'image/jpeg',
  pjp: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  svgz: 'image/svg+xml',
  bmp: 'image/bmp',
  dib: 'image/bmp',
  avif: 'image/avif',
  avifs: 'image/avif',
  ico: 'image/x-icon',
  cur: 'image/x-icon',
  tif: 'image/tiff',
  tiff: 'image/tiff',
  heic: 'image/heic',
  heif: 'image/heif',
  jxl: 'image/jxl',
}

export const IMAGE_FILE_ACCEPT =
  'image/*,.png,.jpg,.jpeg,.jpe,.jfif,.pjpeg,.pjp,.webp,.gif,.svg,.svgz,.bmp,.dib,.avif,.avifs,.apng,.ico,.cur,.tif,.tiff,.heic,.heif,.jxl'

export const SUPPORTED_FORMATS_LABEL =
  'PNG, JPG, JPEG, SVG, WEBP, GIF, BMP, AVIF, ICO, TIFF, HEIC'

export function isSupportedImageFile(file: File): boolean {
  if (file.type && file.type.toLowerCase().startsWith('image/')) return true
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  return (SUPPORTED_IMAGE_EXTENSIONS as readonly string[]).includes(ext)
}

function getFileExtension(name: string): string {
  return name.split('.').pop()?.toLowerCase() ?? ''
}

function isSvgFile(file: File): boolean {
  const mime = file.type.toLowerCase()
  const ext = getFileExtension(file.name)
  return mime === 'image/svg+xml' || ext === 'svg'
}

function parseSvgLength(raw: string | null): number | null {
  if (!raw) return null
  const trimmed = raw.trim().toLowerCase()
  if (!trimmed || trimmed.endsWith('%')) return null
  const match = /^([+-]?\d*\.?\d+)(px|pt|pc|cm|mm|in)?$/.exec(trimmed)
  if (!match) return null
  const val = Number(match[1])
  if (!Number.isFinite(val) || val <= 0) return null
  switch (match[2]) {
    case 'pt':
      return val * (96 / 72)
    case 'pc':
      return val * 16
    case 'cm':
      return val * (96 / 2.54)
    case 'mm':
      return val * (96 / 25.4)
    case 'in':
      return val * 96
    default:
      return val
  }
}

function normalizeSvgMarkup(rawSvg: string): string | null {
  try {
    const parser = new DOMParser()
    const doc = parser.parseFromString(rawSvg, 'image/svg+xml')
    if (doc.querySelector('parsererror')) return null
    const svg = doc.documentElement
    if (!svg || svg.tagName.toLowerCase() !== 'svg') return null

    if (!svg.getAttribute('xmlns')) {
      svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    }

    const viewBoxAttr = svg.getAttribute('viewBox')
    let vbW: number | null = null
    let vbH: number | null = null
    if (viewBoxAttr) {
      const parts = viewBoxAttr
        .trim()
        .split(/[\s,]+/)
        .map(Number)
      if (parts.length === 4 && parts.every(Number.isFinite) && parts[2] > 0 && parts[3] > 0) {
        vbW = parts[2]
        vbH = parts[3]
      }
    }

    let w = parseSvgLength(svg.getAttribute('width'))
    let h = parseSvgLength(svg.getAttribute('height'))

    if (!w || !h) {
      if (vbW && vbH) {
        if (w && !h) h = (w * vbH) / vbW
        else if (h && !w) w = (h * vbW) / vbH
        else {
          w = vbW
          h = vbH
        }
      } else {
        w = w ?? 800
        h = h ?? 800
      }
    }

    if (!viewBoxAttr) {
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`)
    }

    // Scale very small vector SVGs (e.g. 24x24 icons) proportionally so they draw crisply on canvas
    const maxDim = Math.max(w, h)
    if (maxDim < 512) {
      const scale = 512 / Math.max(1, maxDim)
      w = Math.round(w * scale)
      h = Math.round(h * scale)
    } else {
      w = Math.round(w)
      h = Math.round(h)
    }

    svg.setAttribute('width', String(w))
    svg.setAttribute('height', String(h))

    const serialized = new XMLSerializer().serializeToString(svg)
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`
  } catch {
    return null
  }
}

function readRawDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(new Error('The image file could not be read.'))
    reader.readAsDataURL(file)
  })
}

export async function readFileAsDataUrl(file: File): Promise<string> {
  if (isSvgFile(file)) {
    try {
      const text = await file.text()
      const normalized = normalizeSvgMarkup(text)
      if (normalized) return normalized
    } catch {
      // Fallback to raw DataURL below
    }
  }

  const raw = await readRawDataUrl(file)
  if (!raw) return ''

  // Ensure proper image/* MIME prefix if browser/OS left it empty or octet-stream
  if (!raw.startsWith('data:image/')) {
    const ext = getFileExtension(file.name)
    const fallbackMime = EXTENSION_MIME_MAP[ext] ?? (file.type.startsWith('image/') ? file.type : '')
    if (fallbackMime) {
      const commaIdx = raw.indexOf(',')
      if (commaIdx !== -1) {
        return `data:${fallbackMime};base64${raw.slice(commaIdx)}`
      }
    }
  }

  return raw
}

export function createBlankCanvasImage(
  width: number,
  height: number,
  backgroundColor: string,
): ImageState {
  const safeW = Math.min(4096, Math.max(100, Math.round(width)))
  const safeH = Math.min(4096, Math.max(100, Math.round(height)))
  const canvas = document.createElement('canvas')
  canvas.width = safeW
  canvas.height = safeH
  const ctx = canvas.getContext('2d')
  if (ctx && backgroundColor !== 'transparent') {
    ctx.fillStyle = backgroundColor
    ctx.fillRect(0, 0, safeW, safeH)
  }
  return {
    src: canvas.toDataURL('image/png'),
    width: safeW,
    height: safeH,
  }
}
