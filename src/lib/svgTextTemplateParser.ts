import type { TextTemplateItem } from '@/lib/textTemplates'
import {
  DEFAULT_TEXT_SHADOW,
  type GraphicColorSlot,
  type TextAlign,
  type TextDraftSettings,
  type TextGraphicObject,
  type TextObject,
  type TextShadowConfig,
} from '@/types/editor'

type Matrix2D = [number, number, number, number, number, number]

const IDENTITY: Matrix2D = [1, 0, 0, 1, 0, 0]

function mulMatrix(m1: Matrix2D, m2: Matrix2D): Matrix2D {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ]
}

function applyMatrix(m: Matrix2D, x: number, y: number): { x: number; y: number } {
  return {
    x: m[0] * x + m[2] * y + m[4],
    y: m[1] * x + m[3] * y + m[5],
  }
}

function parseTransformAttr(raw: string | null): Matrix2D {
  if (!raw) return IDENTITY
  let current: Matrix2D = IDENTITY
  const regex = /(translate|rotate|scale)\(([^)]+)\)/gi
  let match: RegExpExecArray | null
  while ((match = regex.exec(raw)) !== null) {
    const fn = match[1].toLowerCase()
    const nums = match[2]
      .trim()
      .split(/[\s,]+/)
      .map(Number)
      .filter((n) => !Number.isNaN(n))
    if (fn === 'translate' && nums.length >= 1) {
      const tx = nums[0]
      const ty = nums[1] ?? 0
      current = mulMatrix(current, [1, 0, 0, 1, tx, ty])
    } else if (fn === 'scale' && nums.length >= 1) {
      const sx = nums[0]
      const sy = nums[1] ?? sx
      current = mulMatrix(current, [sx, 0, 0, sy, 0, 0])
    } else if (fn === 'rotate' && nums.length >= 1) {
      const rad = (nums[0] * Math.PI) / 180
      const cos = Math.cos(rad)
      const sin = Math.sin(rad)
      const cx = nums[1] ?? 0
      const cy = nums[2] ?? 0
      let rot: Matrix2D = [cos, sin, -sin, cos, 0, 0]
      if (cx !== 0 || cy !== 0) {
        rot = mulMatrix(mulMatrix([1, 0, 0, 1, cx, cy], rot), [1, 0, 0, 1, -cx, -cy])
      }
      current = mulMatrix(current, rot)
    }
  }
  return current
}

function getInheritedAttr(el: Element, attr: string): string | null {
  let node: Element | null = el
  while (node && node.tagName.toLowerCase() !== 'svg') {
    const val = node.getAttribute(attr)
    if (val !== null && val !== '') return val
    node = node.parentElement
  }
  return node?.getAttribute(attr) ?? null
}

function getCumulativeMatrix(el: Element): Matrix2D {
  const chain: Element[] = []
  let node: Element | null = el
  while (node && node.tagName.toLowerCase() !== 'svg') {
    chain.unshift(node)
    node = node.parentElement
  }
  return chain.reduce<Matrix2D>(
    (acc, cur) => mulMatrix(acc, parseTransformAttr(cur.getAttribute('transform'))),
    IDENTITY,
  )
}

function resolveFillColor(svgRoot: Element, rawFill: string | null): string {
  if (!rawFill || rawFill === 'none') return '#1e293b'
  const urlMatch = rawFill.match(/^url\(#([^)]+)\)$/)
  if (urlMatch) {
    const grad = svgRoot.querySelector(`#${CSS.escape(urlMatch[1])}`)
    const stopColor = grad?.querySelector('stop')?.getAttribute('stop-color')
    if (stopColor) return normalizeHexColor(stopColor) ?? '#1e293b'
    return '#1e293b'
  }
  return normalizeHexColor(rawFill) ?? rawFill
}

const NAMED_COLORS: Record<string, string> = {
  black: '#000000',
  white: '#ffffff',
  red: '#ff0000',
  green: '#008000',
  blue: '#0000ff',
  yellow: '#ffff00',
  orange: '#ffa500',
  pink: '#ffc0cb',
  purple: '#800080',
  gray: '#808080',
  grey: '#808080',
}

export function normalizeHexColor(raw: string | null | undefined): string | null {
  if (!raw) return null
  const val = raw.trim().toLowerCase()
  if (!val || val === 'none' || val === 'transparent' || val === 'currentcolor' || val.startsWith('url(')) {
    return null
  }
  if (/^#[0-9a-f]{6}$/.test(val)) return val
  if (/^#[0-9a-f]{3}$/.test(val)) {
    return `#${val[1]}${val[1]}${val[2]}${val[2]}${val[3]}${val[3]}`
  }
  if (/^#[0-9a-f]{8}$/.test(val)) return val.slice(0, 7)
  if (NAMED_COLORS[val]) return NAMED_COLORS[val]
  const rgbMatch = val.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/)
  if (rgbMatch) {
    const toHex = (n: string) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0')
    return `#${toHex(rgbMatch[1])}${toHex(rgbMatch[2])}${toHex(rgbMatch[3])}`
  }
  return null
}

function parseStyleProp(style: string | null, prop: string): string | null {
  if (!style) return null
  const match = style.match(new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, 'i'))
  return match ? match[1].trim() : null
}

function setStyleProp(style: string, prop: string, value: string): string {
  const regex = new RegExp(`(^|;)\\s*${prop}\\s*:[^;]*`, 'gi')
  if (regex.test(style)) {
    return style.replace(regex, `$1 ${prop}: ${value}`).trim()
  }
  return style
}

export function recolorSvgMarkup(baseSvgMarkup: string, colorSlots: GraphicColorSlot[]): string {
  const doc = new DOMParser().parseFromString(baseSvgMarkup, 'image/svg+xml')
  const svgRoot = doc.documentElement
  const colorMap = new Map<string, string>()
  colorSlots.forEach((slot) => {
    colorMap.set(slot.original.toLowerCase(), slot.current)
  })

  const replaceIfMapped = (raw: string | null): string | null => {
    const norm = normalizeHexColor(raw)
    if (!norm) return null
    return colorMap.get(norm) ?? null
  }

  svgRoot.querySelectorAll('*').forEach((el) => {
    if (el.closest('filter')) return
    for (const attr of ['fill', 'stroke', 'stop-color'] as const) {
      const next = replaceIfMapped(el.getAttribute(attr))
      if (next) el.setAttribute(attr, next)
    }
    const style = el.getAttribute('style')
    if (style) {
      let updatedStyle = style
      for (const prop of ['fill', 'stroke', 'stop-color']) {
        const next = replaceIfMapped(parseStyleProp(updatedStyle, prop))
        if (next) updatedStyle = setStyleProp(updatedStyle, prop, next)
      }
      if (updatedStyle !== style) el.setAttribute('style', updatedStyle)
    }
  })

  const serialized = new XMLSerializer().serializeToString(svgRoot)
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`
}

const SHAPE_SELECTOR = 'path, rect, circle, ellipse, polygon, polyline, line'

function measureTightGraphicBox(
  decorClone: Element,
  fallbackW: number,
  fallbackH: number,
): { x: number; y: number; width: number; height: number } {
  if (typeof document === 'undefined') {
    return { x: 0, y: 0, width: fallbackW, height: fallbackH }
  }
  const wrapper = document.createElement('div')
  wrapper.style.cssText =
    'position:fixed;left:-99999px;top:-99999px;width:0;height:0;overflow:hidden;visibility:hidden;pointer-events:none;'
  const cloned = decorClone.cloneNode(true) as SVGSVGElement
  cloned.setAttribute('viewBox', `0 0 ${fallbackW} ${fallbackH}`)
  cloned.setAttribute('width', String(fallbackW))
  cloned.setAttribute('height', String(fallbackH))
  wrapper.appendChild(cloned)
  document.body.appendChild(wrapper)

  try {
    const bbox = cloned.getBBox()
    if (bbox && bbox.width > 0.5 && bbox.height > 0.5) {
      const pad = 10
      return {
        x: bbox.x - pad,
        y: bbox.y - pad,
        width: bbox.width + pad * 2,
        height: bbox.height + pad * 2,
      }
    }
  } catch {
    // Fallback to template dimensions if getBBox fails
  } finally {
    wrapper.remove()
  }
  return { x: 0, y: 0, width: fallbackW, height: fallbackH }
}

function prepareDecorGraphic(
  decorClone: Element,
  templateWidth: number,
  templateHeight: number,
): {
  baseSvgMarkup: string
  src: string
  colorSlots: GraphicColorSlot[]
  box: { x: number; y: number; width: number; height: number }
} {
  const shapes = Array.from(decorClone.querySelectorAll(SHAPE_SELECTOR)).filter(
    (el) => !el.closest('defs'),
  )

  const fillColors = new Set<string>()
  const strokeColors = new Set<string>()
  const orderedColors: Array<{ hex: string; role: 'fill' | 'stroke' }> = []

  const addColor = (hex: string | null, role: 'fill' | 'stroke') => {
    if (!hex) return
    if (role === 'fill') fillColors.add(hex)
    else strokeColors.add(hex)
    if (!orderedColors.some((c) => c.hex === hex)) {
      orderedColors.push({ hex, role })
    }
  }

  const collectGradientOrColor = (raw: string | null, role: 'fill' | 'stroke') => {
    if (!raw || raw === 'none') return
    const urlMatch = raw.match(/^url\(#([^)]+)\)$/)
    if (urlMatch) {
      const grad = decorClone.querySelector(`#${CSS.escape(urlMatch[1])}`)
      grad?.querySelectorAll('stop').forEach((stop) => {
        const stopColor =
          stop.getAttribute('stop-color') ?? parseStyleProp(stop.getAttribute('style'), 'stop-color')
        addColor(normalizeHexColor(stopColor), role)
      })
      return
    }
    addColor(normalizeHexColor(raw), role)
  }

  // Materialize inherited fill & stroke directly onto visible shapes so <g> text colors don't leak
  shapes.forEach((shape) => {
    const ownFill = shape.getAttribute('fill') ?? parseStyleProp(shape.getAttribute('style'), 'fill')
    const ownStroke =
      shape.getAttribute('stroke') ?? parseStyleProp(shape.getAttribute('style'), 'stroke')
    const effectiveFill = ownFill ?? getInheritedAttr(shape, 'fill')
    const effectiveStroke = ownStroke ?? getInheritedAttr(shape, 'stroke')

    if (!ownFill && effectiveFill) {
      shape.setAttribute('fill', effectiveFill)
    }
    if (!ownStroke && effectiveStroke) {
      shape.setAttribute('stroke', effectiveStroke)
    }

    collectGradientOrColor(effectiveFill, 'fill')
    collectGradientOrColor(effectiveStroke, 'stroke')
  })

  // Clean inherited presentation attributes off <g> wrappers inside decorClone
  decorClone.querySelectorAll('g').forEach((g) => {
    g.removeAttribute('fill')
    g.removeAttribute('stroke')
    g.removeAttribute('font-family')
    g.removeAttribute('font-size')
    g.removeAttribute('font-weight')
    g.removeAttribute('letter-spacing')
  })

  const box = measureTightGraphicBox(decorClone, templateWidth, templateHeight)
  decorClone.setAttribute('viewBox', `${box.x} ${box.y} ${box.width} ${box.height}`)
  decorClone.setAttribute('width', String(box.width))
  decorClone.setAttribute('height', String(box.height))

  const colorSlots: GraphicColorSlot[] = orderedColors.map(({ hex }, index) => {
    let label = `Color ${index + 1}`
    if (orderedColors.length === 1) {
      label = 'Color'
    } else if (orderedColors.length === 2) {
      const onlyFill = fillColors.has(hex) && !strokeColors.has(hex)
      const onlyStroke = strokeColors.has(hex) && !fillColors.has(hex)
      if (onlyFill) label = 'Fill'
      else if (onlyStroke) label = 'Border'
    }
    return {
      original: hex,
      current: hex,
      label,
    }
  })

  const serialized = new XMLSerializer().serializeToString(decorClone)
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`
  return { baseSvgMarkup: serialized, src, colorSlots, box }
}

let measureCtx: CanvasRenderingContext2D | null = null

function measureTextLineWidth(params: {
  text: string
  fontSize: number
  fontFamily: string
  fontWeight: 'normal' | 'bold'
  fontStyle: 'normal' | 'italic'
  letterSpacingPx: number
}): number {
  const { text, fontSize, fontFamily, fontWeight, fontStyle, letterSpacingPx } = params
  const extraSpacing = Math.max(0, (text.length - 1) * letterSpacingPx)
  if (typeof document !== 'undefined') {
    if (!measureCtx) {
      measureCtx = document.createElement('canvas').getContext('2d')
    }
    if (measureCtx) {
      measureCtx.font = `${fontStyle} ${fontWeight} ${fontSize}px ${fontFamily}`
      const measured = measureCtx.measureText(text).width
      if (measured > 0) {
        return measured + extraSpacing + Math.max(8, fontSize * 0.45)
      }
    }
  }
  return text.length * fontSize * 0.72 + extraSpacing + Math.max(8, fontSize * 0.7)
}

function resolveFilterShadow(
  svgRoot: Element,
  rawFilter: string | null,
  scale: number,
  fallbackShadow: TextShadowConfig,
): TextShadowConfig {
  if (fallbackShadow.enabled) return { ...fallbackShadow }
  if (!rawFilter) return { ...DEFAULT_TEXT_SHADOW }
  const urlMatch = rawFilter.match(/^url\(#([^)]+)\)$/)
  if (!urlMatch) return { ...DEFAULT_TEXT_SHADOW }
  const filterEl = svgRoot.querySelector(`#${CSS.escape(urlMatch[1])}`)
  const dropEl = filterEl?.querySelector('feDropShadow')
  if (!dropEl) return { ...DEFAULT_TEXT_SHADOW }

  const dx = Number(dropEl.getAttribute('dx') ?? 0)
  const dy = Number(dropEl.getAttribute('dy') ?? 2)
  const stdDev = Number(dropEl.getAttribute('stdDeviation') ?? 2)
  const floodColor = dropEl.getAttribute('flood-color') || '#000000'
  return {
    enabled: true,
    color: floodColor,
    blur: Math.max(0, Math.round(stdDev * 2 * scale)),
    offsetX: Math.round(dx * scale),
    offsetY: Math.round(dy * scale),
  }
}

function resolveTextPathAnchor(
  svgRoot: Element,
  textEl: Element,
): { x: number; y: number; textAnchor: string | null } | null {
  const tp = textEl.querySelector('textPath')
  if (!tp) return null
  const href = tp.getAttribute('href') || tp.getAttribute('xlink:href')
  const pathId = href?.replace(/^#/, '')
  if (!pathId) return null
  const pathEl = svgRoot.querySelector(`#${CSS.escape(pathId)}`)
  const d = pathEl?.getAttribute('d') ?? ''
  // Parse arc or line path: M x1,y1 A rx,ry ... x2,y2
  const arcMatch = d.match(
    /M\s*(-?[\d.]+)[\s,]+(-?[\d.]+)\s*A\s*(-?[\d.]+)[\s,]+(-?[\d.]+)[\s,]+-?[\d.]+[\s,]+-?[\d.]+[\s,]+(\d)[\s,]+(-?[\d.]+)[\s,]+(-?[\d.]+)/i,
  )
  if (arcMatch) {
    const x1 = Number(arcMatch[1])
    const y1 = Number(arcMatch[2])
    const ry = Number(arcMatch[4])
    const sweep = Number(arcMatch[5])
    const x2 = Number(arcMatch[6])
    const y2 = Number(arcMatch[7])
    const midX = (x1 + x2) / 2
    const baseMidY = (y1 + y2) / 2
    const midY = sweep === 1 ? baseMidY - ry * 0.42 : baseMidY + ry * 0.42
    return {
      x: midX,
      y: midY,
      textAnchor: tp.getAttribute('text-anchor') ?? getInheritedAttr(textEl, 'text-anchor'),
    }
  }
  const nums = d.match(/-?[\d.]+/g)?.map(Number) ?? []
  if (nums.length >= 4) {
    return {
      x: (nums[0] + nums[nums.length - 2]) / 2,
      y: (nums[1] + nums[nums.length - 1]) / 2,
      textAnchor: tp.getAttribute('text-anchor') ?? getInheritedAttr(textEl, 'text-anchor'),
    }
  }
  return null
}

function normalizeFontFamily(raw: string | null, fallback: string): string {
  if (!raw) return fallback
  const lower = raw.toLowerCase()
  if (lower.includes('playfair')) return "'Playfair Display', Georgia, serif"
  if (lower.includes('great vibes')) return "'Great Vibes', cursive"
  if (lower.includes('pacifico')) return "'Pacifico', cursive"
  if (lower.includes('fredoka')) return "'Fredoka', sans-serif"
  if (lower.includes('bebas')) return "'Bebas Neue', sans-serif"
  if (lower.includes('caveat')) return "'Caveat', cursive"
  if (lower.includes('arial black')) return 'Arial Black, sans-serif'
  if (lower.includes('arial')) return 'Arial, sans-serif'
  if (lower.includes('georgia')) return 'Georgia, serif'
  if (lower.includes('impact')) return 'Impact, sans-serif'
  if (lower.includes('monospace')) return 'Courier New, monospace'
  if (lower.includes('inter')) return 'Inter, sans-serif'
  return raw
}

export async function parseSvgTemplateForCanvas(params: {
  template: TextTemplateItem
  imageWidth: number
  imageHeight: number
  textDraft: TextDraftSettings
}): Promise<{ texts: TextObject[]; graphic: TextGraphicObject | null }> {
  const { template, imageWidth, imageHeight, textDraft } = params

  const aspect = template.width / Math.max(1, template.height)
  const targetW = Math.min(imageWidth * 0.78, Math.max(180, imageWidth * 0.5))
  let width = targetW
  let height = width / aspect
  if (height > imageHeight * 0.7) {
    height = imageHeight * 0.7
    width = height * aspect
  }
  const scale = width / Math.max(1, template.width)
  const originX = Math.max(8, (imageWidth - width) / 2)
  const originY = Math.max(8, (imageHeight - height) / 2)

  const response = await fetch(template.src)
  if (!response.ok) {
    throw new Error(`Failed to load text template: ${template.src}`)
  }
  const svgRaw = await response.text()
  const doc = new DOMParser().parseFromString(svgRaw, 'image/svg+xml')
  const svgRoot = doc.documentElement

  // Build decoration-only SVG graphic if non-text visible shapes exist
  let graphic: TextGraphicObject | null = null
  const decorClone = svgRoot.cloneNode(true) as Element
  decorClone.querySelectorAll('text').forEach((node) => node.remove())
  const hasVisibleDecor = Array.from(
    decorClone.querySelectorAll('path, rect, circle, ellipse, polygon, polyline, line'),
  ).some((el) => !el.closest('defs'))

  const baseId = `tpl-${Date.now()}`
  const groupId = baseId

  if (hasVisibleDecor) {
    const prepared = prepareDecorGraphic(decorClone, template.width, template.height)
    graphic = {
      id: `${baseId}-bg`,
      src: prepared.src,
      label: `${template.label} (Art)`,
      groupId,
      groupLabel: template.label,
      baseSvgMarkup: prepared.baseSvgMarkup,
      colorSlots: prepared.colorSlots,
      x: originX + prepared.box.x * scale,
      y: originY + prepared.box.y * scale,
      width: Math.max(12, prepared.box.width * scale),
      height: Math.max(12, prepared.box.height * scale),
      rotation: 0,
      opacity: textDraft.opacity,
      shadow: { ...textDraft.shadow },
    }
  }

  const textNodes = Array.from(svgRoot.querySelectorAll('text'))
  const parsedTexts: TextObject[] = []

  textNodes.forEach((el, index) => {
    const rawContent = (el.textContent ?? '').replace(/\s+/g, ' ').trim()
    if (!rawContent) return

    const matrix = getCumulativeMatrix(el)
    const matrixScale = Math.max(0.25, Math.hypot(matrix[2], matrix[3]))
    const angleDeg = (Math.atan2(matrix[1], matrix[0]) * 180) / Math.PI

    const tpAnchor = resolveTextPathAnchor(svgRoot, el)
    const rawX = tpAnchor ? tpAnchor.x : Number(el.getAttribute('x') ?? 0)
    const rawY = tpAnchor ? tpAnchor.y : Number(el.getAttribute('y') ?? 0)
    const anchor = applyMatrix(matrix, rawX, rawY)

    const svgFontSize = Number(getInheritedAttr(el, 'font-size') ?? 16)
    const fontSize = Math.max(6, Math.round(svgFontSize * matrixScale * scale))
    const fontFamily = normalizeFontFamily(
      getInheritedAttr(el, 'font-family'),
      textDraft.fontFamily,
    )

    const rawWeight = (getInheritedAttr(el, 'font-weight') ?? 'normal').toLowerCase()
    const numWeight = Number(rawWeight)
    const fontWeight: 'normal' | 'bold' =
      rawWeight === 'bold' || (!Number.isNaN(numWeight) && numWeight >= 600) ? 'bold' : 'normal'

    const rawStyle = (getInheritedAttr(el, 'font-style') ?? 'normal').toLowerCase()
    const fontStyle: 'normal' | 'italic' = rawStyle === 'italic' ? 'italic' : 'normal'

    const rawDeco = (getInheritedAttr(el, 'text-decoration') ?? '').toLowerCase()
    const underline = rawDeco.includes('underline')

    const rawAnchor = (
      tpAnchor?.textAnchor ??
      getInheritedAttr(el, 'text-anchor') ??
      'start'
    ).toLowerCase()
    const textAlign: TextAlign =
      rawAnchor === 'middle' ? 'center' : rawAnchor === 'end' ? 'right' : 'left'

    const fill = resolveFillColor(svgRoot, getInheritedAttr(el, 'fill'))
    const rawStroke = getInheritedAttr(el, 'stroke')
    const strokeHex = normalizeHexColor(rawStroke)
    const rawStrokeWidth = Number(getInheritedAttr(el, 'stroke-width') ?? 0)
    const strokeWidth =
      strokeHex && !Number.isNaN(rawStrokeWidth) && rawStrokeWidth > 0
        ? Math.max(0.5, Number((rawStrokeWidth * matrixScale * scale).toFixed(2)))
        : undefined
    const paintOrder = (getInheritedAttr(el, 'paint-order') ?? '').toLowerCase()
    const paintFirst: 'fill' | 'stroke' | undefined =
      strokeHex && strokeWidth ? (paintOrder.includes('stroke') ? 'stroke' : 'fill') : undefined

    const rawOpacity = Number(getInheritedAttr(el, 'opacity') ?? 1)
    const opacity = Number.isNaN(rawOpacity)
      ? 100
      : Math.max(5, Math.min(100, Math.round(rawOpacity * 100)))

    const shadow = resolveFilterShadow(
      svgRoot,
      getInheritedAttr(el, 'filter'),
      scale,
      textDraft.shadow,
    )

    const letterSpacing = Number(getInheritedAttr(el, 'letter-spacing') ?? 0)
    const validLetterSpacing = Number.isNaN(letterSpacing) ? 0 : letterSpacing
    const charSpacing =
      validLetterSpacing !== 0
        ? Math.round((validLetterSpacing / Math.max(1, svgFontSize)) * 1000)
        : undefined

    const estWidth = Math.max(
      fontSize * 0.9,
      measureTextLineWidth({
        text: rawContent,
        fontSize,
        fontFamily,
        fontWeight,
        fontStyle,
        letterSpacingPx: validLetterSpacing * matrixScale * scale,
      }),
    )

    const localDx = textAlign === 'center' ? -estWidth / 2 : textAlign === 'right' ? -estWidth : 0
    const localDy = -fontSize * 0.92
    const rad = (angleDeg * Math.PI) / 180
    const cos = Math.cos(rad)
    const sin = Math.sin(rad)

    const boxX = originX + anchor.x * scale + (localDx * cos - localDy * sin)
    const boxY = originY + anchor.y * scale + (localDx * sin + localDy * cos)

    parsedTexts.push({
      id: `${baseId}-t${index}`,
      groupId,
      groupLabel: template.label,
      x: boxX,
      y: boxY,
      width: estWidth,
      rotation: Math.round(angleDeg),
      text: rawContent,
      fontSize,
      fontFamily,
      fontWeight,
      fontStyle,
      underline,
      textAlign,
      fill,
      ...(strokeHex && strokeWidth ? { stroke: strokeHex, strokeWidth, paintFirst } : {}),
      ...(charSpacing !== undefined ? { charSpacing } : {}),
      opacity,
      shadow,
    })
  })

  return { texts: parsedTexts, graphic }
}
