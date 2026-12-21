import type { ImageState } from '@/types/editor'

export const SUPPORTED_IMAGE_EXTENSIONS = [
  'png',
  'jpg',
  'jpeg',
  'jfif',
  'webp',
  'gif',
  'svg',
  'bmp',
  'avif',
  'ico',
  'tif',
  'tiff',
  'heic',
  'heif',
] as const

export const IMAGE_FILE_ACCEPT =
  'image/*,.png,.jpg,.jpeg,.jfif,.webp,.gif,.svg,.bmp,.avif,.ico,.tif,.tiff,.heic,.heif'

export const SUPPORTED_FORMATS_LABEL = 'PNG, JPG, JPEG, WEBP, SVG, GIF, BMP, AVIF'

export function isSupportedImageFile(file: File): boolean {
  if (file.type && file.type.toLowerCase().startsWith('image/')) return true
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  return (SUPPORTED_IMAGE_EXTENSIONS as readonly string[]).includes(ext)
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(new Error('The image file could not be read.'))
    reader.readAsDataURL(file)
  })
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

export type BlankTemplatePreset = {
  id: string
  label: string
  sizeLabel: string
  width: number
  height: number
}

export const BLANK_TEMPLATE_PRESETS: BlankTemplatePreset[] = [
  { id: 'square', label: 'Square Post', sizeLabel: '1080 × 1080', width: 1080, height: 1080 },
  { id: 'landscape', label: 'Banner 16:9', sizeLabel: '1280 × 720', width: 1280, height: 720 },
  { id: 'story', label: 'Story 9:16', sizeLabel: '1080 × 1920', width: 1080, height: 1920 },
  { id: 'portrait', label: 'Portrait 3:4', sizeLabel: '960 × 1280', width: 960, height: 1280 },
  { id: 'classic', label: 'Classic 4:3', sizeLabel: '1280 × 960', width: 1280, height: 960 },
  { id: 'youtube', label: 'Cover 1200×628', sizeLabel: '1200 × 628', width: 1200, height: 628 },
]
