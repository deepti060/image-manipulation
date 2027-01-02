import { roundedRectSvgPath, type CollageCellSpec } from '@/lib/collageLayouts'
import { DEFAULT_TEXT_SHADOW, type OverlayImageObject, type TextObject } from '@/types/editor'

export type StaticTemplateCategory = 'all' | 'editorial' | 'travel' | 'love' | 'retro'

export type StaticTemplateDecoration =
  | {
      kind: 'rect'
      x: number
      y: number
      width: number
      height: number
      rx?: number
      fill: string
      stroke?: string
      strokeWidth?: number
      rotation?: number
      opacity?: number
      shadow?: boolean
    }
  | {
      kind: 'path'
      d: string
      fill?: string
      stroke?: string
      strokeWidth?: number
      opacity?: number
    }
  | {
      kind: 'line'
      x1: number
      y1: number
      x2: number
      y2: number
      stroke: string
      strokeWidth: number
      opacity?: number
    }

export type StaticTemplateElement =
  | {
      kind: 'tape'
      label: string
      x: number
      y: number
      width: number
      height: number
      fill: string
      rotation?: number
      opacity?: number
    }
  | {
      kind: 'line'
      label: string
      x1: number
      y1: number
      x2: number
      y2: number
      stroke: string
      strokeWidth: number
      opacity?: number
    }

export type StaticCollageTemplate = {
  id: string
  label: string
  subtitle: string
  category: Exclude<StaticTemplateCategory, 'all'>
  aspectLabel: string
  aspectRatio: number
  width: number
  height: number
  backgroundColor: string
  /** Optional sidebar preview PNG/JPG (e.g. '/templates/1.png') used for thumbnail & default slot extraction without locking canvas backgroundColor */
  previewImageSrc?: string
  /** Flat raster background PNG/JPG drawn behind replaceable photo cells (or full poster background when cells is empty) */
  backgroundImageSrc?: string
  /** Optional transparent PNG overlay (e.g. '/templates/1-overlay.png') drawn on top of replaceable photo cells */
  overlayImageSrc?: string
  spacing: number
  margins: number
  cornerRadius: number
  /** Draw frames behind each photo cell (e.g. Polaroid or white mat) */
  cellFrameStyle?: {
    color: string
    padX: number
    padTop: number
    padBottom: number
    shadow?: boolean
  }
  cells: CollageCellSpec[]
  defaultPhotoSrcs: string[]
  decorationsBefore?: StaticTemplateDecoration[]
  decorationsAfter?: StaticTemplateDecoration[]
  /** Interactive Fabric elements (tape stickers, accent lines, etc.) that users can select, move, rotate, replace, or delete */
  elements?: StaticTemplateElement[]
  texts: Array<
    Omit<TextObject, 'id' | 'shadow' | 'opacity'> & {
      opacity?: number
      shadow?: TextObject['shadow']
    }
  >
}

function makePolygonCellSpec(
  points: Array<[number, number]>,
  zIndex?: number,
): CollageCellSpec {
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  const maxX = Math.max(...xs)
  const maxY = Math.max(...ys)
  const d =
    points
      .map(([x, y], idx) => `${idx === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`)
      .join(' ') + ' Z'
  return {
    d,
    bbox: { x: minX, y: minY, width: maxX - minX, height: maxY - minY },
    ...(zIndex !== undefined ? { zIndex } : {}),
  }
}

function makeRectCellSpec(
  x: number,
  y: number,
  w: number,
  h: number,
  zIndex?: number,
): CollageCellSpec {
  return {
    d: roundedRectSvgPath(x, y, w, h, 0),
    bbox: { x, y, width: w, height: h },
    rect: { x, y, width: w, height: h },
    ...(zIndex !== undefined ? { zIndex } : {}),
  }
}

// 8 templates with PNG sidebar previews, changeable backgroundColor, replaceable photo cells, and editable text layers
export const STATIC_COLLAGE_TEMPLATES: StaticCollageTemplate[] = [
  {
    id: 'tpl-png-travel-story',
    label: 'Travel Story',
    subtitle: 'Phone frame filmstrip • editable text',
    category: 'travel',
    aspectLabel: '3:4',
    aspectRatio: 3 / 4,
    width: 864,
    height: 1152,
    backgroundColor: '#f5f3ee',
    previewImageSrc: '/templates/1.png',
    spacing: 0,
    margins: 0,
    cornerRadius: 0,
    decorationsBefore: [
      {
        kind: 'rect',
        x: 24,
        y: 8.5,
        width: 52,
        height: 77,
        rx: 5.5,
        fill: '#18181b',
        stroke: '#3f3f46',
        strokeWidth: 0.7,
        shadow: true,
      },
      {
        kind: 'rect',
        x: 25.5,
        y: 10.5,
        width: 49,
        height: 73,
        rx: 4.2,
        fill: '#f4f4f5',
      },
      {
        kind: 'rect',
        x: 25.5,
        y: 10.5,
        width: 49,
        height: 5.6,
        fill: '#09090b',
      },
      {
        kind: 'rect',
        x: 25.5,
        y: 78.8,
        width: 49,
        height: 4.8,
        fill: '#09090b',
      },
      {
        kind: 'rect',
        x: 44,
        y: 11.7,
        width: 12,
        height: 1.4,
        rx: 0.7,
        fill: '#27272a',
      },
    ],
    cells: [
      makeRectCellSpec(26.6, 16.1, 46.8, 21.2),
      makeRectCellSpec(26.6, 39.9, 46.8, 39.6),
    ],
    defaultPhotoSrcs: [],
    texts: [
      {
        x: 172,
        y: 1018,
        width: 520,
        rotation: 0,
        text: 'TRAVEL STORY',
        fontSize: 42,
        fontFamily: 'Inter',
        fontWeight: 'bold',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'center',
        fill: '#111827',
      },
      {
        x: 232,
        y: 1072,
        width: 400,
        rotation: 0,
        text: 'Template 01',
        fontSize: 24,
        fontFamily: 'Inter',
        fontWeight: 'normal',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'center',
        fill: '#4b5563',
      },
    ],
  },
  {
    id: 'tpl-png-valentine-bw',
    label: "Valentine's Day",
    subtitle: 'Overlapping 3-photo keepsake • editable text',
    category: 'love',
    aspectLabel: '1:1',
    aspectRatio: 1,
    width: 1024,
    height: 1024,
    backgroundColor: '#f7f7f5',
    previewImageSrc: '/templates/2.png',
    spacing: 12,
    margins: 0,
    cornerRadius: 0,
    elements: [
      {
        kind: 'line',
        label: 'Accent Line H',
        x1: 3.5,
        y1: 90,
        x2: 60,
        y2: 90,
        stroke: '#94a3b8',
        strokeWidth: 0.28,
      },
      {
        kind: 'line',
        label: 'Accent Line V',
        x1: 56,
        y1: 86,
        x2: 56,
        y2: 93,
        stroke: '#94a3b8',
        strokeWidth: 0.28,
      },
      {
        kind: 'tape',
        label: 'Tape Sticker 1',
        x: 8.5,
        y: 16.2,
        width: 11.5,
        height: 3.4,
        fill: '#9ca3af',
        rotation: -35,
        opacity: 0.78,
      },
      {
        kind: 'tape',
        label: 'Tape Sticker 2',
        x: 84.5,
        y: 23.0,
        width: 11.5,
        height: 3.4,
        fill: '#9ca3af',
        rotation: 42,
        opacity: 0.78,
      },
      {
        kind: 'tape',
        label: 'Tape Sticker 3',
        x: 47.0,
        y: 44.5,
        width: 10.5,
        height: 3.2,
        fill: '#9ca3af',
        rotation: -28,
        opacity: 0.72,
      },
    ],
    cells: [
      makeRectCellSpec(3.5, 37.8, 48.0, 47.7, 0),
      makeRectCellSpec(13.1, 16.8, 28.6, 27.8, 1),
      makeRectCellSpec(58.0, 23.6, 33.1, 32.7, 0),
    ],
    defaultPhotoSrcs: [],
    texts: [
      {
        x: 565,
        y: 635,
        width: 390,
        rotation: 0,
        text: 'Happy',
        fontSize: 52,
        fontFamily: 'Caveat',
        fontWeight: 'bold',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'center',
        fill: '#0f172a',
      },
      {
        x: 540,
        y: 695,
        width: 440,
        rotation: 0,
        text: "Valentine's Day",
        fontSize: 58,
        fontFamily: 'Caveat',
        fontWeight: 'bold',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'center',
        fill: '#0f172a',
      },
      {
        x: 560,
        y: 780,
        width: 400,
        rotation: 0,
        text: 'Every moment with you',
        fontSize: 24,
        fontFamily: 'Inter',
        fontWeight: 'normal',
        fontStyle: 'italic',
        underline: false,
        textAlign: 'center',
        fill: '#475569',
      },
    ],
  },
  {
    id: 'tpl-png-happy-birthday',
    label: 'Happy Birthday',
    subtitle: 'Stacked 2-photo card • editable text',
    category: 'editorial',
    aspectLabel: '4:3',
    aspectRatio: 4 / 3,
    width: 1152,
    height: 864,
    backgroundColor: '#f8f6f2',
    previewImageSrc: '/templates/3.png',
    spacing: 0,
    margins: 0,
    cornerRadius: 0,
    cellFrameStyle: {
      color: '#ffffff',
      padX: 1.6,
      padTop: 1.6,
      padBottom: 1.6,
      shadow: true,
    },
    decorationsBefore: [
      {
        kind: 'rect',
        x: 18.2,
        y: 8.2,
        width: 63.6,
        height: 84.5,
        rx: 1.5,
        fill: '#ffffff',
        shadow: true,
      },
    ],
    cells: [
      makeRectCellSpec(20.6, 10.7, 58.8, 25.7),
      makeRectCellSpec(20.6, 37.9, 58.8, 24.0),
    ],
    defaultPhotoSrcs: [],
    texts: [
      {
        x: 245,
        y: 590,
        width: 240,
        rotation: -6,
        text: 'hey, Mia!',
        fontSize: 38,
        fontFamily: 'Inter',
        fontWeight: 'bold',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'left',
        fill: '#d92d57',
      },
      {
        x: 525,
        y: 560,
        width: 390,
        rotation: -5,
        text: 'Happy\nBirthday!',
        fontSize: 72,
        fontFamily: 'Caveat',
        fontWeight: 'bold',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'center',
        fill: '#d92d57',
      },
    ],
  },
  {
    id: 'tpl-png-our-special-day',
    label: 'Our Special Day',
    subtitle: 'Sage stitched 3-photo strip • editable text',
    category: 'love',
    aspectLabel: '3:4',
    aspectRatio: 3 / 4,
    width: 864,
    height: 1152,
    backgroundColor: '#8ebfae',
    previewImageSrc: '/templates/4.png',
    spacing: 0,
    margins: 0,
    cornerRadius: 0,
    cellFrameStyle: {
      color: '#ffffff',
      padX: 1.6,
      padTop: 1.6,
      padBottom: 2.2,
      shadow: true,
    },
    decorationsBefore: [
      {
        kind: 'rect',
        x: 16.5,
        y: 3.5,
        width: 67,
        height: 93,
        rx: 2.5,
        fill: 'transparent',
        stroke: 'rgba(15, 23, 42, 0.35)',
        strokeWidth: 0.35,
      },
      {
        kind: 'rect',
        x: 26,
        y: 11.2,
        width: 48,
        height: 6.2,
        rx: 0.8,
        fill: '#f8fafc',
        shadow: true,
      },
    ],
    elements: [
      {
        kind: 'tape',
        label: 'Tape Sticker 1',
        x: 44,
        y: 23.0,
        width: 11,
        height: 3.2,
        fill: '#e2e8f0',
        opacity: 0.85,
      },
      {
        kind: 'tape',
        label: 'Tape Sticker 2',
        x: 34,
        y: 42.5,
        width: 10,
        height: 3.0,
        fill: '#e2e8f0',
        rotation: -28,
        opacity: 0.85,
      },
    ],
    cells: [
      makeRectCellSpec(32.2, 24.9, 34.3, 15.0),
      makePolygonCellSpec([
        [32.9, 45.0],
        [66.8, 42.9],
        [68.2, 56.9],
        [34.4, 59.0],
      ]),
      makePolygonCellSpec([
        [32.6, 61.9],
        [67.0, 64.2],
        [65.7, 78.6],
        [31.0, 76.6],
      ]),
    ],
    defaultPhotoSrcs: [],
    texts: [
      {
        x: 210,
        y: 138,
        width: 444,
        rotation: 0,
        text: 'Our Special Day ♥',
        fontSize: 42,
        fontFamily: 'Caveat',
        fontWeight: 'bold',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'center',
        fill: '#0f172a',
      },
      {
        x: 262,
        y: 970,
        width: 340,
        rotation: -2,
        text: '2024.10.15',
        fontSize: 34,
        fontFamily: 'Caveat',
        fontWeight: 'bold',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'center',
        fill: '#0f172a',
      },
    ],
  },
  {
    id: 'tpl-png-travel-grid',
    label: 'Travel Memories',
    subtitle: 'Editorial 6-photo grid • editable text',
    category: 'travel',
    aspectLabel: '3:4',
    aspectRatio: 3 / 4,
    width: 864,
    height: 1152,
    backgroundColor: '#ffffff',
    previewImageSrc: '/templates/5.png',
    spacing: 0,
    margins: 0,
    cornerRadius: 0,
    cells: [
      makeRectCellSpec(5.2, 5.9, 27.3, 58.3),
      makeRectCellSpec(36.3, 5.9, 27.4, 27.5),
      makeRectCellSpec(36.3, 36.7, 27.4, 27.5),
      makeRectCellSpec(36.3, 67.3, 27.4, 27.5),
      makeRectCellSpec(67.5, 5.9, 27.3, 43.0),
      makeRectCellSpec(67.5, 52.0, 27.3, 42.8),
    ],
    defaultPhotoSrcs: [],
    texts: [
      {
        x: 42,
        y: 785,
        width: 245,
        rotation: 0,
        text: 'COLLECTION OF',
        fontSize: 18,
        fontFamily: 'Inter',
        fontWeight: 'normal',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'center',
        fill: '#334155',
      },
      {
        x: 42,
        y: 825,
        width: 245,
        rotation: 0,
        text: 'MY BEST\nTRAVEL\nMEMORIES',
        fontSize: 34,
        fontFamily: 'Georgia',
        fontWeight: 'normal',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'center',
        fill: '#0f172a',
      },
    ],
  },
  {
    id: 'tpl-png-forever-together',
    label: 'Forever Together',
    subtitle: 'Gold-framed 3-panel triptych • editable text',
    category: 'love',
    aspectLabel: '3:4',
    aspectRatio: 3 / 4,
    width: 864,
    height: 1152,
    backgroundColor: '#f8f6f0',
    previewImageSrc: '/templates/6.png',
    spacing: 0,
    margins: 0,
    cornerRadius: 0,
    decorationsBefore: [
      {
        kind: 'rect',
        x: 4.5,
        y: 16.5,
        width: 91.0,
        height: 66.2,
        rx: 2.0,
        fill: '#d4af37',
        shadow: true,
      },
    ],
    cells: [
      makeRectCellSpec(6.0, 18.2, 43.5, 62.8),
      makeRectCellSpec(50.5, 18.2, 21.2, 62.8),
      makeRectCellSpec(72.7, 18.2, 21.2, 62.8),
    ],
    defaultPhotoSrcs: [],
    texts: [
      {
        x: 92,
        y: 240,
        width: 310,
        rotation: -4,
        text: 'forever together!',
        fontSize: 42,
        fontFamily: 'Caveat',
        fontWeight: 'bold',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'left',
        fill: '#0f172a',
      },
    ],
  },
  {
    id: 'tpl-png-fashion-collection',
    label: 'Fashion Collection',
    subtitle: 'Blush 3-frame editorial strip • editable text',
    category: 'editorial',
    aspectLabel: '4:3',
    aspectRatio: 4 / 3,
    width: 1152,
    height: 864,
    backgroundColor: '#e8d4c8',
    previewImageSrc: '/templates/7.png',
    spacing: 0,
    margins: 0,
    cornerRadius: 0,
    cellFrameStyle: {
      color: '#ffffff',
      padX: 1.8,
      padTop: 2.0,
      padBottom: 2.2,
      shadow: true,
    },
    elements: [
      {
        kind: 'tape',
        label: 'Tape Sticker',
        x: 48.8,
        y: 12.8,
        width: 3.8,
        height: 9.0,
        fill: '#cbd5e1',
        opacity: 0.78,
      },
    ],
    cells: [
      makeRectCellSpec(0.0, 18.2, 28.8, 49.7),
      makeRectCellSpec(35.8, 18.2, 30.2, 49.7),
      makeRectCellSpec(72.2, 18.2, 27.8, 49.7),
    ],
    defaultPhotoSrcs: [],
    texts: [
      {
        x: 246,
        y: 668,
        width: 660,
        rotation: 0,
        text: 'Fashion Collection',
        fontSize: 64,
        fontFamily: 'Georgia',
        fontWeight: 'normal',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'center',
        fill: '#3b241d',
      },
      {
        x: 346,
        y: 752,
        width: 460,
        rotation: 0,
        text: 'Volume 05 · 01/200',
        fontSize: 24,
        fontFamily: 'Inter',
        fontWeight: 'normal',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'center',
        fill: '#5a3d34',
      },
    ],
  },
  {
    id: 'tpl-png-travel-map',
    label: 'Travel Map Pins',
    subtitle: '5 tilted Polaroid route board • editable text',
    category: 'travel',
    aspectLabel: '4:3',
    aspectRatio: 4 / 3,
    width: 1152,
    height: 864,
    backgroundColor: '#f6f3ec',
    previewImageSrc: '/templates/8.png',
    spacing: 0,
    margins: 0,
    cornerRadius: 0,
    cellFrameStyle: {
      color: '#ffffff',
      padX: 1.5,
      padTop: 1.5,
      padBottom: 2.2,
      shadow: true,
    },
    decorationsBefore: [
      {
        kind: 'path',
        d: 'M 14 40 Q 28 30 40 34 T 62 32 T 86 38',
        fill: 'none',
        stroke: '#94a3b8',
        strokeWidth: 0.45,
      },
    ],
    cells: [
      makePolygonCellSpec([
        [8.8, 48.2],
        [32.2, 46.2],
        [36.0, 86.2],
        [10.8, 88.2],
      ]),
      makePolygonCellSpec([
        [32.5, 37.8],
        [46.8, 36.1],
        [48.1, 56.5],
        [33.8, 58.2],
      ]),
      makePolygonCellSpec([
        [50.2, 39.2],
        [65.6, 40.3],
        [64.2, 60.6],
        [49.8, 59.5],
      ]),
      makePolygonCellSpec([
        [38.0, 66.8],
        [61.4, 64.4],
        [62.4, 85.7],
        [39.0, 88.1],
      ]),
      makePolygonCellSpec([
        [67.4, 45.3],
        [91.4, 46.7],
        [89.6, 86.9],
        [65.6, 85.2],
      ]),
    ],
    defaultPhotoSrcs: [],
    texts: [
      {
        x: 246,
        y: 66,
        width: 660,
        rotation: 0,
        text: 'Travel anywhere',
        fontSize: 70,
        fontFamily: 'Caveat',
        fontWeight: 'bold',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'center',
        fill: '#0f172a',
      },
      {
        x: 246,
        y: 152,
        width: 660,
        rotation: 0,
        text: 'on my holidays, to more adventures!',
        fontSize: 26,
        fontFamily: 'Inter',
        fontWeight: 'normal',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'center',
        fill: '#334155',
      },
    ],
  },
]

export function findStaticCollageTemplate(id: string): StaticCollageTemplate | null {
  return STATIC_COLLAGE_TEMPLATES.find((t) => t.id === id) ?? null
}

export function materializeTemplateTexts(tpl: StaticCollageTemplate): TextObject[] {
  const base = Date.now()
  return tpl.texts.map((t, idx) => ({
    ...t,
    id: `tpl-txt-${base}-${idx}`,
    opacity: t.opacity ?? 100,
    shadow: t.shadow ? { ...t.shadow } : { ...DEFAULT_TEXT_SHADOW },
  }))
}

function createTapeSvgDataUrl(fill: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="36" viewBox="0 0 120 36" preserveAspectRatio="none"><path d="M2 1 L118 0 L116 7 L119 14 L117 21 L120 29 L117 35 L2 36 L4 28 L1 20 L3 12 L0 5 Z" fill="${fill}"/></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

function createLineSvgDataUrl(stroke: string, strokeWidthPx: number, lengthPx: number): string {
  const h = Math.max(8, Math.ceil(strokeWidthPx * 4))
  const w = Math.max(12, Math.round(lengthPx))
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><line x1="0" y1="${h / 2}" x2="${w}" y2="${h / 2}" stroke="${stroke}" stroke-width="${strokeWidthPx}" stroke-linecap="round"/></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

function rotatedTopLeftFromCenter(
  cx: number,
  cy: number,
  width: number,
  height: number,
  angleDeg: number,
): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  return {
    x: cx + (-width / 2) * cos - (-height / 2) * sin,
    y: cy + (-width / 2) * sin + (-height / 2) * cos,
  }
}

export function materializeTemplateElements(tpl: StaticCollageTemplate): OverlayImageObject[] {
  if (!tpl.elements || tpl.elements.length === 0) return []
  const base = Date.now()
  const minSide = Math.min(tpl.width, tpl.height)

  return tpl.elements.map((el, idx) => {
    if (el.kind === 'tape') {
      const w = (el.width / 100) * tpl.width
      const h = (el.height / 100) * tpl.height
      const cx = ((el.x + el.width / 2) / 100) * tpl.width
      const cy = ((el.y + el.height / 2) / 100) * tpl.height
      const rotation = el.rotation ?? 0
      const pos = rotatedTopLeftFromCenter(cx, cy, w, h, rotation)
      return {
        id: `tpl-el-${base}-${idx}`,
        src: createTapeSvgDataUrl(el.fill),
        label: el.label,
        x: Math.round(pos.x * 10) / 10,
        y: Math.round(pos.y * 10) / 10,
        width: Math.round(w * 10) / 10,
        height: Math.round(h * 10) / 10,
        rotation,
        opacity: Math.round((el.opacity ?? 1) * 100),
        flipX: false,
        flipY: false,
      }
    }

    const x1 = (el.x1 / 100) * tpl.width
    const y1 = (el.y1 / 100) * tpl.height
    const x2 = (el.x2 / 100) * tpl.width
    const y2 = (el.y2 / 100) * tpl.height
    const dx = x2 - x1
    const dy = y2 - y1
    const length = Math.max(12, Math.hypot(dx, dy))
    const strokePx = Math.max(1.5, (el.strokeWidth / 100) * minSide)
    const boxH = Math.max(10, strokePx * 4)
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI
    const cx = (x1 + x2) / 2
    const cy = (y1 + y2) / 2
    const pos = rotatedTopLeftFromCenter(cx, cy, length, boxH, angle)
    return {
      id: `tpl-el-${base}-${idx}`,
      src: createLineSvgDataUrl(el.stroke, strokePx, length),
      label: el.label,
      x: Math.round(pos.x * 10) / 10,
      y: Math.round(pos.y * 10) / 10,
      width: Math.round(length * 10) / 10,
      height: Math.round(boxH * 10) / 10,
      rotation: Math.round(angle * 10) / 10,
      opacity: Math.round((el.opacity ?? 1) * 100),
      flipX: false,
      flipY: false,
    }
  })
}
