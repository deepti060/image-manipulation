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

function makeRotatedRectSpec(
  x: number,
  y: number,
  w: number,
  h: number,
  rx: number,
  deg: number,
): CollageCellSpec {
  const cx = x + w / 2
  const cy = y + h / 2
  const rad = (deg * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const rot = (px: number, py: number): [number, number] => [
    cx + (px - cx) * cos - (py - cy) * sin,
    cy + (px - cx) * sin + (py - cy) * cos,
  ]
  const r = Math.min(rx, w / 2, h / 2)
  const p = [
    rot(x + r, y),
    rot(x + w - r, y),
    rot(x + w, y),
    rot(x + w, y + r),
    rot(x + w, y + h - r),
    rot(x + w, y + h),
    rot(x + w - r, y + h),
    rot(x + r, y + h),
    rot(x, y + h),
    rot(x, y + h - r),
    rot(x, y + r),
    rot(x, y),
  ]
  const f = (pt: [number, number]) => `${pt[0].toFixed(2)} ${pt[1].toFixed(2)}`
  const d =
    r > 0
      ? `M ${f(p[0])} L ${f(p[1])} Q ${f(p[2])} ${f(p[3])} L ${f(p[4])} Q ${f(p[5])} ${f(p[6])} L ${f(p[7])} Q ${f(p[8])} ${f(p[9])} L ${f(p[10])} Q ${f(p[11])} ${f(p[0])} Z`
      : `M ${f(p[2])} L ${f(p[5])} L ${f(p[8])} L ${f(p[11])} Z`
  const corners = [rot(x, y), rot(x + w, y), rot(x + w, y + h), rot(x, y + h)]
  const xs = corners.map((c) => c[0])
  const ys = corners.map((c) => c[1])
  return {
    d,
    bbox: {
      x: Math.min(...xs),
      y: Math.min(...ys),
      width: Math.max(...xs) - Math.min(...xs),
      height: Math.max(...ys) - Math.min(...ys),
    },
  }
}

function makeRotatedPolaroidMat(
  x: number,
  y: number,
  w: number,
  h: number,
  deg: number,
): StaticTemplateDecoration {
  const padX = 1.8
  const padTop = 2.0
  const padBottom = 6.2
  const spec = makeRotatedRectSpec(
    x - padX,
    y - padTop,
    w + padX * 2,
    h + padTop + padBottom,
    1.0,
    deg,
  )
  return {
    kind: 'path',
    d: spec.d,
    fill: '#ffffff',
    stroke: 'rgba(15, 23, 42, 0.14)',
    strokeWidth: 0.25,
  }
}

export const STATIC_COLLAGE_TEMPLATES: StaticCollageTemplate[] = [
  {
    id: 'tpl-fashion-collection',
    label: 'Fashion Collection',
    subtitle: 'Editorial 3-frame strip with tape accent',
    category: 'editorial',
    aspectLabel: '4:3',
    aspectRatio: 4 / 3,
    width: 1280,
    height: 960,
    backgroundColor: '#8d7463',
    spacing: 0,
    margins: 0,
    cornerRadius: 0,
    cellFrameStyle: {
      color: '#ffffff',
      padX: 1.8,
      padTop: 2.3,
      padBottom: 2.3,
      shadow: true,
    },
    cells: [
      {
        d: roundedRectSvgPath(5, 19, 27, 49, 0),
        bbox: { x: 5, y: 19, width: 27, height: 49 },
        rect: { x: 5, y: 19, width: 27, height: 49 },
      },
      {
        d: roundedRectSvgPath(36.5, 19, 27, 49, 0),
        bbox: { x: 36.5, y: 19, width: 27, height: 49 },
        rect: { x: 36.5, y: 19, width: 27, height: 49 },
      },
      {
        d: roundedRectSvgPath(68, 19, 27, 49, 0),
        bbox: { x: 68, y: 19, width: 27, height: 49 },
        rect: { x: 68, y: 19, width: 27, height: 49 },
      },
    ],
    defaultPhotoSrcs: [
      '/images/portrait-woman.jpg',
      '/images/hero-model.jpg',
      '/images/portrait-man.jpg',
    ],
    decorationsAfter: [
      {
        kind: 'rect',
        x: 48.2,
        y: 9.5,
        width: 3.6,
        height: 15.5,
        rx: 0.4,
        fill: '#e2d9cf',
        opacity: 0.55,
      },
    ],
    texts: [
      {
        x: 220,
        y: 726,
        width: 840,
        rotation: 0,
        text: 'Fashion Collection',
        fontSize: 64,
        fontFamily: "'Playfair Display', Georgia, serif",
        fontWeight: 'normal',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'center',
        fill: '#1c1714',
      },
      {
        x: 340,
        y: 822,
        width: 600,
        rotation: 0,
        text: 'Volume 05   •   01/200',
        fontSize: 24,
        fontFamily: 'Inter, sans-serif',
        fontWeight: 'normal',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'center',
        fill: '#2e2621',
        charSpacing: 120,
      },
    ],
  },
  {
    id: 'tpl-travel-anywhere',
    label: 'Travel Anywhere',
    subtitle: 'Clean cream postcard with 4 snapshots',
    category: 'travel',
    aspectLabel: '1:1',
    aspectRatio: 1,
    width: 1200,
    height: 1200,
    backgroundColor: '#f6f1e7',
    spacing: 0,
    margins: 0,
    cornerRadius: 4,
    cellFrameStyle: {
      color: '#ffffff',
      padX: 1.5,
      padTop: 1.5,
      padBottom: 1.5,
      shadow: true,
    },
    cells: [
      {
        d: roundedRectSvgPath(10, 25, 80, 34, 2, 2, 2, 2),
        bbox: { x: 10, y: 25, width: 80, height: 34 },
        rect: { x: 10, y: 25, width: 80, height: 34, tl: 2, tr: 2, br: 2, bl: 2 },
      },
      {
        d: roundedRectSvgPath(10, 64, 24, 24, 2, 2, 2, 2),
        bbox: { x: 10, y: 64, width: 24, height: 24 },
        rect: { x: 10, y: 64, width: 24, height: 24, tl: 2, tr: 2, br: 2, bl: 2 },
      },
      {
        d: roundedRectSvgPath(38, 64, 24, 24, 2, 2, 2, 2),
        bbox: { x: 38, y: 64, width: 24, height: 24 },
        rect: { x: 38, y: 64, width: 24, height: 24, tl: 2, tr: 2, br: 2, bl: 2 },
      },
      {
        d: roundedRectSvgPath(66, 64, 24, 24, 2, 2, 2, 2),
        bbox: { x: 66, y: 64, width: 24, height: 24 },
        rect: { x: 66, y: 64, width: 24, height: 24, tl: 2, tr: 2, br: 2, bl: 2 },
      },
    ],
    defaultPhotoSrcs: [
      '/images/sample-landscape.jpg',
      '/images/sample-flower.jpg',
      '/images/portrait-woman.jpg',
      '/images/sample-cat.jpg',
    ],
    decorationsBefore: [
      {
        kind: 'rect',
        x: 4,
        y: 4,
        width: 92,
        height: 92,
        rx: 2,
        fill: 'none',
        stroke: '#d6ccb8',
        strokeWidth: 0.4,
      },
    ],
    texts: [
      {
        x: 160,
        y: 88,
        width: 880,
        rotation: 0,
        text: 'Travel Anywhere',
        fontSize: 78,
        fontFamily: "'Great Vibes', cursive",
        fontWeight: 'normal',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'center',
        fill: '#0f766e',
      },
      {
        x: 220,
        y: 190,
        width: 760,
        rotation: 0,
        text: 'MEMORIES AROUND THE WORLD',
        fontSize: 18,
        fontFamily: "'Montserrat', sans-serif",
        fontWeight: 'bold',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'center',
        fill: '#475569',
        charSpacing: 220,
      },
      {
        x: 240,
        y: 1094,
        width: 720,
        rotation: 0,
        text: 'COLLECT MOMENTS  •  NOT THINGS',
        fontSize: 15,
        fontFamily: 'Inter, sans-serif',
        fontWeight: 'bold',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'center',
        fill: '#64748b',
        charSpacing: 180,
      },
    ],
  },
  {
    id: 'tpl-minimal-lookbook',
    label: 'Autumn Lookbook',
    subtitle: 'Arch portrait with overlapping botanical inset',
    category: 'editorial',
    aspectLabel: '3:4',
    aspectRatio: 3 / 4,
    width: 960,
    height: 1280,
    backgroundColor: '#f4efe6',
    spacing: 0,
    margins: 0,
    cornerRadius: 0,
    cells: [
      {
        d: 'M 14 70 L 14 34 A 34 26 0 0 1 82 34 L 82 70 Z',
        bbox: { x: 14, y: 8, width: 68, height: 62 },
        zIndex: 0,
      },
      {
        d: roundedRectSvgPath(56, 54, 34, 30, 3, 3, 3, 3),
        bbox: { x: 56, y: 54, width: 34, height: 30 },
        rect: { x: 56, y: 54, width: 34, height: 30, tl: 3, tr: 3, br: 3, bl: 3 },
        zIndex: 1,
      },
    ],
    defaultPhotoSrcs: ['/images/hero-model.jpg', '/images/sample-flower.jpg'],
    decorationsBefore: [
      {
        kind: 'path',
        d: 'M 11.5 72 L 11.5 34 A 36.5 28 0 0 1 84.5 34 L 84.5 72 Z',
        fill: 'none',
        stroke: '#b45309',
        strokeWidth: 0.45,
        opacity: 0.65,
      },
    ],
    decorationsAfter: [
      {
        kind: 'rect',
        x: 56,
        y: 54,
        width: 34,
        height: 30,
        rx: 3,
        fill: 'none',
        stroke: '#f4efe6',
        strokeWidth: 1.6,
      },
      {
        kind: 'line',
        x1: 12,
        y1: 95,
        x2: 46,
        y2: 95,
        stroke: '#b45309',
        strokeWidth: 0.45,
      },
    ],
    texts: [
      {
        x: 112,
        y: 960,
        width: 420,
        rotation: 0,
        text: 'AUTUMN',
        fontSize: 56,
        fontFamily: "'Cinzel', Georgia, serif",
        fontWeight: 'bold',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'left',
        fill: '#1c1917',
        charSpacing: 140,
      },
      {
        x: 112,
        y: 1030,
        width: 420,
        rotation: 0,
        text: 'Lookbook',
        fontSize: 50,
        fontFamily: "'Playfair Display', Georgia, serif",
        fontWeight: 'normal',
        fontStyle: 'italic',
        underline: false,
        textAlign: 'left',
        fill: '#92400e',
      },
      {
        x: 114,
        y: 1112,
        width: 420,
        rotation: 0,
        text: 'ISSUE NO. 12  •  STUDIO EDITION',
        fontSize: 16,
        fontFamily: 'Inter, sans-serif',
        fontWeight: 'bold',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'left',
        fill: '#78716c',
        charSpacing: 160,
      },
    ],
  },
  {
    id: 'tpl-sweet-love',
    label: 'Forever & Always',
    subtitle: 'Romantic split-heart two-photo keepsake',
    category: 'love',
    aspectLabel: '1:1',
    aspectRatio: 1,
    width: 1200,
    height: 1200,
    backgroundColor: '#fdf2f5',
    spacing: 8,
    margins: 0,
    cornerRadius: 0,
    cells: [
      {
        d: 'M 50 84 C 22 65 13 48 13 33 C 13 20 23 12 35 12 C 42 12 47 16 50 22 L 50 84 Z',
        bbox: { x: 13, y: 12, width: 37, height: 72 },
      },
      {
        d: 'M 50 22 C 53 16 58 12 65 12 C 77 12 87 20 87 33 C 87 48 78 65 50 84 L 50 22 Z',
        bbox: { x: 50, y: 12, width: 37, height: 72 },
      },
    ],
    defaultPhotoSrcs: ['/images/portrait-woman.jpg', '/images/portrait-man.jpg'],
    decorationsBefore: [
      {
        kind: 'path',
        d: 'M 50 88 C 19 67 9 48 9 32 C 9 17 21 8 34 8 C 42 8 47 13 50 18 C 53 13 58 8 66 8 C 79 8 91 17 91 32 C 91 48 81 67 50 88 Z',
        fill: '#ffffff',
        stroke: '#fecdd3',
        strokeWidth: 0.6,
      },
    ],
    texts: [
      {
        x: 200,
        y: 1020,
        width: 800,
        rotation: 0,
        text: 'Forever & Always',
        fontSize: 66,
        fontFamily: "'Great Vibes', cursive",
        fontWeight: 'normal',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'center',
        fill: '#be123c',
      },
      {
        x: 280,
        y: 1110,
        width: 640,
        rotation: 0,
        text: 'TOGETHER IS OUR FAVORITE PLACE',
        fontSize: 16,
        fontFamily: 'Inter, sans-serif',
        fontWeight: 'bold',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'center',
        fill: '#9f1239',
        charSpacing: 180,
      },
    ],
  },
  {
    id: 'tpl-polaroid-memories',
    label: 'Polaroid Memories',
    subtitle: 'Tilted retro Polaroid board on dark slate',
    category: 'retro',
    aspectLabel: '4:3',
    aspectRatio: 4 / 3,
    width: 1280,
    height: 960,
    backgroundColor: '#253130',
    spacing: 0,
    margins: 0,
    cornerRadius: 0,
    cellFrameStyle: undefined,
    decorationsBefore: [
      { ...makeRotatedPolaroidMat(8, 12, 24, 30, -6) },
      { ...makeRotatedPolaroidMat(38, 9, 24, 30, 4) },
      { ...makeRotatedPolaroidMat(68, 13, 24, 30, -5) },
      { ...makeRotatedPolaroidMat(23, 47, 25, 29, 5) },
      { ...makeRotatedPolaroidMat(54, 46, 25, 29, -4) },
    ],
    cells: [
      makeRotatedRectSpec(8, 12, 24, 30, 0.8, -6),
      makeRotatedRectSpec(38, 9, 24, 30, 0.8, 4),
      makeRotatedRectSpec(68, 13, 24, 30, 0.8, -5),
      makeRotatedRectSpec(23, 47, 25, 29, 0.8, 5),
      makeRotatedRectSpec(54, 46, 25, 29, 0.8, -4),
    ],
    defaultPhotoSrcs: [
      '/images/sample-landscape.jpg',
      '/images/sample-cat.jpg',
      '/images/portrait-woman.jpg',
      '/images/sample-flower.jpg',
      '/images/portrait-man.jpg',
    ],
    texts: [
      {
        x: 240,
        y: 800,
        width: 800,
        rotation: 0,
        text: 'Good Times & Golden Hours',
        fontSize: 56,
        fontFamily: "'Caveat', cursive",
        fontWeight: 'bold',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'center',
        fill: '#fef3c7',
      },
      {
        x: 340,
        y: 882,
        width: 600,
        rotation: 0,
        text: 'MEMORIES CAPTURED ON FILM',
        fontSize: 16,
        fontFamily: 'Inter, sans-serif',
        fontWeight: 'bold',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'center',
        fill: '#94a3b8',
        charSpacing: 200,
      },
    ],
  },
  {
    id: 'tpl-weekend-bloom',
    label: 'Weekend Bloom',
    subtitle: 'Botanical triple-arch pastel moodboard',
    category: 'travel',
    aspectLabel: '3:4',
    aspectRatio: 3 / 4,
    width: 960,
    height: 1280,
    backgroundColor: '#eef8f4',
    spacing: 0,
    margins: 0,
    cornerRadius: 0,
    cells: [
      {
        d: 'M 8 76 L 8 36 A 12.5 10 0 0 1 33 36 L 33 76 Z',
        bbox: { x: 8, y: 26, width: 25, height: 50 },
      },
      {
        d: 'M 37.5 76 L 37.5 31 A 12.5 10 0 0 1 62.5 31 L 62.5 76 Z',
        bbox: { x: 37.5, y: 21, width: 25, height: 55 },
      },
      {
        d: 'M 67 76 L 67 36 A 12.5 10 0 0 1 92 36 L 92 76 Z',
        bbox: { x: 67, y: 26, width: 25, height: 50 },
      },
    ],
    defaultPhotoSrcs: [
      '/images/sample-flower.jpg',
      '/images/portrait-woman.jpg',
      '/images/sample-landscape.jpg',
    ],
    decorationsAfter: [
      {
        kind: 'path',
        d: 'M 8 76 L 8 36 A 12.5 10 0 0 1 33 36 L 33 76 Z',
        fill: 'none',
        stroke: '#ffffff',
        strokeWidth: 1.4,
      },
      {
        kind: 'path',
        d: 'M 37.5 76 L 37.5 31 A 12.5 10 0 0 1 62.5 31 L 62.5 76 Z',
        fill: 'none',
        stroke: '#ffffff',
        strokeWidth: 1.4,
      },
      {
        kind: 'path',
        d: 'M 67 76 L 67 36 A 12.5 10 0 0 1 92 36 L 92 76 Z',
        fill: 'none',
        stroke: '#ffffff',
        strokeWidth: 1.4,
      },
      {
        kind: 'rect',
        x: 30,
        y: 81,
        width: 40,
        height: 4.5,
        rx: 2.2,
        fill: '#0f766e',
      },
    ],
    texts: [
      {
        x: 160,
        y: 78,
        width: 640,
        rotation: 0,
        text: 'Weekend',
        fontSize: 64,
        fontFamily: "'Pacifico', cursive",
        fontWeight: 'normal',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'center',
        fill: '#065f46',
      },
      {
        x: 180,
        y: 180,
        width: 600,
        rotation: 0,
        text: 'BOTANICAL JOURNAL',
        fontSize: 18,
        fontFamily: "'Montserrat', sans-serif",
        fontWeight: 'bold',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'center',
        fill: '#047857',
        charSpacing: 220,
      },
      {
        x: 240,
        y: 1052,
        width: 480,
        rotation: 0,
        text: 'SPRING COLLECTION',
        fontSize: 17,
        fontFamily: 'Inter, sans-serif',
        fontWeight: 'bold',
        fontStyle: 'normal',
        underline: false,
        textAlign: 'center',
        fill: '#ffffff',
        charSpacing: 160,
      },
      {
        x: 220,
        y: 1140,
        width: 520,
        rotation: 0,
        text: 'Captured in natural sunlight',
        fontSize: 22,
        fontFamily: "'Playfair Display', Georgia, serif",
        fontWeight: 'normal',
        fontStyle: 'italic',
        underline: false,
        textAlign: 'center',
        fill: '#064e3b',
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
