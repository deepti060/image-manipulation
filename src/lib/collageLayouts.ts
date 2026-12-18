export type CollageCategoryId =
  | '2-3-cells'
  | '4-5-cells'
  | '6-cells'
  | '7-cells'
  | '10-cells'
  | '10-plus-cell'
  | 'funky'
  | 'pro'

export type CollageCellRect = {
  x: number
  y: number
  width: number
  height: number
  tl?: number
  tr?: number
  br?: number
  bl?: number
}

export type CollageCellSpec = {
  d: string
  bbox: { x: number; y: number; width: number; height: number }
  zIndex?: number
  rect?: CollageCellRect
}

export type CollageTemplateItem = {
  id: string
  category: CollageCategoryId
  label: string
  src: string
  cells: CollageCellSpec[]
  /** Default stroke multiplier for spacing vs full gap */
  strokeMode?: 'grid' | 'framed'
}

export type CollageCategory = {
  id: CollageCategoryId
  label: string
  items: CollageTemplateItem[]
}

export function roundedRectSvgPath(
  x: number,
  y: number,
  w: number,
  h: number,
  tl = 0,
  tr = 0,
  br = 0,
  bl = 0,
): string {
  const maxR = Math.min(w / 2, h / 2)
  const rTL = Math.min(maxR, Math.max(0, tl))
  const rTR = Math.min(maxR, Math.max(0, tr))
  const rBR = Math.min(maxR, Math.max(0, br))
  const rBL = Math.min(maxR, Math.max(0, bl))

  const parts: string[] = []
  parts.push(`M ${(x + rTL).toFixed(2)} ${y.toFixed(2)}`)
  parts.push(`L ${(x + w - rTR).toFixed(2)} ${y.toFixed(2)}`)
  if (rTR > 0) parts.push(`Q ${(x + w).toFixed(2)} ${y.toFixed(2)} ${(x + w).toFixed(2)} ${(y + rTR).toFixed(2)}`)
  parts.push(`L ${(x + w).toFixed(2)} ${(y + h - rBR).toFixed(2)}`)
  if (rBR > 0) parts.push(`Q ${(x + w).toFixed(2)} ${(y + h).toFixed(2)} ${(x + w - rBR).toFixed(2)} ${(y + h).toFixed(2)}`)
  parts.push(`L ${(x + rBL).toFixed(2)} ${(y + h).toFixed(2)}`)
  if (rBL > 0) parts.push(`Q ${x.toFixed(2)} ${(y + h).toFixed(2)} ${x.toFixed(2)} ${(y + h - rBL).toFixed(2)}`)
  parts.push(`L ${x.toFixed(2)} ${(y + rTL).toFixed(2)}`)
  if (rTL > 0) parts.push(`Q ${x.toFixed(2)} ${y.toFixed(2)} ${(x + rTL).toFixed(2)} ${y.toFixed(2)}`)
  parts.push('Z')
  return parts.join(' ')
}

function rectCell(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  corners?: { tl?: number; tr?: number; br?: number; bl?: number },
): CollageCellSpec {
  const w = x2 - x1
  const h = y2 - y1
  const tl = corners?.tl ?? 0
  const tr = corners?.tr ?? 0
  const br = corners?.br ?? 0
  const bl = corners?.bl ?? 0
  return {
    d: roundedRectSvgPath(x1, y1, w, h, tl, tr, br, bl),
    bbox: { x: x1, y: y1, width: w, height: h },
    rect: { x: x1, y: y1, width: w, height: h, tl, tr, br, bl },
  }
}

function gridCellsFromStops(xStops: number[], yStops: number[], outerRadius = 5): CollageCellSpec[] {
  const cells: CollageCellSpec[] = []
  const rows = yStops.length - 1
  const cols = xStops.length - 1
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      cells.push(
        rectCell(xStops[c], yStops[r], xStops[c + 1], yStops[r + 1], {
          tl: r === 0 && c === 0 ? outerRadius : 0,
          tr: r === 0 && c === cols - 1 ? outerRadius : 0,
          br: r === rows - 1 && c === cols - 1 ? outerRadius : 0,
          bl: r === rows - 1 && c === 0 ? outerRadius : 0,
        }),
      )
    }
  }
  return cells
}

function circleCell(cx: number, cy: number, r: number, zIndex = 0): CollageCellSpec {
  return {
    d: `M ${(cx - r).toFixed(2)} ${cy.toFixed(2)} A ${r} ${r} 0 1 0 ${(cx + r).toFixed(2)} ${cy.toFixed(2)} A ${r} ${r} 0 1 0 ${(cx - r).toFixed(2)} ${cy.toFixed(2)} Z`,
    bbox: { x: cx - r, y: cy - r, width: r * 2, height: r * 2 },
    zIndex,
  }
}

function rotatedRectCell(
  x: number,
  y: number,
  w: number,
  h: number,
  rx: number,
  deg: number,
  cx: number,
  cy: number,
  zIndex = 0,
): CollageCellSpec {
  const rad = (deg * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const rot = (px: number, py: number): [number, number] => [
    cx + (px - cx) * cos - (py - cy) * sin,
    cy + (px - cx) * sin + (py - cy) * cos,
  ]
  const r = Math.min(rx, w / 2, h / 2)
  const pts: Array<[number, number]> = [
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
  const fmt = (p: [number, number]) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`
  const d =
    r > 0
      ? `M ${fmt(pts[0])} L ${fmt(pts[1])} Q ${fmt(pts[2])} ${fmt(pts[3])} L ${fmt(pts[4])} Q ${fmt(pts[5])} ${fmt(pts[6])} L ${fmt(pts[7])} Q ${fmt(pts[8])} ${fmt(pts[9])} L ${fmt(pts[10])} Q ${fmt(pts[11])} ${fmt(pts[0])} Z`
      : `M ${fmt(pts[2])} L ${fmt(pts[5])} L ${fmt(pts[8])} L ${fmt(pts[11])} Z`

  const corners = [rot(x, y), rot(x + w, y), rot(x + w, y + h), rot(x, y + h)]
  const xs = corners.map((c) => c[0])
  const ys = corners.map((c) => c[1])
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  return {
    d,
    bbox: {
      x: minX,
      y: minY,
      width: Math.max(...xs) - minX,
      height: Math.max(...ys) - minY,
    },
    zIndex,
  }
}

function polyCell(points: Array<[number, number]>, zIndex = 0): CollageCellSpec {
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  const d =
    points
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p[0].toFixed(2)} ${p[1].toFixed(2)}`)
      .join(' ') + ' Z'
  return {
    d,
    bbox: {
      x: minX,
      y: minY,
      width: Math.max(...xs) - minX,
      height: Math.max(...ys) - minY,
    },
    zIndex,
  }
}

// Reusable layout definitions referenced across folders
const CELLS_LAY_341: CollageCellSpec[] = [
  rectCell(6, 6, 28, 50, { tl: 5 }),
  rectCell(28, 6, 50, 50),
  rectCell(50, 6, 72, 50),
  rectCell(72, 6, 94, 50, { tr: 5 }),
  rectCell(6, 50, 35.3, 94, { bl: 5 }),
  rectCell(35.3, 50, 64.6, 94),
  rectCell(64.6, 50, 94, 94, { br: 5 }),
]

const CELLS_LAY_342: CollageCellSpec[] = [
  rectCell(6, 6, 38, 32, { tl: 5 }),
  rectCell(38, 6, 68, 32),
  rectCell(68, 6, 94, 32, { tr: 5 }),
  rectCell(6, 32, 38, 68),
  rectCell(38, 32, 68, 50),
  rectCell(38, 50, 68, 68),
  rectCell(68, 32, 94, 68),
  rectCell(6, 68, 38, 94, { bl: 5 }),
  rectCell(38, 68, 68, 94),
  rectCell(68, 68, 94, 94, { br: 5 }),
]

const CELLS_LAY_348: CollageCellSpec[] = [
  circleCell(50, 50, 16, 1),
  circleCell(50, 22, 12, 0),
  circleCell(74.2, 36, 12, 0),
  circleCell(74.2, 64, 12, 0),
  circleCell(50, 78, 12, 0),
  circleCell(25.8, 64, 12, 0),
  circleCell(25.8, 36, 12, 0),
]

export const COLLAGE_CATEGORIES: CollageCategory[] = [
  {
    id: '2-3-cells',
    label: '2-3 Cells',
    items: [
      {
        id: '2-3-cells/tg-lay-003',
        category: '2-3-cells',
        label: 'Split Heart',
        src: encodeURI('/layout/2-3 cells/tg-lay-003.svg'),
        strokeMode: 'grid',
        cells: [
          {
            d: 'M 50 86 C 20 65 10 47 10 31 C 10 17 21 8 34 8 C 42 8 47 13 50 19 L 50 86 Z',
            bbox: { x: 10, y: 8, width: 40, height: 78 },
          },
          {
            d: 'M 50 19 C 53 13 58 8 66 8 C 79 8 90 17 90 31 C 90 47 80 65 50 86 L 50 19 Z',
            bbox: { x: 50, y: 8, width: 40, height: 78 },
          },
        ],
      },
      {
        id: '2-3-cells/tg-lay-019',
        category: '2-3-cells',
        label: 'Frame & Arch',
        src: encodeURI('/layout/2-3 cells/tg-lay-019.svg'),
        strokeMode: 'framed',
        cells: [
          { ...rectCell(6, 6, 94, 94, { tl: 5, tr: 5, br: 5, bl: 5 }), zIndex: 0 },
          {
            d: 'M 32 94 L 32 66 A 18 18 0 0 1 68 66 L 68 94 Z',
            bbox: { x: 32, y: 48, width: 36, height: 46 },
            zIndex: 1,
          },
        ],
      },
    ],
  },
  {
    id: '4-5-cells',
    label: '4-5 Cells',
    items: [
      {
        id: '4-5-cells/tg-lay-052',
        category: '4-5-cells',
        label: '3 Top + 1 Bottom',
        src: encodeURI('/layout/4-5 cells/tg-lay-052.svg'),
        strokeMode: 'grid',
        cells: [
          rectCell(6, 6, 35, 38, { tl: 5 }),
          rectCell(35, 6, 65, 38),
          rectCell(65, 6, 94, 38, { tr: 5 }),
          rectCell(6, 38, 94, 94, { bl: 5, br: 5 }),
        ],
      },
      {
        id: '4-5-cells/tg-lay-056',
        category: '4-5-cells',
        label: 'Tilted Cards',
        src: encodeURI('/layout/4-5 cells/tg-lay-056.svg'),
        strokeMode: 'framed',
        cells: [
          rotatedRectCell(10, 12, 34, 28, 1, -6, 27, 26, 0),
          rotatedRectCell(52, 16, 36, 28, 1, 8, 70, 30, 1),
          rotatedRectCell(14, 48, 36, 28, 1, 3, 32, 62, 2),
          rotatedRectCell(50, 54, 38, 30, 1, -4, 69, 69, 3),
        ],
      },
      {
        id: '4-5-cells/tg-lay-062',
        category: '4-5-cells',
        label: 'Tall Left + 3 Right',
        src: encodeURI('/layout/4-5 cells/tg-lay-062.svg'),
        strokeMode: 'grid',
        cells: [
          rectCell(6, 6, 36, 94, { tl: 5, bl: 5 }),
          rectCell(36, 6, 65, 54),
          rectCell(65, 6, 94, 54, { tr: 5 }),
          rectCell(36, 54, 94, 94, { br: 5 }),
        ],
      },
      {
        id: '4-5-cells/tg-lay-065',
        category: '4-5-cells',
        label: 'Heart + 3 Frames',
        src: encodeURI('/layout/4-5 cells/tg-lay-065.svg'),
        strokeMode: 'framed',
        cells: [
          {
            d: 'M 29 44 C 15 34 10 25 10 18 C 10 12 15 8 21 8 C 25 8 27 11 29 14 C 31 11 33 8 37 8 C 43 8 48 12 48 18 C 48 25 43 34 29 44 Z',
            bbox: { x: 10, y: 8, width: 38, height: 36 },
          },
          rectCell(54, 8, 92, 42, { tl: 2, tr: 2, br: 2, bl: 2 }),
          rectCell(10, 50, 46, 92, { tl: 2, tr: 2, br: 2, bl: 2 }),
          rectCell(52, 48, 92, 92, { tl: 2, tr: 2, br: 2, bl: 2 }),
        ],
      },
    ],
  },
  {
    id: '6-cells',
    label: '6 Cells',
    items: [
      {
        id: '6-cells/tg-lay-146',
        category: '6-cells',
        label: '6 Horizontal Strips',
        src: encodeURI('/layout/6 cells/tg-lay-146.svg'),
        strokeMode: 'grid',
        cells: gridCellsFromStops([6, 94], [6, 20.6, 35.3, 50, 64.6, 79.3, 94], 5),
      },
      {
        id: '6-cells/tg-lay-151',
        category: '6-cells',
        label: 'Staggered Columns',
        src: encodeURI('/layout/6 cells/tg-lay-151.svg'),
        strokeMode: 'grid',
        cells: [
          rectCell(6, 6, 34, 38, { tl: 5 }),
          rectCell(34, 6, 66, 66),
          rectCell(66, 6, 94, 38, { tr: 5 }),
          rectCell(6, 38, 34, 94, { bl: 5 }),
          rectCell(66, 38, 94, 94, { br: 5 }),
          rectCell(34, 66, 66, 94),
        ],
      },
      {
        id: '6-cells/tg-lay-170',
        category: '6-cells',
        label: 'Mosaic 6',
        src: encodeURI('/layout/6 cells/tg-lay-170.svg'),
        strokeMode: 'grid',
        cells: [
          rectCell(6, 6, 50, 28, { tl: 5 }),
          rectCell(50, 6, 94, 50, { tr: 5 }),
          rectCell(6, 28, 28, 72),
          rectCell(28, 28, 50, 72),
          rectCell(50, 50, 94, 94, { br: 5 }),
          rectCell(6, 72, 50, 94, { bl: 5 }),
        ],
      },
    ],
  },
  {
    id: '7-cells',
    label: '7 Cells',
    items: [
      {
        id: '7-cells/tg-lay-179',
        category: '7-cells',
        label: 'Flower Petals',
        src: encodeURI('/layout/7 cells/tg-lay-179.svg'),
        strokeMode: 'framed',
        cells: [
          {
            d: 'M 50 50 L 29 31 A 19 19 0 0 1 56 17 L 50 50 Z',
            bbox: { x: 26, y: 12, width: 32, height: 38 },
            zIndex: 0,
          },
          {
            d: 'M 50 50 L 52 21 A 19 19 0 0 1 83 36 L 50 50 Z',
            bbox: { x: 50, y: 15, width: 35, height: 35 },
            zIndex: 0,
          },
          {
            d: 'M 50 50 L 71 36 A 19 19 0 0 1 82 68 L 50 50 Z',
            bbox: { x: 50, y: 34, width: 38, height: 34 },
            zIndex: 0,
          },
          {
            d: 'M 50 50 L 68 62 A 19 19 0 0 1 48 87 L 50 50 Z',
            bbox: { x: 48, y: 50, width: 32, height: 38 },
            zIndex: 0,
          },
          {
            d: 'M 50 50 L 52 79 A 19 19 0 0 1 19 66 L 50 50 Z',
            bbox: { x: 18, y: 50, width: 35, height: 36 },
            zIndex: 0,
          },
          {
            d: 'M 50 50 L 29 66 A 19 19 0 0 1 18 35 L 50 50 Z',
            bbox: { x: 12, y: 35, width: 38, height: 33 },
            zIndex: 0,
          },
          circleCell(50, 50, 18, 1),
        ],
      },
      {
        id: '7-cells/tg-lay-181',
        category: '7-cells',
        label: 'Editorial 7',
        src: encodeURI('/layout/7 cells/tg-lay-181.svg'),
        strokeMode: 'grid',
        cells: [
          rectCell(6, 6, 64, 34, { tl: 5 }),
          rectCell(64, 6, 94, 66, { tr: 5 }),
          rectCell(6, 34, 35, 66),
          rectCell(35, 34, 64, 66),
          rectCell(6, 66, 35, 94, { bl: 5 }),
          rectCell(35, 66, 65, 94),
          rectCell(65, 66, 94, 94, { br: 5 }),
        ],
      },
      {
        id: '7-cells/tg-lay-199',
        category: '7-cells',
        label: '4-Column Mix',
        src: encodeURI('/layout/7 cells/tg-lay-199.svg'),
        strokeMode: 'grid',
        cells: [
          rectCell(6, 6, 28, 66, { tl: 5 }),
          rectCell(28, 6, 50, 34),
          rectCell(50, 6, 72, 66),
          rectCell(72, 6, 94, 94, { tr: 5, br: 5 }),
          rectCell(6, 66, 28, 94, { bl: 5 }),
          rectCell(28, 34, 50, 94),
          rectCell(50, 66, 72, 94),
        ],
      },
      {
        id: '7-cells/tg-lay-303',
        category: '7-cells',
        label: 'LOVE Letters',
        src: encodeURI('/layout/7 cells/tg-lay-303.svg'),
        strokeMode: 'framed',
        cells: [
          {
            d: 'M 12 8 L 22 8 L 22 36 L 44 36 L 44 46 L 12 46 Z',
            bbox: { x: 12, y: 8, width: 32, height: 38 },
          },
          rectCell(52, 8, 88, 46, { tl: 12, tr: 12, br: 12, bl: 12 }),
          {
            d: 'M 12 54 L 22 54 L 28 78 L 34 54 L 44 54 L 33 92 L 23 92 Z',
            bbox: { x: 12, y: 54, width: 32, height: 38 },
          },
          {
            d: 'M 52 54 L 86 54 L 86 64 L 62 64 L 62 70 L 82 70 L 82 79 L 62 79 L 62 82 L 86 82 L 86 92 L 52 92 Z',
            bbox: { x: 52, y: 54, width: 34, height: 38 },
          },
        ],
      },
      {
        id: '7-cells/tg-lay-309',
        category: '7-cells',
        label: 'Crystal Facets',
        src: encodeURI('/layout/7 cells/tg-lay-309.svg'),
        strokeMode: 'grid',
        cells: [
          polyCell([[18, 26], [50, 10], [34, 34]]),
          polyCell([[50, 10], [66, 34], [50, 22], [34, 34]]),
          polyCell([[50, 10], [82, 26], [66, 34]]),
          polyCell([[34, 34], [50, 22], [66, 34], [50, 48]]),
          polyCell([[18, 26], [34, 34], [50, 48], [34, 54], [10, 62]]),
          polyCell([[66, 34], [82, 26], [90, 62], [66, 54], [50, 48]]),
          polyCell([[10, 62], [34, 54], [32, 90]]),
          polyCell([[34, 54], [50, 48], [50, 90], [32, 90]]),
          polyCell([[50, 48], [66, 54], [68, 90], [50, 90]]),
          polyCell([[66, 54], [90, 62], [68, 90]]),
        ],
      },
      {
        id: '7-cells/tg-lay-347',
        category: '7-cells',
        label: '4x4 Grid',
        src: encodeURI('/layout/7 cells/tg-lay-347.svg'),
        strokeMode: 'grid',
        cells: gridCellsFromStops([6, 28, 50, 72, 94], [6, 28, 50, 72, 94], 5),
      },
      {
        id: '7-cells/tg-lay-348',
        category: '7-cells',
        label: '7-Circle Bloom',
        src: encodeURI('/layout/7 cells/tg-lay-348.svg'),
        strokeMode: 'framed',
        cells: CELLS_LAY_348,
      },
    ],
  },
  {
    id: '10-cells',
    label: '10 Cells',
    items: [
      {
        id: '10-cells/tg-lay-341',
        category: '10-cells',
        label: '4 Top + 3 Bottom',
        src: encodeURI('/layout/10 cells/tg-lay-341.svg'),
        strokeMode: 'grid',
        cells: CELLS_LAY_341,
      },
      {
        id: '10-cells/tg-lay-342',
        category: '10-cells',
        label: '10-Cell Grid',
        src: encodeURI('/layout/10 cells/tg-lay-342.svg'),
        strokeMode: 'grid',
        cells: CELLS_LAY_342,
      },
    ],
  },
  {
    id: '10-plus-cell',
    label: '10+ Cell',
    items: [
      {
        id: '10-plus-cell/tg-lay-090',
        category: '10-plus-cell',
        label: '3x3 Grid',
        src: encodeURI('/layout/10+ cell/tg-lay-090.svg'),
        strokeMode: 'grid',
        cells: gridCellsFromStops([6, 35, 65, 94], [6, 35, 65, 94], 5),
      },
      {
        id: '10-plus-cell/tg-lay-341',
        category: '10-plus-cell',
        label: '4 + 3 Split',
        src: encodeURI('/layout/10+ cell/tg-lay-341.svg'),
        strokeMode: 'grid',
        cells: CELLS_LAY_341,
      },
      {
        id: '10-plus-cell/tg-lay-342',
        category: '10-plus-cell',
        label: '3-4-3 Mosaic',
        src: encodeURI('/layout/10+ cell/tg-lay-342.svg'),
        strokeMode: 'grid',
        cells: CELLS_LAY_342,
      },
    ],
  },
  {
    id: 'funky',
    label: 'Funky',
    items: [
      {
        id: 'funky/tg-lay-012',
        category: 'funky',
        label: 'Wave Split',
        src: encodeURI('/layout/Funky/tg-lay-012.svg'),
        strokeMode: 'grid',
        cells: [
          {
            d: 'M 11 6 L 89 6 Q 94 6 94 11 L 94 48 C 72 22 28 78 6 52 L 6 11 Q 6 6 11 6 Z',
            bbox: { x: 6, y: 6, width: 88, height: 54 },
          },
          {
            d: 'M 6 52 C 28 78 72 22 94 48 L 94 89 Q 94 94 89 94 L 11 94 Q 6 94 6 89 Z',
            bbox: { x: 6, y: 38, width: 88, height: 56 },
          },
        ],
      },
      {
        id: 'funky/tg-lay-025',
        category: 'funky',
        label: 'Overlapping Cards',
        src: encodeURI('/layout/Funky/tg-lay-025.svg'),
        strokeMode: 'framed',
        cells: [
          rotatedRectCell(10, 12, 54, 72, 2, -5, 37, 48, 0),
          rotatedRectCell(44, 24, 38, 52, 2, 14, 63, 50, 1),
        ],
      },
      {
        id: 'funky/tg-lay-028',
        category: 'funky',
        label: 'Frame & Pill',
        src: encodeURI('/layout/Funky/tg-lay-028.svg'),
        strokeMode: 'framed',
        cells: [
          { ...rectCell(6, 6, 94, 94, { tl: 5, tr: 5, br: 5, bl: 5 }), zIndex: 0 },
          { ...rectCell(20, 34, 80, 66, { tl: 16, tr: 16, br: 16, bl: 16 }), zIndex: 1 },
        ],
      },
      {
        id: 'funky/tg-lay-072',
        category: 'funky',
        label: 'Quads + Center Circle',
        src: encodeURI('/layout/Funky/tg-lay-072.svg'),
        strokeMode: 'grid',
        cells: [
          { ...rectCell(6, 6, 50, 50, { tl: 5 }), zIndex: 0 },
          { ...rectCell(50, 6, 94, 50, { tr: 5 }), zIndex: 0 },
          { ...rectCell(6, 50, 50, 94, { bl: 5 }), zIndex: 0 },
          { ...rectCell(50, 50, 94, 94, { br: 5 }), zIndex: 0 },
          circleCell(50, 50, 16, 1),
        ],
      },
      {
        id: 'funky/tg-lay-094',
        category: 'funky',
        label: 'Triple Arches',
        src: encodeURI('/layout/Funky/tg-lay-094.svg'),
        strokeMode: 'framed',
        cells: [
          {
            d: 'M 8 90 L 8 28 A 12 12 0 0 1 32 28 L 32 90 Z',
            bbox: { x: 8, y: 16, width: 24, height: 74 },
          },
          {
            d: 'M 38 90 L 38 22 A 12 12 0 0 1 62 22 L 62 90 Z',
            bbox: { x: 38, y: 10, width: 24, height: 80 },
          },
          {
            d: 'M 68 90 L 68 28 A 12 12 0 0 1 92 28 L 92 90 Z',
            bbox: { x: 68, y: 16, width: 24, height: 74 },
          },
        ],
      },
    ],
  },
  {
    id: 'pro',
    label: 'Pro',
    items: [
      {
        id: 'pro/tg-lay-042',
        category: 'pro',
        label: '3-Way Heart',
        src: encodeURI('/layout/pro/tg-lay-042.svg'),
        strokeMode: 'grid',
        cells: [
          {
            d: 'M 50 44 L 12.24 44 C 10.69 39.52 10 35.19 10 31 C 10 17 21 8 34 8 C 42 8 47 13 50 19 L 50 44 Z',
            bbox: { x: 10, y: 8, width: 40, height: 36 },
          },
          {
            d: 'M 12.24 44 L 50 44 L 50 86 C 27.86 70.5 16.61 56.63 12.24 44 Z',
            bbox: { x: 12.24, y: 44, width: 37.76, height: 42 },
          },
          {
            d: 'M 50 19 C 53 13 58 8 66 8 C 79 8 90 17 90 31 C 90 47 80 65 50 86 L 50 19 Z',
            bbox: { x: 50, y: 8, width: 40, height: 78 },
          },
        ],
      },
      {
        id: 'pro/tg-lay-046',
        category: 'pro',
        label: 'Circle Trio',
        src: encodeURI('/layout/pro/tg-lay-046.svg'),
        strokeMode: 'grid',
        cells: [
          {
            d: 'M 50 50 L 50 6 A 44 44 0 0 1 88.1 72 L 50 50 Z',
            bbox: { x: 50, y: 6, width: 44, height: 66 },
          },
          {
            d: 'M 50 50 L 88.1 72 A 44 44 0 0 1 11.9 72 L 50 50 Z',
            bbox: { x: 11.9, y: 50, width: 76.2, height: 44 },
          },
          {
            d: 'M 50 50 L 11.9 72 A 44 44 0 0 1 50 6 L 50 50 Z',
            bbox: { x: 6, y: 6, width: 44, height: 66 },
          },
        ],
      },
      {
        id: 'pro/tg-lay-057',
        category: 'pro',
        label: 'Diagonal Cross',
        src: encodeURI('/layout/pro/tg-lay-057.svg'),
        strokeMode: 'grid',
        cells: [
          {
            d: 'M 11 6 L 40 6 L 50 50 L 6 64 L 6 11 Q 6 6 11 6 Z',
            bbox: { x: 6, y: 6, width: 44, height: 58 },
          },
          {
            d: 'M 40 6 L 89 6 Q 94 6 94 11 L 94 36 L 50 50 Z',
            bbox: { x: 40, y: 6, width: 54, height: 44 },
          },
          {
            d: 'M 6 64 L 50 50 L 60 94 L 11 94 Q 6 94 6 89 Z',
            bbox: { x: 6, y: 50, width: 54, height: 44 },
          },
          {
            d: 'M 50 50 L 94 36 L 94 89 Q 94 94 89 94 L 60 94 Z',
            bbox: { x: 50, y: 36, width: 44, height: 58 },
          },
        ],
      },
      {
        id: 'pro/tg-lay-301',
        category: 'pro',
        label: 'Organic Silhouette',
        src: encodeURI('/layout/pro/tg-lay-301.svg'),
        strokeMode: 'framed',
        cells: [
          {
            d: 'M 52 10 C 42 10 35 16 34 25 C 28 27 25 32 28 37 C 23 41 25 48 32 51 C 33 58 27 64 20 68 C 13 72 12 80 18 85 C 28 91 58 92 74 87 C 80 85 81 78 76 72 C 70 65 65 56 67 45 C 70 30 64 10 52 10 Z',
            bbox: { x: 14, y: 10, width: 66, height: 81 },
          },
        ],
      },
      {
        id: 'pro/tg-lay-311',
        category: 'pro',
        label: 'Double Arch',
        src: encodeURI('/layout/pro/tg-lay-311.svg'),
        strokeMode: 'framed',
        cells: [
          {
            d: 'M 6 76 L 6 12 Q 6 6 12 6 L 88 6 Q 94 6 94 12 L 94 76 L 72 76 L 72 44 A 22 22 0 0 0 28 44 L 28 76 Z',
            bbox: { x: 6, y: 6, width: 88, height: 70 },
            zIndex: 0,
          },
          {
            d: 'M 34 88 L 34 44 A 16 16 0 0 1 66 44 L 66 88 Z',
            bbox: { x: 34, y: 28, width: 32, height: 60 },
            zIndex: 1,
          },
        ],
      },
      {
        id: 'pro/tg-lay-348',
        category: 'pro',
        label: '7-Circle Bloom',
        src: encodeURI('/layout/pro/tg-lay-348.svg'),
        strokeMode: 'framed',
        cells: CELLS_LAY_348,
      },
    ],
  },
]

export function findCollageTemplate(templateId: string): CollageTemplateItem | null {
  for (const cat of COLLAGE_CATEGORIES) {
    const found = cat.items.find((item) => item.id === templateId)
    if (found) return found
  }
  return null
}

export const COLLAGE_ASPECT_RATIOS: Array<{
  id: string
  label: string
  ratio: number
  width: number
  height: number
}> = [
  { id: '1:1', label: '1:1', ratio: 1, width: 1200, height: 1200 },
  { id: '4:3', label: '4:3', ratio: 4 / 3, width: 1280, height: 960 },
  { id: '3:4', label: '3:4', ratio: 3 / 4, width: 960, height: 1280 },
  { id: '16:9', label: '16:9', ratio: 16 / 9, width: 1280, height: 720 },
  { id: '9:16', label: '9:16', ratio: 9 / 16, width: 720, height: 1280 },
]
