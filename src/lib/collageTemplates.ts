import { roundedRectSvgPath, type CollageCellSpec } from '@/lib/collageLayouts'
import { DEFAULT_TEXT_SHADOW, type TextObject } from '@/types/editor'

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
  /** Flat raster background PNG (e.g. '/templates/1.png') drawn behind replaceable photo cells */
  backgroundImageSrc?: string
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

// 8 PNG-backed templates from public/templates/ (1.png – 8.png)
export const STATIC_COLLAGE_TEMPLATES: StaticCollageTemplate[] = [
  {
    id: 'tpl-png-travel-story',
    label: 'Travel Story',
    subtitle: 'Phone frame filmstrip • PNG template',
    category: 'travel',
    aspectLabel: '3:4',
    aspectRatio: 3 / 4,
    width: 864,
    height: 1152,
    backgroundColor: '#f5f3ee',
    backgroundImageSrc: '/templates/1.png',
    spacing: 0,
    margins: 0,
    cornerRadius: 0,
    cells: [
      makeRectCellSpec(26.6, 16.1, 46.8, 21.2),
      makeRectCellSpec(26.6, 39.9, 46.8, 39.6),
    ],
    defaultPhotoSrcs: [],
    texts: [],
  },
  {
    id: 'tpl-png-valentine-bw',
    label: "Valentine's Day",
    subtitle: 'Overlapping 3-photo keepsake • PNG template',
    category: 'love',
    aspectLabel: '1:1',
    aspectRatio: 1,
    width: 1024,
    height: 1024,
    backgroundColor: '#f7f7f5',
    backgroundImageSrc: '/templates/2.png',
    spacing: 0,
    margins: 0,
    cornerRadius: 0,
    cells: [
      makeRectCellSpec(3.5, 37.8, 48.0, 47.7, 0),
      makeRectCellSpec(13.1, 16.8, 28.6, 27.8, 1),
      makeRectCellSpec(58.0, 23.6, 33.1, 32.7, 0),
    ],
    defaultPhotoSrcs: [],
    texts: [],
  },
  {
    id: 'tpl-png-happy-birthday',
    label: 'Happy Birthday',
    subtitle: 'Stacked 2-photo card • PNG template',
    category: 'editorial',
    aspectLabel: '4:3',
    aspectRatio: 4 / 3,
    width: 1152,
    height: 864,
    backgroundColor: '#f8f6f2',
    backgroundImageSrc: '/templates/3.png',
    spacing: 0,
    margins: 0,
    cornerRadius: 0,
    cells: [
      makeRectCellSpec(20.6, 10.7, 58.8, 25.7),
      makeRectCellSpec(20.6, 37.9, 58.8, 24.0),
    ],
    defaultPhotoSrcs: [],
    texts: [],
  },
  {
    id: 'tpl-png-our-special-day',
    label: 'Our Special Day',
    subtitle: 'Sage stitched 3-photo strip • PNG template',
    category: 'love',
    aspectLabel: '3:4',
    aspectRatio: 3 / 4,
    width: 864,
    height: 1152,
    backgroundColor: '#8ebfae',
    backgroundImageSrc: '/templates/4.png',
    spacing: 0,
    margins: 0,
    cornerRadius: 0,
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
    texts: [],
  },
  {
    id: 'tpl-png-travel-grid',
    label: 'Travel Memories',
    subtitle: 'Editorial 6-photo grid • PNG template',
    category: 'travel',
    aspectLabel: '3:4',
    aspectRatio: 3 / 4,
    width: 864,
    height: 1152,
    backgroundColor: '#ffffff',
    backgroundImageSrc: '/templates/5.png',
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
    texts: [],
  },
  {
    id: 'tpl-png-forever-together',
    label: 'Forever Together',
    subtitle: 'Gold-framed 3-panel triptych • PNG template',
    category: 'love',
    aspectLabel: '3:4',
    aspectRatio: 3 / 4,
    width: 864,
    height: 1152,
    backgroundColor: '#f8f6f0',
    backgroundImageSrc: '/templates/6.png',
    spacing: 0,
    margins: 0,
    cornerRadius: 0,
    cells: [
      makeRectCellSpec(6.0, 18.2, 43.5, 62.8),
      makeRectCellSpec(50.5, 18.2, 21.2, 62.8),
      makeRectCellSpec(72.7, 18.2, 21.2, 62.8),
    ],
    defaultPhotoSrcs: [],
    texts: [],
  },
  {
    id: 'tpl-png-fashion-collection',
    label: 'Fashion Collection',
    subtitle: 'Blush 3-frame editorial strip • PNG template',
    category: 'editorial',
    aspectLabel: '4:3',
    aspectRatio: 4 / 3,
    width: 1152,
    height: 864,
    backgroundColor: '#e8d4c8',
    backgroundImageSrc: '/templates/7.png',
    spacing: 0,
    margins: 0,
    cornerRadius: 0,
    cells: [
      makeRectCellSpec(0.0, 18.2, 28.8, 49.7),
      makeRectCellSpec(35.8, 18.2, 30.2, 49.7),
      makeRectCellSpec(72.2, 18.2, 27.8, 49.7),
    ],
    defaultPhotoSrcs: [],
    texts: [],
  },
  {
    id: 'tpl-png-travel-map',
    label: 'Travel Map Pins',
    subtitle: '5 tilted Polaroid route board • PNG template',
    category: 'travel',
    aspectLabel: '4:3',
    aspectRatio: 4 / 3,
    width: 1152,
    height: 864,
    backgroundColor: '#f6f3ec',
    backgroundImageSrc: '/templates/8.png',
    spacing: 0,
    margins: 0,
    cornerRadius: 0,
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
    texts: [],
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
