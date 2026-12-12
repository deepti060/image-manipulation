import type { FrameCategoryId, FrameSettings, FrameStyleId } from '@/types/editor'

export type FrameGroupSection = 'Classic' | 'Stylish'

export type FrameOption = {
  id: FrameStyleId
  label: string
  category: FrameCategoryId
  defaultColor?: string
  accentColor?: string
  previewKind:
    | 'solid'
    | 'rounded'
    | 'oval'
    | 'dashed'
    | 'double'
    | 'corners'
    | 'ornate'
    | 'shadow'
    | 'polaroid'
    | 'film'
    | 'wood'
    | 'bevel'
    | 'scallop'
    | 'dots'
    | 'hearts'
    | 'checker'
    | 'gradient'
    | 'stripe'
}

export type FrameCategoryGroup = {
  id: FrameCategoryId
  label: string
  section: FrameGroupSection
  options: FrameOption[]
}

export const FRAME_CATEGORIES: FrameCategoryGroup[] = [
  // Classic
  {
    id: 'simple',
    label: 'Simple',
    section: 'Classic',
    options: [
      { id: 'simple-thin', label: 'Thin Mat', category: 'simple', defaultColor: '#ffffff', previewKind: 'solid' },
      { id: 'solid', label: 'Classic Mat', category: 'simple', defaultColor: '#ffffff', previewKind: 'solid' },
      { id: 'simple-wide', label: 'Wide Gallery', category: 'simple', defaultColor: '#f8fafc', previewKind: 'solid' },
      { id: 'rounded-mat', label: 'Rounded', category: 'simple', defaultColor: '#ffffff', previewKind: 'rounded' },
      { id: 'simple-inset', label: 'Inset Line', category: 'simple', defaultColor: '#f1f5f9', previewKind: 'double' },
      { id: 'simple-oval', label: 'Oval Mat', category: 'simple', defaultColor: '#ffffff', previewKind: 'oval' },
    ],
  },
  {
    id: 'borders',
    label: 'Borders',
    section: 'Classic',
    options: [
      { id: 'corners', label: 'Corners', category: 'borders', defaultColor: '#ffffff', previewKind: 'corners' },
      { id: 'borders-solid', label: 'Clean Border', category: 'borders', defaultColor: '#0f172a', previewKind: 'solid' },
      { id: 'dashed', label: 'Dashed', category: 'borders', defaultColor: '#0f172a', previewKind: 'dashed' },
      { id: 'double', label: 'Double', category: 'borders', defaultColor: '#1e293b', previewKind: 'double' },
      { id: 'ornate', label: 'Classic', category: 'borders', defaultColor: '#1e293b', previewKind: 'ornate' },
      { id: 'borders-stitched', label: 'Stitched', category: 'borders', defaultColor: '#f8fafc', previewKind: 'dashed' },
    ],
  },
  {
    id: 'shadow',
    label: 'Shadow',
    section: 'Classic',
    options: [
      { id: 'shadow', label: 'Soft Drop', category: 'shadow', defaultColor: '#f8fafc', previewKind: 'shadow' },
      { id: 'shadow-deep', label: 'Deep Float', category: 'shadow', defaultColor: '#e2e8f0', previewKind: 'shadow' },
      { id: 'shadow-dark', label: 'Dark Mat', category: 'shadow', defaultColor: '#1e293b', previewKind: 'shadow' },
      { id: 'shadow-offset', label: 'Offset Card', category: 'shadow', defaultColor: '#ffffff', previewKind: 'shadow' },
      { id: 'shadow-rounded', label: 'Rounded Float', category: 'shadow', defaultColor: '#f1f5f9', previewKind: 'rounded' },
      { id: 'shadow-warm', label: 'Warm Glow', category: 'shadow', defaultColor: '#fef3c7', previewKind: 'shadow' },
    ],
  },
  {
    id: 'polaroid',
    label: 'Polaroid',
    section: 'Classic',
    options: [
      { id: 'polaroid', label: 'Classic', category: 'polaroid', defaultColor: '#ffffff', accentColor: '#d1d5db', previewKind: 'polaroid' },
      { id: 'polaroid-cream', label: 'Vintage Cream', category: 'polaroid', defaultColor: '#fef3c7', accentColor: '#e5d3a7', previewKind: 'polaroid' },
      { id: 'polaroid-dark', label: 'Black Instant', category: 'polaroid', defaultColor: '#18181b', accentColor: '#3f3f46', previewKind: 'polaroid' },
      { id: 'polaroid-wide', label: 'Wide Film', category: 'polaroid', defaultColor: '#f8fafc', accentColor: '#cbd5e1', previewKind: 'polaroid' },
      { id: 'polaroid-blush', label: 'Blush', category: 'polaroid', defaultColor: '#fce7f3', accentColor: '#fbcfe8', previewKind: 'polaroid' },
      { id: 'polaroid-mint', label: 'Mint', category: 'polaroid', defaultColor: '#22c55e', accentColor: '#d1d5db', previewKind: 'polaroid' },
    ],
  },
  {
    id: 'film-edge',
    label: 'Film Edge',
    section: 'Classic',
    options: [
      { id: 'film', label: '35mm Strip', category: 'film-edge', defaultColor: '#f8fafc', previewKind: 'film' },
      { id: 'film-vertical', label: 'Vertical Reel', category: 'film-edge', defaultColor: '#e2e8f0', previewKind: 'film' },
      { id: 'film-vintage', label: 'Amber Negative', category: 'film-edge', defaultColor: '#fde68a', previewKind: 'film' },
      { id: 'film-cinema', label: 'Cinema Matte', category: 'film-edge', defaultColor: '#94a3b8', previewKind: 'film' },
      { id: 'film-contact', label: 'Contact Sheet', category: 'film-edge', defaultColor: '#cbd5e1', previewKind: 'film' },
      { id: 'film-darkroom', label: 'Darkroom', category: 'film-edge', defaultColor: '#475569', previewKind: 'film' },
    ],
  },
  {
    id: 'wooden',
    label: 'Wooden',
    section: 'Classic',
    options: [
      { id: 'wood-oak', label: 'Natural Oak', category: 'wooden', defaultColor: '#b47d49', accentColor: '#7c4d24', previewKind: 'wood' },
      { id: 'wood-walnut', label: 'Dark Walnut', category: 'wooden', defaultColor: '#5c3a21', accentColor: '#362011', previewKind: 'wood' },
      { id: 'wood-cedar', label: 'Warm Cedar', category: 'wooden', defaultColor: '#a14f2b', accentColor: '#692d14', previewKind: 'wood' },
      { id: 'wood-whitewash', label: 'Whitewash', category: 'wooden', defaultColor: '#d6cbb8', accentColor: '#a69882', previewKind: 'wood' },
      { id: 'wood-mahogany', label: 'Mahogany', category: 'wooden', defaultColor: '#722f24', accentColor: '#431610', previewKind: 'wood' },
      { id: 'wood-bamboo', label: 'Bamboo', category: 'wooden', defaultColor: '#c9a65b', accentColor: '#967633', previewKind: 'wood' },
    ],
  },

  // Stylish
  {
    id: 'scenes',
    label: 'Scenes',
    section: 'Stylish',
    options: [
      { id: 'scene-museum', label: 'Museum Wall', category: 'scenes', defaultColor: '#e2e8f0', previewKind: 'bevel' },
      { id: 'scene-sunlit', label: 'Sunlit Mat', category: 'scenes', defaultColor: '#fef3c7', previewKind: 'shadow' },
      { id: 'scene-studio', label: 'Dark Studio', category: 'scenes', defaultColor: '#0f172a', previewKind: 'shadow' },
      { id: 'scene-linen', label: 'Warm Linen', category: 'scenes', defaultColor: '#f5f0e6', previewKind: 'double' },
      { id: 'scene-gallery', label: 'Gallery Crisp', category: 'scenes', defaultColor: '#ffffff', previewKind: 'bevel' },
      { id: 'scene-twilight', label: 'Twilight', category: 'scenes', defaultColor: '#1e1b4b', previewKind: 'bevel' },
    ],
  },
  {
    id: 'classy',
    label: 'Classy',
    section: 'Stylish',
    options: [
      { id: 'classy-gold', label: 'Gold Foil', category: 'classy', defaultColor: '#1c1917', accentColor: '#d4af37', previewKind: 'bevel' },
      { id: 'classy-champagne', label: 'Champagne', category: 'classy', defaultColor: '#f5ebd6', accentColor: '#b08d57', previewKind: 'double' },
      { id: 'classy-deco', label: 'Art Deco', category: 'classy', defaultColor: '#0f172a', accentColor: '#eab308', previewKind: 'ornate' },
      { id: 'classy-silver', label: 'Silver Bevel', category: 'classy', defaultColor: '#334155', accentColor: '#cbd5e1', previewKind: 'bevel' },
      { id: 'classy-bronze', label: 'Bronze', category: 'classy', defaultColor: '#292524', accentColor: '#cd7f32', previewKind: 'double' },
      { id: 'classy-ivory', label: 'Ivory Luxe', category: 'classy', defaultColor: '#fffbeb', accentColor: '#b45309', previewKind: 'ornate' },
    ],
  },
  {
    id: 'cute',
    label: 'Cute',
    section: 'Stylish',
    options: [
      { id: 'cute-lace', label: 'Lace Edge', category: 'cute', defaultColor: '#ffffff', accentColor: '#fda4af', previewKind: 'scallop' },
      { id: 'cute-polka-pink', label: 'Polka Pink', category: 'cute', defaultColor: '#ec4899', accentColor: '#ffffff', previewKind: 'dots' },
      { id: 'cute-dots-rose', label: 'Rose Dots', category: 'cute', defaultColor: '#f43f5e', accentColor: '#ffe4e6', previewKind: 'dots' },
      { id: 'cute-cloud', label: 'Wavy Cloud', category: 'cute', defaultColor: '#ffffff', accentColor: '#f43f5e', previewKind: 'scallop' },
      { id: 'cute-pastel', label: 'Pastel Candy', category: 'cute', defaultColor: '#fbcfe8', accentColor: '#ffffff', previewKind: 'dots' },
      { id: 'cute-lavender', label: 'Lavender Lace', category: 'cute', defaultColor: '#ddd6fe', accentColor: '#7c3aed', previewKind: 'scallop' },
      { id: 'cute-hearts', label: 'Sweet Hearts', category: 'cute', defaultColor: '#fb7185', accentColor: '#ffffff', previewKind: 'hearts' },
      { id: 'cute-scallop-mint', label: 'Mint Scallop', category: 'cute', defaultColor: '#a7f3d0', accentColor: '#059669', previewKind: 'scallop' },
    ],
  },
  {
    id: 'funky',
    label: 'Funky',
    section: 'Stylish',
    options: [
      { id: 'funky-neon', label: 'Neon Pop', category: 'funky', defaultColor: '#ec4899', accentColor: '#06b6d4', previewKind: 'gradient' },
      { id: 'funky-checker', label: 'Checkerboard', category: 'funky', defaultColor: '#0f172a', accentColor: '#ffffff', previewKind: 'checker' },
      { id: 'funky-stripe', label: 'Retro Stripe', category: 'funky', defaultColor: '#f97316', accentColor: '#fde047', previewKind: 'stripe' },
      { id: 'funky-pop-dots', label: 'Comic Dots', category: 'funky', defaultColor: '#eab308', accentColor: '#0f172a', previewKind: 'dots' },
      { id: 'funky-sunset', label: 'Sunset Grad', category: 'funky', defaultColor: '#f43f5e', accentColor: '#f59e0b', previewKind: 'gradient' },
      { id: 'funky-cyber', label: 'Cyber Grid', category: 'funky', defaultColor: '#312e81', accentColor: '#22d3ee', previewKind: 'checker' },
    ],
  },
]

export const FRAME_OPTIONS: FrameOption[] = FRAME_CATEGORIES.flatMap((c) => c.options)

export function getFrameOption(id: FrameStyleId): FrameOption | null {
  if (id === 'none') return null
  return FRAME_OPTIONS.find((o) => o.id === id) ?? null
}

export function hasActiveFrame(frame: FrameSettings): boolean {
  return frame.style !== 'none'
}

function getContrastingLineColor(hex: string): string {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return '#1e293b'
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  const lum = 0.299 * r + 0.587 * g + 0.114 * b
  return lum > 150 ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255, 255, 255, 0.84)'
}

function drawScallopedMask(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  bumpR: number,
) {
  ctx.beginPath()
  const step = Math.max(8, bumpR * 1.65)
  const countX = Math.max(4, Math.round(w / step))
  const countY = Math.max(4, Math.round(h / step))
  const dx = w / countX
  const dy = h / countY

  ctx.moveTo(x, y)
  for (let i = 0; i < countX; i++) {
    const cx = x + (i + 0.5) * dx
    ctx.quadraticCurveTo(cx, y + bumpR * 0.9, x + (i + 1) * dx, y)
  }
  for (let i = 0; i < countY; i++) {
    const cy = y + (i + 0.5) * dy
    ctx.quadraticCurveTo(x + w - bumpR * 0.9, cy, x + w, y + (i + 1) * dy)
  }
  for (let i = countX - 1; i >= 0; i--) {
    const cx = x + (i + 0.5) * dx
    ctx.quadraticCurveTo(cx, y + h - bumpR * 0.9, x + i * dx, y + h)
  }
  for (let i = countY - 1; i >= 0; i--) {
    const cy = y + (i + 0.5) * dy
    ctx.quadraticCurveTo(x + bumpR * 0.9, cy, x, y + i * dy)
  }
  ctx.closePath()
}

function drawPolkaOrHeartPattern(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  dotColor: string,
  spacing: number,
  radius: number,
  isHeart: boolean,
) {
  ctx.save()
  ctx.fillStyle = dotColor
  for (let y = spacing * 0.5; y < h; y += spacing) {
    const rowShift = Math.floor(y / spacing) % 2 === 0 ? 0 : spacing * 0.5
    for (let x = spacing * 0.5 + rowShift; x < w; x += spacing) {
      if (isHeart) {
        const s = radius * 1.35
        ctx.beginPath()
        ctx.moveTo(x, y + s * 0.7)
        ctx.bezierCurveTo(x - s, y, x - s, y - s * 0.8, x, y - s * 0.25)
        ctx.bezierCurveTo(x + s, y - s * 0.8, x + s, y, x, y + s * 0.7)
        ctx.fill()
      } else {
        ctx.beginPath()
        ctx.arc(x, y, radius, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  ctx.restore()
}

/**
 * Renders the selected border/frame style onto a target Canvas.
 */
export function applyFrameToCanvas(
  sourceCanvas: HTMLCanvasElement,
  frame: FrameSettings,
): HTMLCanvasElement {
  if (frame.style === 'none') return sourceCanvas

  const w = sourceCanvas.width
  const h = sourceCanvas.height
  const minDim = Math.min(w, h)
  const baseT = Math.max(4, Math.round((frame.thickness / 100) * minDim))
  const opt = getFrameOption(frame.style)
  const lineW = Math.max(1.5, Math.round(minDim * 0.005))
  const contrastLine = getContrastingLineColor(frame.color)
  const accent = opt?.accentColor ?? contrastLine

  const out = document.createElement('canvas')
  out.width = w
  out.height = h
  const ctx = out.getContext('2d')
  if (!ctx) return sourceCanvas

  const style = frame.style

  // Simple variants
  if (style === 'simple-thin' || style === 'solid' || style === 'simple-wide' || style === 'borders-solid') {
    const mult = style === 'simple-thin' ? 0.55 : style === 'simple-wide' ? 1.55 : 1
    const t = Math.max(3, Math.round(baseT * mult))
    ctx.fillStyle = frame.color
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(sourceCanvas, t, t, Math.max(1, w - t * 2), Math.max(1, h - t * 2))
    return out
  }

  if (style === 'rounded-mat' || style === 'shadow-rounded') {
    const pad = Math.max(6, baseT)
    const iw = Math.max(1, w - pad * 2)
    const ih = Math.max(1, h - pad * 2)
    const r = Math.min(iw / 2, ih / 2, (Math.min(iw, ih) * frame.cornerRadius) / 100)
    ctx.fillStyle = frame.color
    ctx.fillRect(0, 0, w, h)
    if (style === 'shadow-rounded') {
      ctx.save()
      ctx.shadowColor = 'rgba(0,0,0,0.32)'
      ctx.shadowBlur = Math.max(8, pad * 0.85)
      ctx.shadowOffsetY = Math.max(3, pad * 0.3)
      ctx.fillStyle = '#000'
      ctx.beginPath()
      ctx.roundRect(pad, pad, iw, ih, r)
      ctx.fill()
      ctx.restore()
    }
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(pad, pad, iw, ih, r)
    ctx.clip()
    ctx.drawImage(sourceCanvas, pad, pad, iw, ih)
    ctx.restore()
    return out
  }

  if (style === 'simple-oval') {
    const pad = Math.max(6, baseT)
    ctx.fillStyle = frame.color
    ctx.fillRect(0, 0, w, h)
    ctx.save()
    ctx.beginPath()
    ctx.ellipse(w / 2, h / 2, Math.max(1, (w - pad * 2) / 2), Math.max(1, (h - pad * 2) / 2), 0, 0, Math.PI * 2)
    ctx.clip()
    ctx.drawImage(sourceCanvas, 0, 0, w, h)
    ctx.restore()
    return out
  }

  // Borders variants
  if (style === 'dashed' || style === 'borders-stitched') {
    ctx.fillStyle = frame.color
    ctx.fillRect(0, 0, w, h)
    const inset = Math.max(4, Math.round(baseT * 0.8))
    ctx.drawImage(sourceCanvas, inset, inset, Math.max(1, w - inset * 2), Math.max(1, h - inset * 2))
    ctx.save()
    ctx.strokeStyle = contrastLine
    ctx.lineWidth = lineW * 1.4
    ctx.setLineDash(style === 'borders-stitched' ? [lineW * 3, lineW * 2.5] : [lineW * 5, lineW * 3.5])
    ctx.strokeRect(inset * 0.5, inset * 0.5, w - inset, h - inset)
    ctx.restore()
    return out
  }

  if (style === 'double' || style === 'simple-inset' || style === 'scene-linen' || style === 'classy-champagne' || style === 'classy-bronze') {
    ctx.fillStyle = frame.color
    ctx.fillRect(0, 0, w, h)
    const pad = Math.max(6, Math.round(baseT * 1.1))
    ctx.drawImage(sourceCanvas, pad, pad, Math.max(1, w - pad * 2), Math.max(1, h - pad * 2))
    ctx.save()
    ctx.strokeStyle = style === 'simple-inset' ? contrastLine : accent
    ctx.lineWidth = lineW
    const m1 = Math.max(2, pad * 0.34)
    const m2 = Math.max(4, pad * 0.7)
    if (style !== 'simple-inset') ctx.strokeRect(m1, m1, w - m1 * 2, h - m1 * 2)
    ctx.strokeRect(m2, m2, w - m2 * 2, h - m2 * 2)
    ctx.restore()
    return out
  }

  if (style === 'corners') {
    ctx.drawImage(sourceCanvas, 0, 0, w, h)
    ctx.save()
    ctx.strokeStyle = frame.color
    ctx.lineWidth = Math.max(3, Math.round(baseT * 0.45))
    ctx.lineCap = 'square'
    const margin = Math.max(6, Math.round(baseT * 0.85))
    const arm = Math.max(18, Math.round(minDim * 0.14))
    ctx.beginPath()
    ctx.moveTo(margin, margin + arm)
    ctx.lineTo(margin, margin)
    ctx.lineTo(margin + arm, margin)
    ctx.moveTo(w - margin - arm, margin)
    ctx.lineTo(w - margin, margin)
    ctx.lineTo(w - margin, margin + arm)
    ctx.moveTo(w - margin, h - margin - arm)
    ctx.lineTo(w - margin, h - margin)
    ctx.lineTo(w - margin - arm, h - margin)
    ctx.moveTo(margin + arm, h - margin)
    ctx.lineTo(margin, h - margin)
    ctx.lineTo(margin, h - margin - arm)
    ctx.stroke()
    ctx.restore()
    return out
  }

  if (style === 'ornate' || style === 'classy-deco' || style === 'classy-ivory') {
    ctx.fillStyle = frame.color
    ctx.fillRect(0, 0, w, h)
    const pad = Math.max(6, Math.round(baseT * 1.15))
    ctx.drawImage(sourceCanvas, pad, pad, Math.max(1, w - pad * 2), Math.max(1, h - pad * 2))
    ctx.save()
    ctx.strokeStyle = style === 'ornate' ? contrastLine : accent
    ctx.lineWidth = lineW
    const m1 = Math.max(3, pad * 0.3)
    const m2 = Math.max(5, pad * 0.65)
    const c = Math.max(12, Math.round(pad * 1.35))
    ctx.strokeRect(m1, m1, w - m1 * 2, h - m1 * 2)
    ctx.strokeRect(m2, m2, w - m2 * 2, h - m2 * 2)
    ctx.strokeRect(m1, m1, c, c)
    ctx.strokeRect(w - m1 - c, m1, c, c)
    ctx.strokeRect(m1, h - m1 - c, c, c)
    ctx.strokeRect(w - m1 - c, h - m1 - c, c, c)
    ctx.restore()
    return out
  }

  // Shadow & Scene Mats
  if (style.startsWith('shadow') || style === 'scene-sunlit' || style === 'scene-studio') {
    ctx.fillStyle = frame.color
    ctx.fillRect(0, 0, w, h)
    const mult = style === 'shadow-deep' ? 1.7 : 1.35
    const pad = Math.max(8, Math.round(baseT * mult))
    const iw = Math.max(1, w - pad * 2)
    const ih = Math.max(1, h - pad * 2)
    ctx.save()
    ctx.shadowColor = style === 'scene-sunlit' ? 'rgba(180, 83, 9, 0.3)' : 'rgba(0, 0, 0, 0.42)'
    ctx.shadowBlur = Math.max(10, Math.round(pad * (style === 'shadow-deep' ? 1.1 : 0.8)))
    ctx.shadowOffsetX = style === 'shadow-offset' ? Math.round(pad * 0.35) : 0
    ctx.shadowOffsetY = Math.max(3, Math.round(pad * 0.35))
    ctx.fillStyle = '#000'
    ctx.fillRect(pad, pad, iw, ih)
    ctx.restore()
    ctx.drawImage(sourceCanvas, pad, pad, iw, ih)
    return out
  }

  // Polaroid variants (Outer Size, Inner Size, Corner Radius, Caption Size, Outer & Inner Color)
  if (style.startsWith('polaroid')) {
    ctx.fillStyle = frame.color
    ctx.fillRect(0, 0, w, h)

    const outerPx = Math.round((Math.max(0, frame.outerSize) / 100) * minDim * 0.14)
    const innerPx = Math.round((Math.max(0, frame.innerSize) / 100) * minDim * 0.045)
    const captionPx = Math.round((Math.max(0, frame.captionSize) / 160) * minDim * 0.12)

    const matLeft = Math.min(outerPx, Math.floor(w * 0.35))
    const matTop = Math.min(outerPx, Math.floor(h * 0.3))
    const matRight = matLeft
    const matBottom = Math.min(outerPx + captionPx, Math.floor(h * 0.52))

    const matW = Math.max(1, w - matLeft - matRight)
    const matH = Math.max(1, h - matTop - matBottom)

    const safeInner = Math.min(innerPx, Math.floor(matW * 0.25), Math.floor(matH * 0.25))
    const photoX = matLeft + safeInner
    const photoY = matTop + safeInner
    const photoW = Math.max(1, matW - safeInner * 2)
    const photoH = Math.max(1, matH - safeInner * 2)
    const photoRadius = Math.min(
      photoW / 2,
      photoH / 2,
      (Math.min(photoW, photoH) * Math.max(0, frame.polaroidRadius)) / 200,
    )

    // Draw inner border mat behind the photo cutout
    if (safeInner > 0) {
      ctx.save()
      ctx.fillStyle = frame.innerColor
      if (photoRadius > 0) {
        ctx.beginPath()
        ctx.roundRect(matLeft, matTop, matW, matH, photoRadius + safeInner * 0.35)
        ctx.fill()
      } else {
        ctx.fillRect(matLeft, matTop, matW, matH)
      }
      ctx.restore()
    }

    // Draw photo clipped to Corner Radius
    ctx.save()
    ctx.beginPath()
    if (photoRadius > 0) {
      ctx.roundRect(photoX, photoY, photoW, photoH, photoRadius)
    } else {
      ctx.rect(photoX, photoY, photoW, photoH)
    }
    ctx.clip()
    ctx.drawImage(sourceCanvas, photoX, photoY, photoW, photoH)
    ctx.restore()

    // Subtle hairline separator if inner border is 0 so light frames stay defined
    if (safeInner === 0) {
      ctx.save()
      ctx.strokeStyle = contrastLine
      ctx.globalAlpha = 0.2
      ctx.lineWidth = Math.max(1, lineW * 0.8)
      if (photoRadius > 0) {
        ctx.beginPath()
        ctx.roundRect(photoX, photoY, photoW, photoH, photoRadius)
        ctx.stroke()
      } else {
        ctx.strokeRect(photoX, photoY, photoW, photoH)
      }
      ctx.restore()
    }
    return out
  }

  // Film Edge variants
  if (style.startsWith('film')) {
    const isVert = style === 'film-vertical' || style === 'film-contact'
    ctx.fillStyle = style === 'film-vintage' ? '#2c1810' : '#111216'
    ctx.fillRect(0, 0, w, h)
    const strip = Math.max(12, Math.round(baseT * 1.45))
    const minor = Math.max(4, Math.round(baseT * 0.35))
    if (isVert) {
      ctx.drawImage(sourceCanvas, strip, minor, Math.max(1, w - strip * 2), Math.max(1, h - minor * 2))
    } else {
      ctx.drawImage(sourceCanvas, minor, strip, Math.max(1, w - minor * 2), Math.max(1, h - strip * 2))
    }

    ctx.save()
    ctx.fillStyle = frame.color === '#0f172a' ? '#e2e8f0' : frame.color
    const holeLong = Math.max(6, Math.round(strip * 0.42))
    const holeShort = Math.max(4, Math.round(strip * 0.48))
    const step = Math.max(12, Math.round(holeLong * 2.05))
    if (isVert) {
      const lx = Math.round((strip - holeShort) / 2)
      const rx = w - strip + lx
      for (let y = minor + 4; y + holeLong <= h - minor; y += step) {
        ctx.beginPath()
        ctx.roundRect(lx, y, holeShort, holeLong, Math.max(1, holeShort * 0.18))
        ctx.roundRect(rx, y, holeShort, holeLong, Math.max(1, holeShort * 0.18))
        ctx.fill()
      }
    } else {
      const ty = Math.round((strip - holeShort) / 2)
      const by = h - strip + ty
      for (let x = minor + 4; x + holeLong <= w - minor; x += step) {
        ctx.beginPath()
        ctx.roundRect(x, ty, holeLong, holeShort, Math.max(1, holeLong * 0.18))
        ctx.roundRect(x, by, holeLong, holeShort, Math.max(1, holeLong * 0.18))
        ctx.fill()
      }
    }
    ctx.restore()
    return out
  }

  // Wooden frames
  if (style.startsWith('wood-')) {
    const pad = Math.max(8, Math.round(baseT * 1.35))
    ctx.fillStyle = frame.color
    ctx.fillRect(0, 0, w, h)
    // Procedural wood grain strokes
    ctx.save()
    ctx.strokeStyle = accent
    ctx.globalAlpha = 0.25
    ctx.lineWidth = Math.max(1, lineW * 0.9)
    const grainStep = Math.max(4, Math.round(pad * 0.16))
    for (let y = 2; y < h; y += grainStep) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.bezierCurveTo(w * 0.33, y + (y % 3 === 0 ? 3 : -2), w * 0.66, y - 2, w, y + 1)
      ctx.stroke()
    }
    // Miter corner lines & inner bevel
    ctx.globalAlpha = 0.45
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(pad, pad)
    ctx.moveTo(w, 0)
    ctx.lineTo(w - pad, pad)
    ctx.moveTo(0, h)
    ctx.lineTo(pad, h - pad)
    ctx.moveTo(w, h)
    ctx.lineTo(w - pad, h - pad)
    ctx.stroke()
    ctx.restore()

    ctx.drawImage(sourceCanvas, pad, pad, Math.max(1, w - pad * 2), Math.max(1, h - pad * 2))
    ctx.save()
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'
    ctx.lineWidth = Math.max(1.5, lineW)
    ctx.strokeRect(pad, pad, Math.max(1, w - pad * 2), Math.max(1, h - pad * 2))
    ctx.restore()
    return out
  }

  // Classy & Museum Bevel frames
  if (style.startsWith('classy-') || style === 'scene-museum' || style === 'scene-gallery' || style === 'scene-twilight') {
    const pad = Math.max(8, Math.round(baseT * 1.25))
    ctx.fillStyle = frame.color
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(sourceCanvas, pad, pad, Math.max(1, w - pad * 2), Math.max(1, h - pad * 2))
    ctx.save()
    ctx.strokeStyle = accent
    ctx.lineWidth = Math.max(2, lineW * 1.3)
    ctx.strokeRect(pad * 0.45, pad * 0.45, w - pad * 0.9, h - pad * 0.9)
    ctx.lineWidth = Math.max(1, lineW * 0.9)
    ctx.strokeRect(pad, pad, Math.max(1, w - pad * 2), Math.max(1, h - pad * 2))
    ctx.restore()
    return out
  }

  // Cute Scallop / Dots / Hearts
  if (style.startsWith('cute-')) {
    const pad = Math.max(8, Math.round(baseT * 1.25))
    const iw = Math.max(1, w - pad * 2)
    const ih = Math.max(1, h - pad * 2)
    ctx.fillStyle = frame.color
    ctx.fillRect(0, 0, w, h)

    if (opt?.previewKind === 'dots' || opt?.previewKind === 'hearts') {
      drawPolkaOrHeartPattern(
        ctx,
        w,
        h,
        accent,
        Math.max(14, Math.round(pad * 0.65)),
        Math.max(3, Math.round(pad * 0.14)),
        opt.previewKind === 'hearts',
      )
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(pad, pad, iw, ih, Math.max(4, pad * 0.25))
      ctx.clip()
      ctx.drawImage(sourceCanvas, pad, pad, iw, ih)
      ctx.restore()
      ctx.save()
      ctx.strokeStyle = accent
      ctx.lineWidth = Math.max(2, lineW * 1.2)
      ctx.beginPath()
      ctx.roundRect(pad, pad, iw, ih, Math.max(4, pad * 0.25))
      ctx.stroke()
      ctx.restore()
    } else {
      // Scalloped lace cutout
      const bump = Math.max(6, Math.round(pad * 0.42))
      ctx.save()
      drawScallopedMask(ctx, pad, pad, iw, ih, bump)
      ctx.clip()
      ctx.drawImage(sourceCanvas, pad, pad, iw, ih)
      ctx.restore()
      ctx.save()
      ctx.strokeStyle = accent
      ctx.lineWidth = Math.max(2, lineW * 1.1)
      drawScallopedMask(ctx, pad, pad, iw, ih, bump)
      ctx.stroke()
      ctx.restore()
    }
    return out
  }

  // Funky styles
  if (style.startsWith('funky-')) {
    const pad = Math.max(8, Math.round(baseT * 1.2))
    const iw = Math.max(1, w - pad * 2)
    const ih = Math.max(1, h - pad * 2)

    if (opt?.previewKind === 'gradient') {
      const grad = ctx.createLinearGradient(0, 0, w, h)
      grad.addColorStop(0, frame.color)
      grad.addColorStop(1, accent)
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, w, h)
    } else if (opt?.previewKind === 'checker') {
      ctx.fillStyle = frame.color
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = accent
      const cell = Math.max(8, Math.round(pad * 0.5))
      for (let y = 0; y < h; y += cell) {
        for (let x = 0; x < w; x += cell) {
          if (((Math.floor(x / cell) + Math.floor(y / cell)) & 1) === 0) {
            ctx.fillRect(x, y, cell, cell)
          }
        }
      }
    } else if (opt?.previewKind === 'stripe') {
      ctx.fillStyle = frame.color
      ctx.fillRect(0, 0, w, h)
      ctx.save()
      ctx.strokeStyle = accent
      const sw = Math.max(6, Math.round(pad * 0.45))
      ctx.lineWidth = sw
      for (let i = -h; i < w + h; i += sw * 2.2) {
        ctx.beginPath()
        ctx.moveTo(i, 0)
        ctx.lineTo(i + h, h)
        ctx.stroke()
      }
      ctx.restore()
    } else {
      ctx.fillStyle = frame.color
      ctx.fillRect(0, 0, w, h)
      drawPolkaOrHeartPattern(
        ctx,
        w,
        h,
        accent,
        Math.max(14, Math.round(pad * 0.65)),
        Math.max(3, Math.round(pad * 0.16)),
        false,
      )
    }

    ctx.drawImage(sourceCanvas, pad, pad, iw, ih)
    ctx.save()
    ctx.strokeStyle = contrastLine
    ctx.lineWidth = Math.max(1.5, lineW)
    ctx.strokeRect(pad, pad, iw, ih)
    ctx.restore()
    return out
  }

  ctx.drawImage(sourceCanvas, 0, 0, w, h)
  return out
}
