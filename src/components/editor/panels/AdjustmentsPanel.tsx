'use client'

import {
  Brush,
  Check,
  ChevronDown,
  ChevronUp,
  Eraser,
  Eye,
  Film,
  Focus,
  Grid3x3,
  Layers,
  Minus,
  Moon,
  Palette,
  Plus,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Triangle,
  X,
} from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import {
  hasPendingAdjustments,
  renderProcessedDataUrl,
} from '@/lib/imageProcessing/adjustments'
import { renderCollageImage } from '@/lib/imageProcessing/collage'
import { useEditorStore } from '@/store/editorStore'
import {
  DEFAULT_ADJUSTMENTS,
  DEFAULT_FILTER,
  DEFAULT_FRAME,
  type CollageState,
  type ImageAdjustments,
  type MosaicPattern,
} from '@/types/editor'
import { RangeSlider } from '../ui/RangeSlider'

type SliderField = {
  key: Exclude<keyof ImageAdjustments, 'invert' | 'straighten'>
  label: string
  min: number
  max: number
  step?: number
  defaultValue: number
  unit?: string
  trackTint?: 'temperature' | 'tint'
}

const LIGHT_CONTROLS: SliderField[] = [
  { key: 'brightness', label: 'Brightness', min: -100, max: 100, defaultValue: 0 },
  { key: 'contrast', label: 'Contrast', min: -100, max: 100, defaultValue: 0 },
  { key: 'exposure', label: 'Exposure', min: -100, max: 100, defaultValue: 0 },
  { key: 'highlights', label: 'Highlights', min: -100, max: 100, defaultValue: 0 },
  { key: 'shadows', label: 'Shadows', min: -100, max: 100, defaultValue: 0 },
]

const COLOR_CONTROLS: SliderField[] = [
  { key: 'saturation', label: 'Saturation', min: -100, max: 100, defaultValue: 0 },
  {
    key: 'temperature',
    label: 'Temperature',
    min: -100,
    max: 100,
    defaultValue: 0,
    trackTint: 'temperature',
  },
  {
    key: 'tint',
    label: 'Tint',
    min: -100,
    max: 100,
    defaultValue: 0,
    trackTint: 'tint',
  },
]

const DETAIL_CONTROLS: SliderField[] = [
  { key: 'sharpness', label: 'Sharpness', min: 0, max: 100, defaultValue: 0 },
  { key: 'blur', label: 'Blur', min: 0, max: 20, step: 0.5, defaultValue: 0, unit: 'px' },
  { key: 'opacity', label: 'Opacity', min: 10, max: 100, defaultValue: 100, unit: '%' },
]

const STRUCTURE_CONTROLS: SliderField[] = [
  { key: 'detail', label: 'Detail', min: 0, max: 100, defaultValue: 0 },
  { key: 'gradation', label: 'Gradation', min: -100, max: 100, defaultValue: 0 },
]

const VIGNETTE_CONTROLS: SliderField[] = [
  { key: 'vignette', label: 'Intensity', min: 0, max: 100, defaultValue: 0 },
]

const FILM_GRAIN_CONTROLS: SliderField[] = [
  { key: 'grainIntensity', label: 'Intensity', min: 0, max: 100, defaultValue: 0, unit: '%' },
  { key: 'grainRoughness', label: 'Roughness', min: 0, max: 100, defaultValue: 50, unit: '%' },
]

const MOSAIC_PATTERNS: Array<{ id: MosaicPattern; label: string }> = [
  { id: 'square', label: 'Square' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'hexagon', label: 'Hexagon' },
]

function BlurSectionIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="5.5" opacity="0.75" />
      <circle cx="12" cy="12" r="8.8" strokeDasharray="2.5 2.5" opacity="0.6" />
    </svg>
  )
}

function MosaicPatternPreview({ pattern }: { pattern: MosaicPattern }) {
  if (pattern === 'square') {
    const shades = [
      '#cbd5e1', '#94a3b8', '#64748b', '#475569',
      '#64748b', '#e2e8f0', '#334155', '#94a3b8',
      '#475569', '#94a3b8', '#cbd5e1', '#64748b',
      '#334155', '#64748b', '#94a3b8', '#e2e8f0',
    ]
    return (
      <svg viewBox="0 0 40 40" className="h-full w-full">
        {shades.map((fill, idx) => (
          <rect
            key={idx}
            x={(idx % 4) * 10}
            y={Math.floor(idx / 4) * 10}
            width="10.2"
            height="10.2"
            fill={fill}
          />
        ))}
      </svg>
    )
  }

  if (pattern === 'triangle') {
    const shades = ['#94a3b8', '#475569', '#cbd5e1', '#64748b', '#e2e8f0', '#334155']
    const polys: Array<{ pts: string; fill: string }> = []
    for (let r = 0; r < 4; r++) {
      const y0 = r * 10
      const y1 = y0 + 10
      for (let c = 0; c < 8; c++) {
        const x = c * 5
        const up = (r + c) % 2 === 0
        const pts = up
          ? `${x},${y0} ${x - 5},${y1} ${x + 5},${y1}`
          : `${x - 5},${y0} ${x + 5},${y0} ${x},${y1}`
        polys.push({ pts, fill: shades[(r * 5 + c * 3) % shades.length] })
      }
    }
    return (
      <svg viewBox="0 0 40 40" className="h-full w-full">
        {polys.map((p, idx) => (
          <polygon key={idx} points={p.pts} fill={p.fill} />
        ))}
      </svg>
    )
  }

  const hexShades = ['#64748b', '#94a3b8', '#475569', '#cbd5e1', '#334155', '#e2e8f0']
  const hexes: Array<{ cx: number; cy: number; fill: string }> = []
  const rad = 6.5
  const hexW = Math.sqrt(3) * rad
  for (let r = 0; r < 5; r++) {
    const cy = r * (1.5 * rad)
    const offset = r % 2 === 1 ? hexW / 2 : 0
    for (let c = 0; c < 5; c++) {
      hexes.push({
        cx: c * hexW + offset,
        cy,
        fill: hexShades[(r * 4 + c * 3) % hexShades.length],
      })
    }
  }
  return (
    <svg viewBox="0 0 40 40" className="h-full w-full">
      {hexes.map((h, idx) => {
        const pts = Array.from({ length: 6 }, (_, k) => {
          const a = (Math.PI / 180) * (60 * k - 30)
          return `${(h.cx + rad * Math.cos(a)).toFixed(1)},${(h.cy + rad * Math.sin(a)).toFixed(1)}`
        }).join(' ')
        return <polygon key={idx} points={pts} fill={h.fill} />
      })}
    </svg>
  )
}

type SectionCardProps = {
  title: string
  icon: ReactNode
  open: boolean
  onToggle: () => void
  activeCount?: number
  onResetSection?: () => void
  children: ReactNode
}

function SectionCard({
  title,
  icon,
  open,
  onToggle,
  activeCount = 0,
  onResetSection,
  children,
}: SectionCardProps) {
  return (
    <section
      className={`rounded-xl border transition ${
        open
          ? 'border-slate-200/90 bg-slate-50/75 dark:border-slate-800 dark:bg-slate-800/35'
          : 'border-slate-200/70 bg-white hover:border-slate-300 dark:border-slate-800/80 dark:bg-slate-900/40 dark:hover:border-slate-700'
      }`}
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2.5">
        <button
          type="button"
          onClick={onToggle}
          className="flex flex-1 cursor-pointer items-center gap-2 text-left text-xs font-semibold text-slate-800 dark:text-slate-100"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400">
            {icon}
          </span>
          <span className="truncate">{title}</span>
          {activeCount > 0 && (
            <span className="rounded-full bg-teal-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-teal-700 dark:bg-teal-500/20 dark:text-teal-300">
              {activeCount}
            </span>
          )}
        </button>

        <div className="flex items-center gap-1">
          {activeCount > 0 && onResetSection && (
            <button
              type="button"
              onClick={onResetSection}
              title={`Reset ${title}`}
              aria-label={`Reset ${title}`}
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700/70 dark:hover:text-slate-200"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggle}
            aria-label={open ? `Collapse ${title}` : `Expand ${title}`}
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700/70 dark:hover:text-slate-200"
          >
            {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="flex flex-col gap-3 border-t border-slate-200/70 px-3 pb-3.5 pt-3 dark:border-slate-800/80">
          {children}
        </div>
      )}
    </section>
  )
}

function countModified(fields: SliderField[], adjustments: ImageAdjustments): number {
  return fields.reduce(
    (acc, field) => (adjustments[field.key] !== field.defaultValue ? acc + 1 : acc),
    0,
  )
}

function resetFields(
  fields: SliderField[],
  setAdjustments: (partial: Partial<ImageAdjustments>) => void,
) {
  const patch: Partial<ImageAdjustments> = {}
  fields.forEach((field) => {
    patch[field.key] = field.defaultValue
  })
  setAdjustments(patch)
}

function MobileAdjustmentIcon({
  fieldKey,
}: {
  fieldKey: Exclude<keyof ImageAdjustments, 'invert' | 'straighten'>
}) {
  switch (fieldKey) {
    case 'brightness':
      return <Sun className="h-4 w-4" strokeWidth={1.8} />
    case 'contrast':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none" />
        </svg>
      )
    case 'exposure':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <circle cx="12" cy="12" r="8.5" />
          <path d="M7.5 16.5L16.5 7.5" />
          <path d="M8.5 7.5v3M7 9h3" />
          <path d="M13.5 15h3" />
        </svg>
      )
    case 'highlights':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M4 16h16" />
          <path d="M7.5 16a4.5 4.5 0 0 1 9 0" />
          <path d="M12 6.5v2M6.2 9.2l1.4 1.4M17.8 9.2l-1.4 1.4" />
        </svg>
      )
    case 'shadows':
      return <Moon className="h-4 w-4" strokeWidth={1.8} />
    case 'saturation':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M12 3.5c3.5 4.5 6 7.8 6 11a6 6 0 1 1-12 0c0-3.2 2.5-6.5 6-11z" />
          <path d="M12 3.5v17a6 6 0 0 0 6-6c0-3.2-2.5-6.5-6-11z" fill="currentColor" stroke="none" opacity="0.45" />
        </svg>
      )
    case 'temperature':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 14.76V5a2 2 0 1 0-4 0v9.76a4 4 0 1 0 4 0z" />
          <path d="M12 9v7" />
        </svg>
      )
    case 'tint':
      return <Palette className="h-4 w-4" strokeWidth={1.8} />
    case 'sharpness':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M12 4L4.5 18.5h15L12 4z" />
          <path d="M12 4v14.5" />
        </svg>
      )
    case 'blur':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6">
          <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
          <circle cx="12" cy="12" r="5.5" opacity="0.7" />
          <circle cx="12" cy="12" r="8.8" strokeDasharray="2.5 2.5" opacity="0.55" />
        </svg>
      )
    case 'opacity':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6">
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <rect x="4" y="4" width="4" height="4" fill="currentColor" stroke="none" />
          <rect x="12" y="4" width="4" height="4" fill="currentColor" stroke="none" />
          <rect x="8" y="8" width="4" height="4" fill="currentColor" stroke="none" />
          <rect x="16" y="8" width="4" height="4" fill="currentColor" stroke="none" opacity="0.65" />
          <rect x="4" y="12" width="4" height="4" fill="currentColor" stroke="none" opacity="0.5" />
          <rect x="12" y="12" width="4" height="4" fill="currentColor" stroke="none" opacity="0.5" />
          <rect x="8" y="16" width="4" height="4" fill="currentColor" stroke="none" opacity="0.3" />
        </svg>
      )
    case 'detail':
      return <Sparkles className="h-4 w-4" strokeWidth={1.8} />
    case 'gradation':
      return <Layers className="h-4 w-4" strokeWidth={1.8} />
    case 'vignette':
      return <Focus className="h-4 w-4" strokeWidth={1.8} />
    case 'grainIntensity':
      return <Film className="h-4 w-4" strokeWidth={1.8} />
    case 'grainRoughness':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
          <circle cx="6.5" cy="7" r="1.4" />
          <circle cx="12" cy="5.5" r="1.1" />
          <circle cx="17.5" cy="7.5" r="1.5" />
          <circle cx="9" cy="12" r="1.2" />
          <circle cx="14.5" cy="11.5" r="1.6" />
          <circle cx="6" cy="16.5" r="1.3" />
          <circle cx="11.5" cy="17.5" r="1.5" />
          <circle cx="17.5" cy="16" r="1.2" />
        </svg>
      )
    default:
      return <Triangle className="h-4 w-4" strokeWidth={1.8} />
  }
}

export function AdjustmentsPanel({
  onCloseMobilePanel,
}: {
  onCloseMobilePanel?: () => void
} = {}) {
  const image = useEditorStore((s) => s.image)
  const collage = useEditorStore((s) => s.collage)
  const selectedCollageCell = useEditorStore((s) => s.selectedCollageCell)
  const adjustments = useEditorStore((s) => s.adjustments)
  const filter = useEditorStore((s) => s.filter)
  const frame = useEditorStore((s) => s.frame)
  const setAdjustments = useEditorStore((s) => s.setAdjustments)
  const resetAdjustments = useEditorStore((s) => s.resetAdjustments)
  const setCollage = useEditorStore((s) => s.setCollage)
  const commitState = useEditorStore((s) => s.commitState)

  const [applyScope, setApplyScope] = useState<'cell' | 'all'>('cell')
  const renderSeqRef = useRef(0)
  const previewRafRef = useRef<number | null>(null)
  const pendingCollageRef = useRef<CollageState | null>(null)

  const selectedCellPhoto =
    collage && selectedCollageCell !== null ? (collage.photos[selectedCollageCell] ?? null) : null
  const isEditingCell = Boolean(selectedCellPhoto && applyScope === 'cell')
  const activeAdjustments: ImageAdjustments = isEditingCell
    ? (selectedCellPhoto?.adjustments ?? DEFAULT_ADJUSTMENTS)
    : adjustments

  const commitCellCollage = (nextCollage: CollageState, recordHistory = true, preview = false) => {
    const seq = ++renderSeqRef.current
    void renderCollageImage(nextCollage, preview ? { preview: true } : undefined).then((rendered) => {
      if (seq !== renderSeqRef.current) return
      setCollage(nextCollage, rendered, recordHistory)
    })
  }

  const updateActiveAdjustments = (
    partial: Partial<ImageAdjustments>,
    recordHistory = false,
    preview = true,
  ) => {
    if (!isEditingCell || !collage || selectedCollageCell === null || !selectedCellPhoto) {
      setAdjustments(partial)
      return
    }
    const nextAdj: ImageAdjustments = {
      ...(selectedCellPhoto.adjustments ?? DEFAULT_ADJUSTMENTS),
      ...partial,
    }
    const nextCollage: CollageState = {
      ...collage,
      photos: {
        ...collage.photos,
        [selectedCollageCell]: {
          ...selectedCellPhoto,
          adjustments: nextAdj,
        },
      },
    }
    if (preview) {
      pendingCollageRef.current = nextCollage
      if (previewRafRef.current !== null) return
      previewRafRef.current = requestAnimationFrame(() => {
        previewRafRef.current = null
        const latest = pendingCollageRef.current
        if (!latest) return
        commitCellCollage(latest, false, true)
      })
      return
    }
    commitCellCollage(nextCollage, recordHistory, false)
  }

  const flushCellSlider = () => {
    if (!isEditingCell) return
    if (previewRafRef.current !== null) {
      cancelAnimationFrame(previewRafRef.current)
      previewRafRef.current = null
    }
    const latest = pendingCollageRef.current
    pendingCollageRef.current = null
    if (latest) {
      commitCellCollage(latest, true, false)
    }
  }

  const resetActiveAdjustments = () => {
    if (isEditingCell && collage && selectedCollageCell !== null && selectedCellPhoto) {
      const nextCollage: CollageState = {
        ...collage,
        photos: {
          ...collage.photos,
          [selectedCollageCell]: {
            ...selectedCellPhoto,
            adjustments: { ...DEFAULT_ADJUSTMENTS },
          },
        },
      }
      commitCellCollage(nextCollage, true, false)
      return
    }
    resetAdjustments()
  }

  const isMosaicMode = useEditorStore((s) => s.isMosaicMode)
  const mosaicPattern = useEditorStore((s) => s.mosaicPattern)
  const mosaicIntensity = useEditorStore((s) => s.mosaicIntensity)
  const mosaicBrushMode = useEditorStore((s) => s.mosaicBrushMode)
  const mosaicBrushSize = useEditorStore((s) => s.mosaicBrushSize)
  const mosaicHasStrokes = useEditorStore((s) => s.mosaicHasStrokes)
  const setIsMosaicMode = useEditorStore((s) => s.setIsMosaicMode)
  const setMosaicPattern = useEditorStore((s) => s.setMosaicPattern)
  const setMosaicIntensity = useEditorStore((s) => s.setMosaicIntensity)
  const setMosaicBrushMode = useEditorStore((s) => s.setMosaicBrushMode)
  const setMosaicBrushSize = useEditorStore((s) => s.setMosaicBrushSize)
  const triggerMosaicApply = useEditorStore((s) => s.triggerMosaicApply)
  const triggerMosaicCancel = useEditorStore((s) => s.triggerMosaicCancel)

  const isCutoutMode = useEditorStore((s) => s.isCutoutMode)
  const isBlurMode = useEditorStore((s) => s.isBlurMode)
  const blurMode = useEditorStore((s) => s.blurMode)
  const blurIntensity = useEditorStore((s) => s.blurIntensity)
  const setIsBlurMode = useEditorStore((s) => s.setIsBlurMode)
  const setBlurMode = useEditorStore((s) => s.setBlurMode)
  const setBlurIntensity = useEditorStore((s) => s.setBlurIntensity)
  const triggerBlurApply = useEditorStore((s) => s.triggerBlurApply)
  const triggerBlurCancel = useEditorStore((s) => s.triggerBlurCancel)
  const cutoutArea = useEditorStore((s) => s.cutoutArea)
  const cutoutBrushMode = useEditorStore((s) => s.cutoutBrushMode)
  const cutoutBrushSize = useEditorStore((s) => s.cutoutBrushSize)
  const cutoutSmoothEdges = useEditorStore((s) => s.cutoutSmoothEdges)
  const cutoutCropMinimal = useEditorStore((s) => s.cutoutCropMinimal)
  const cutoutPreviewing = useEditorStore((s) => s.cutoutPreviewing)
  const cutoutHasStrokes = useEditorStore((s) => s.cutoutHasStrokes)
  const setIsCutoutMode = useEditorStore((s) => s.setIsCutoutMode)
  const setCutoutArea = useEditorStore((s) => s.setCutoutArea)
  const setCutoutBrushMode = useEditorStore((s) => s.setCutoutBrushMode)
  const setCutoutBrushSize = useEditorStore((s) => s.setCutoutBrushSize)
  const setCutoutSmoothEdges = useEditorStore((s) => s.setCutoutSmoothEdges)
  const setCutoutCropMinimal = useEditorStore((s) => s.setCutoutCropMinimal)
  const setCutoutPreviewing = useEditorStore((s) => s.setCutoutPreviewing)
  const triggerCutoutApply = useEditorStore((s) => s.triggerCutoutApply)
  const triggerCutoutCancel = useEditorStore((s) => s.triggerCutoutCancel)

  const [applying, setApplying] = useState(false)
  const [applyError, setApplyError] = useState<string | null>(null)
  const [mobileAdjKey, setMobileAdjKey] = useState<
    Exclude<keyof ImageAdjustments, 'invert' | 'straighten'> | 'focus-blur' | 'mosaic' | 'cutout'
  >('brightness')
  const [openSections, setOpenSections] = useState({
    light: true,
    color: true,
    detail: false,
    structure: true,
    vignette: true,
    filmGrain: true,
  })

  const lightCount = countModified(LIGHT_CONTROLS, activeAdjustments)
  const colorCount = countModified(COLOR_CONTROLS, activeAdjustments)
  const detailCount =
    countModified(DETAIL_CONTROLS, activeAdjustments) + (activeAdjustments.invert ? 1 : 0)
  const structureCount = countModified(STRUCTURE_CONTROLS, activeAdjustments)
  const vignetteCount = countModified(VIGNETTE_CONTROLS, activeAdjustments)
  const filmGrainCount = countModified(FILM_GRAIN_CONTROLS, activeAdjustments)
  const totalAdjCount =
    lightCount + colorCount + detailCount + structureCount + vignetteCount + filmGrainCount

  const handleApply = async () => {
    if (!image || !hasPendingAdjustments(adjustments, filter, frame) || applying) return
    setApplying(true)
    setApplyError(null)
    try {
      const nextSrc = await renderProcessedDataUrl(
        image.src,
        image.width,
        image.height,
        adjustments,
        filter,
        frame,
      )
      commitState({
        image: { src: nextSrc, width: image.width, height: image.height },
        adjustments: { ...DEFAULT_ADJUSTMENTS },
        filter: { ...DEFAULT_FILTER },
        frame: { ...DEFAULT_FRAME },
      })
    } catch {
      setApplyError('Could not apply these edits. Try again or use a smaller image.')
    } finally {
      setApplying(false)
    }
  }

  const renderSliderGroup = (controls: SliderField[]) =>
    controls.map((ctrl) => (
      <RangeSlider
        key={ctrl.key}
        id={`adj-${ctrl.key}`}
        label={ctrl.label}
        min={ctrl.min}
        max={ctrl.max}
        step={ctrl.step}
        value={activeAdjustments[ctrl.key]}
        defaultValue={ctrl.defaultValue}
        unit={ctrl.unit}
        trackTint={ctrl.trackTint}
        onInteractionEnd={flushCellSlider}
        onChange={(val) => updateActiveAdjustments({ [ctrl.key]: val }, false, true)}
        onReset={() => updateActiveAdjustments({ [ctrl.key]: ctrl.defaultValue }, true, false)}
      />
    ))

  const renderInlineActions = (count: number, onResetSection: () => void) => {
    if (count <= 0) return null
    return (
      <div className="mt-1 grid grid-cols-2 gap-2 border-t border-slate-200/70 pt-2.5 dark:border-slate-800/80">
        <button
          type="button"
          disabled={applying}
          onClick={handleApply}
          className="cursor-pointer rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-700 disabled:opacity-60"
        >
          {applying ? 'Applying...' : 'Apply'}
        </button>
        <button
          type="button"
          onClick={onResetSection}
          className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          Cancel
        </button>
      </div>
    )
  }

  const allMobileAdjFields: SliderField[] = [
    ...LIGHT_CONTROLS,
    ...COLOR_CONTROLS,
    ...DETAIL_CONTROLS,
    ...STRUCTURE_CONTROLS,
    ...VIGNETTE_CONTROLS.map((f) => ({ ...f, label: 'Vignette' })),
    ...FILM_GRAIN_CONTROLS.map((f) => ({
      ...f,
      label: f.key === 'grainIntensity' ? 'Grain' : 'Roughness',
    })),
  ]
  const activeMobileField =
    mobileAdjKey !== 'mosaic' && mobileAdjKey !== 'cutout' && mobileAdjKey !== 'focus-blur'
      ? (allMobileAdjFields.find((f) => f.key === mobileAdjKey) ?? LIGHT_CONTROLS[0])
      : null

  return (
    <div className="flex flex-col gap-3">
      {applyError && <p role="alert" className="text-xs text-rose-600 dark:text-rose-300">{applyError}</p>}

      {/* MOBILE (< md): Compact Fotor-style Adjustment Drawer (zero endless scrolling) */}
      <div className="flex flex-col gap-2.5 md:hidden">
        {selectedCellPhoto && selectedCollageCell !== null && (
          <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-900/60">
            <button
              type="button"
              onClick={() => setApplyScope('cell')}
              className={`cursor-pointer rounded-md py-1 text-[10.5px] font-semibold transition ${
                isEditingCell
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Photo #{selectedCollageCell + 1}
            </button>
            <button
              type="button"
              onClick={() => setApplyScope('all')}
              className={`cursor-pointer rounded-md py-1 text-[10.5px] font-semibold transition ${
                !isEditingCell
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              All
            </button>
          </div>
        )}

        {/* Header: × Reset/Cancel | Active Tool Name | ✓ Apply */}
        <div className="flex items-center justify-between px-0.5">
          <button
            type="button"
            onClick={() => {
              if (mobileAdjKey === 'mosaic') {
                triggerMosaicCancel()
                setIsMosaicMode(false)
                setMobileAdjKey('brightness')
              } else if (mobileAdjKey === 'cutout') {
                triggerCutoutCancel()
                setIsCutoutMode(false)
                setMobileAdjKey('brightness')
              } else if (mobileAdjKey === 'focus-blur') {
                triggerBlurCancel()
                setMobileAdjKey('brightness')
              } else if (
                activeMobileField &&
                activeAdjustments[activeMobileField.key] !== activeMobileField.defaultValue
              ) {
                updateActiveAdjustments(
                  { [activeMobileField.key]: activeMobileField.defaultValue },
                  true,
                  false,
                )
              } else {
                onCloseMobilePanel?.()
              }
            }}
            aria-label={
              mobileAdjKey === 'mosaic' || mobileAdjKey === 'cutout' || mobileAdjKey === 'focus-blur'
                ? 'Cancel tool'
                : activeMobileField &&
                    activeAdjustments[activeMobileField.key] !== activeMobileField.defaultValue
                  ? 'Reset current adjustment'
                  : 'Close adjust panel'
            }
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
          <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
            {mobileAdjKey === 'mosaic'
              ? 'Mosaic'
              : mobileAdjKey === 'cutout'
                ? 'Image Cutout'
                : mobileAdjKey === 'focus-blur'
                  ? 'Focus Blur'
                  : activeMobileField?.label}
          </span>
          <button
            type="button"
            disabled={
              mobileAdjKey === 'mosaic'
                ? !mosaicHasStrokes
                : mobileAdjKey === 'cutout'
                  ? !cutoutHasStrokes
                  : mobileAdjKey === 'focus-blur'
                    ? blurIntensity <= 0
                    : totalAdjCount === 0 || applying
            }
            onClick={() => {
              if (mobileAdjKey === 'mosaic') triggerMosaicApply()
              else if (mobileAdjKey === 'cutout') triggerCutoutApply()
              else if (mobileAdjKey === 'focus-blur') triggerBlurApply()
              else void handleApply()
            }}
            aria-label="Apply adjustment"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-teal-600 text-white transition hover:bg-teal-700 disabled:opacity-35"
          >
            <Check className="h-4 w-4" />
          </button>
        </div>

        {/* Active Control (Single slider, Focus Blur, Mosaic, or Cutout) */}
        {mobileAdjKey === 'focus-blur' ? (
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setBlurMode('circular')}
                className={`cursor-pointer rounded-lg py-1.5 text-[11px] font-semibold ${
                  blurMode === 'circular'
                    ? 'bg-teal-600 text-white'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                Circular
              </button>
              <button
                type="button"
                onClick={() => setBlurMode('linear')}
                className={`cursor-pointer rounded-lg py-1.5 text-[11px] font-semibold ${
                  blurMode === 'linear'
                    ? 'bg-teal-600 text-white'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                Linear
              </button>
            </div>
            <RangeSlider
              id="mob-blur-intensity"
              label="Blur Intensity"
              min={0}
              max={100}
              value={blurIntensity}
              defaultValue={50}
              unit="%"
              onChange={setBlurIntensity}
              onReset={() => setBlurIntensity(50)}
            />
          </div>
        ) : mobileAdjKey === 'mosaic' ? (
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-3 gap-1.5">
              {MOSAIC_PATTERNS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMosaicPattern(item.id)}
                  className={`cursor-pointer rounded-lg border py-1.5 text-[11px] font-semibold ${
                    mosaicPattern === item.id
                      ? 'border-teal-500 bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300'
                      : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setMosaicBrushMode('add')}
                className={`cursor-pointer rounded-lg py-1.5 text-[11px] font-semibold ${
                  mosaicBrushMode === 'add' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                Paint
              </button>
              <button
                type="button"
                onClick={() => setMosaicBrushMode('erase')}
                className={`cursor-pointer rounded-lg py-1.5 text-[11px] font-semibold ${
                  mosaicBrushMode === 'erase' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                Erase
              </button>
            </div>
            <RangeSlider
              id="mob-mosaic-size"
              label="Size"
              min={4}
              max={100}
              value={mosaicBrushSize}
              defaultValue={24}
              unit="px"
              onChange={setMosaicBrushSize}
              onReset={() => setMosaicBrushSize(24)}
            />
          </div>
        ) : mobileAdjKey === 'cutout' ? (
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setCutoutArea('keep')}
                className={`cursor-pointer rounded-lg py-1.5 text-[11px] font-semibold ${
                  cutoutArea === 'keep' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                Keep (Teal)
              </button>
              <button
                type="button"
                onClick={() => setCutoutArea('remove')}
                className={`cursor-pointer rounded-lg py-1.5 text-[11px] font-semibold ${
                  cutoutArea === 'remove' ? 'bg-rose-500 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                Remove (Red)
              </button>
            </div>
            <RangeSlider
              id="mob-cutout-size"
              label="Brush Size"
              min={4}
              max={150}
              value={cutoutBrushSize}
              defaultValue={28}
              unit="px"
              onChange={setCutoutBrushSize}
              onReset={() => setCutoutBrushSize(28)}
            />
          </div>
        ) : (
          activeMobileField && (
            <RangeSlider
              id={`mob-adj-${activeMobileField.key}`}
              label={activeMobileField.label}
              min={activeMobileField.min}
              max={activeMobileField.max}
              step={activeMobileField.step}
              value={activeAdjustments[activeMobileField.key]}
              defaultValue={activeMobileField.defaultValue}
              unit={activeMobileField.unit}
              trackTint={activeMobileField.trackTint}
              onInteractionEnd={flushCellSlider}
              onChange={(val) => updateActiveAdjustments({ [activeMobileField.key]: val }, false, true)}
              onReset={() => updateActiveAdjustments({ [activeMobileField.key]: activeMobileField.defaultValue }, true, false)}
            />
          )
        )}

        {/* Horizontal Scrollable Icon Row */}
        <div className="no-scrollbar flex items-center gap-1 overflow-x-auto pt-1">
          {allMobileAdjFields.map((field) => {
            const isSelected = mobileAdjKey === field.key
            const isModified = activeAdjustments[field.key] !== field.defaultValue
            return (
              <button
                key={field.key}
                type="button"
                onClick={() => {
                  if (isMosaicMode) setIsMosaicMode(false)
                  if (isCutoutMode) setIsCutoutMode(false)
                  if (isBlurMode) setIsBlurMode(false)
                  setMobileAdjKey(field.key)
                }}
                className={`relative flex min-w-[58px] shrink-0 cursor-pointer flex-col items-center gap-1 rounded-xl px-1.5 py-2 text-[10px] font-semibold transition ${
                  isSelected
                    ? 'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300'
                    : 'text-slate-500 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800/70'
                }`}
              >
                <MobileAdjustmentIcon fieldKey={field.key} />
                <span className="truncate">{field.label === 'Temperature' ? 'Temp' : field.label}</span>
                {isModified && (
                  <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-teal-500" />
                )}
              </button>
            )
          })}
          <button
            type="button"
            onClick={() => {
              setMobileAdjKey('focus-blur')
              setIsBlurMode(true)
            }}
            className={`flex min-w-[58px] shrink-0 cursor-pointer flex-col items-center gap-1 rounded-xl px-1.5 py-2 text-[10px] font-semibold transition ${
              mobileAdjKey === 'focus-blur'
                ? 'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300'
                : 'text-slate-500 hover:bg-slate-50 dark:text-slate-400'
            }`}
          >
            <BlurSectionIcon className="h-4 w-4" />
            <span>Blur</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileAdjKey('mosaic')
              setIsMosaicMode(true)
            }}
            className={`flex min-w-[58px] shrink-0 cursor-pointer flex-col items-center gap-1 rounded-xl px-1.5 py-2 text-[10px] font-semibold transition ${
              mobileAdjKey === 'mosaic'
                ? 'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300'
                : 'text-slate-500 hover:bg-slate-50 dark:text-slate-400'
            }`}
          >
            <Grid3x3 className="h-4 w-4" strokeWidth={1.8} />
            <span>Mosaic</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileAdjKey('cutout')
              setIsCutoutMode(true)
            }}
            className={`flex min-w-[58px] shrink-0 cursor-pointer flex-col items-center gap-1 rounded-xl px-1.5 py-2 text-[10px] font-semibold transition ${
              mobileAdjKey === 'cutout'
                ? 'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300'
                : 'text-slate-500 hover:bg-slate-50 dark:text-slate-400'
            }`}
          >
            <Scissors className="h-4 w-4" strokeWidth={1.8} />
            <span>Cutout</span>
          </button>
        </div>
      </div>

      {/* DESKTOP (md+): Existing Accordion Sections (with inline dynamic Apply / Cancel — zero overflow!) */}
      <div className="hidden flex-col gap-3.5 md:flex">
      {/* Header Bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Adjustments
          </h2>
          {selectedCellPhoto && selectedCollageCell !== null && (
            <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
              {isEditingCell ? `Photo #${selectedCollageCell + 1}` : 'All'}
            </span>
          )}
          {totalAdjCount > 0 && (
            <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
              {totalAdjCount} active
            </span>
          )}
        </div>

        {totalAdjCount > 0 && (
          <button
            type="button"
            onClick={resetActiveAdjustments}
            className="flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-teal-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-teal-400"
          >
            <RotateCcw className="h-3 w-3" />
            Reset All
          </button>
        )}
      </div>

      {/* Scope switcher when a collage/template cell photo is selected */}
      {selectedCellPhoto && selectedCollageCell !== null && (
        <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-900/60">
          <button
            type="button"
            onClick={() => setApplyScope('cell')}
            className={`cursor-pointer rounded-md py-1 text-[11px] font-semibold transition ${
              isEditingCell
                ? 'bg-teal-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            Photo #{selectedCollageCell + 1} Only
          </button>
          <button
            type="button"
            onClick={() => setApplyScope('all')}
            className={`cursor-pointer rounded-md py-1 text-[11px] font-semibold transition ${
              !isEditingCell
                ? 'bg-teal-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            Whole Canvas
          </button>
        </div>
      )}

      {/* Light & Tone */}
      <SectionCard
        title="Light & Tone"
        icon={<Sun className="h-3.5 w-3.5" />}
        open={openSections.light}
        onToggle={() => setOpenSections((s) => ({ ...s, light: !s.light }))}
        activeCount={lightCount}
        onResetSection={() => resetFields(LIGHT_CONTROLS, (p) => updateActiveAdjustments(p, true, false))}
      >
        {renderSliderGroup(LIGHT_CONTROLS)}
        {renderInlineActions(lightCount, () =>
          resetFields(LIGHT_CONTROLS, (p) => updateActiveAdjustments(p, true, false)),
        )}
      </SectionCard>

      {/* Color */}
      <SectionCard
        title="Color"
        icon={<Palette className="h-3.5 w-3.5" />}
        open={openSections.color}
        onToggle={() => setOpenSections((s) => ({ ...s, color: !s.color }))}
        activeCount={colorCount}
        onResetSection={() => resetFields(COLOR_CONTROLS, (p) => updateActiveAdjustments(p, true, false))}
      >
        {renderSliderGroup(COLOR_CONTROLS)}
        {renderInlineActions(colorCount, () =>
          resetFields(COLOR_CONTROLS, (p) => updateActiveAdjustments(p, true, false)),
        )}
      </SectionCard>

      {/* Detail & Transparency */}
      <SectionCard
        title="Detail & Transparency"
        icon={<SlidersHorizontal className="h-3.5 w-3.5" />}
        open={openSections.detail}
        onToggle={() => setOpenSections((s) => ({ ...s, detail: !s.detail }))}
        activeCount={detailCount}
        onResetSection={() => {
          resetFields(DETAIL_CONTROLS, (p) => updateActiveAdjustments(p, true, false))
          updateActiveAdjustments({ invert: false }, true, false)
        }}
      >
        {renderSliderGroup(DETAIL_CONTROLS)}

        <div className="flex items-center justify-between border-t border-slate-200/70 pt-2.5 dark:border-slate-800">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
            Invert Colors
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={activeAdjustments.invert}
            onClick={() => updateActiveAdjustments({ invert: !activeAdjustments.invert }, true, false)}
            className={`relative h-5 w-9 cursor-pointer rounded-full transition ${
              activeAdjustments.invert ? 'bg-teal-600' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                activeAdjustments.invert ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
        {renderInlineActions(detailCount, () => {
          resetFields(DETAIL_CONTROLS, (p) => updateActiveAdjustments(p, true, false))
          updateActiveAdjustments({ invert: false }, true, false)
        })}
      </SectionCard>

      {/* Advanced Edits */}
      <div className="flex items-center gap-2 pt-1">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Advanced Edits
        </span>
        <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
      </div>

      {/* Structure */}
      <SectionCard
        title="Structure"
        icon={<Triangle className="h-3.5 w-3.5" />}
        open={openSections.structure}
        onToggle={() => setOpenSections((s) => ({ ...s, structure: !s.structure }))}
        activeCount={structureCount}
        onResetSection={() => resetFields(STRUCTURE_CONTROLS, (p) => updateActiveAdjustments(p, true, false))}
      >
        {renderSliderGroup(STRUCTURE_CONTROLS)}
        {renderInlineActions(structureCount, () =>
          resetFields(STRUCTURE_CONTROLS, (p) => updateActiveAdjustments(p, true, false)),
        )}
      </SectionCard>

      {/* Vignette */}
      <SectionCard
        title="Vignette"
        icon={<Focus className="h-3.5 w-3.5" />}
        open={openSections.vignette}
        onToggle={() => setOpenSections((s) => ({ ...s, vignette: !s.vignette }))}
        activeCount={vignetteCount}
        onResetSection={() => resetFields(VIGNETTE_CONTROLS, (p) => updateActiveAdjustments(p, true, false))}
      >
        {renderSliderGroup(VIGNETTE_CONTROLS)}
        {renderInlineActions(vignetteCount, () =>
          resetFields(VIGNETTE_CONTROLS, (p) => updateActiveAdjustments(p, true, false)),
        )}
      </SectionCard>

      {/* Film Grain */}
      <SectionCard
        title="Film Grain"
        icon={<Film className="h-3.5 w-3.5" />}
        open={openSections.filmGrain}
        onToggle={() => setOpenSections((s) => ({ ...s, filmGrain: !s.filmGrain }))}
        activeCount={filmGrainCount}
        onResetSection={() => resetFields(FILM_GRAIN_CONTROLS, (p) => updateActiveAdjustments(p, true, false))}
      >
        {renderSliderGroup(FILM_GRAIN_CONTROLS)}
        {renderInlineActions(filmGrainCount, () =>
          resetFields(FILM_GRAIN_CONTROLS, (p) => updateActiveAdjustments(p, true, false)),
        )}
      </SectionCard>

      {/* Blur (Circular / Linear Focus Blur) */}
      <SectionCard
        title="Blur"
        icon={<BlurSectionIcon className="h-3.5 w-3.5" />}
        open={isBlurMode}
        onToggle={() => setIsBlurMode(!isBlurMode)}
      >
        <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
          {blurMode === 'circular'
            ? 'Position the circle over the area you want sharp; everything outside blurs.'
            : 'Position the band over the area you want sharp; top and bottom blur.'}
        </p>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setBlurMode('circular')}
            className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border py-2.5 text-xs font-semibold transition ${
              blurMode === 'circular'
                ? 'border-teal-600 bg-teal-600 text-white shadow-xs'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeDasharray="2.5 2.5">
              <circle cx="12" cy="12" r="7.5" />
            </svg>
            <span>Circular</span>
          </button>
          <button
            type="button"
            onClick={() => setBlurMode('linear')}
            className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border py-2.5 text-xs font-semibold transition ${
              blurMode === 'linear'
                ? 'border-teal-600 bg-teal-600 text-white shadow-xs'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
              <line x1="4" y1="8.5" x2="20" y2="8.5" strokeDasharray="2.5 2.5" />
              <line x1="4" y1="15.5" x2="20" y2="15.5" strokeDasharray="2.5 2.5" />
            </svg>
            <span>Linear</span>
          </button>
        </div>

        <RangeSlider
          id="focus-blur-intensity"
          label="Blur Intensity"
          min={0}
          max={100}
          value={blurIntensity}
          defaultValue={50}
          unit="%"
          onChange={setBlurIntensity}
          onReset={() => setBlurIntensity(50)}
        />

        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <button
            type="button"
            disabled={blurIntensity <= 0}
            onClick={triggerBlurApply}
            className="cursor-pointer rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Apply
          </button>
          <button
            type="button"
            onClick={triggerBlurCancel}
            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Cancel
          </button>
        </div>
      </SectionCard>

      {/* Mosaic */}
      <SectionCard
        title="Mosaic"
        icon={<Grid3x3 className="h-3.5 w-3.5" />}
        open={isMosaicMode}
        onToggle={() => setIsMosaicMode(!isMosaicMode)}
      >
        <div className="grid grid-cols-3 gap-2">
          {MOSAIC_PATTERNS.map((item) => {
            const active = mosaicPattern === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setMosaicPattern(item.id)}
                title={`${item.label} mosaic`}
                className={`group flex cursor-pointer flex-col items-center gap-1 rounded-lg border p-1 transition ${
                  active
                    ? 'border-teal-500 bg-teal-50/70 ring-1 ring-teal-500/40 dark:bg-teal-500/15'
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/70 dark:hover:border-slate-600'
                }`}
              >
                <div className="relative aspect-square w-full overflow-hidden rounded-md">
                  <MosaicPatternPreview pattern={item.id} />
                  {active && (
                    <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-teal-600 text-white shadow-xs">
                      <Check className="h-2.5 w-2.5" />
                    </span>
                  )}
                </div>
                <span
                  className={`text-[10px] font-semibold ${
                    active
                      ? 'text-teal-700 dark:text-teal-300'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            )
          })}
        </div>

        <RangeSlider
          id="mosaic-intensity"
          label="Intensity"
          min={1}
          max={100}
          value={mosaicIntensity}
          defaultValue={50}
          onChange={setMosaicIntensity}
          onReset={() => setMosaicIntensity(50)}
        />

        <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-800/80">
          <button
            type="button"
            onClick={() => setMosaicBrushMode('add')}
            title="Paint Mosaic"
            aria-label="Paint Mosaic"
            className={`flex h-7 cursor-pointer items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition ${
              mosaicBrushMode === 'add'
                ? 'bg-teal-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <Brush className="h-3.5 w-3.5" />
            <span>Paint</span>
          </button>
          <button
            type="button"
            onClick={() => setMosaicBrushMode('erase')}
            title="Erase Mosaic"
            aria-label="Erase Mosaic"
            className={`flex h-7 cursor-pointer items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition ${
              mosaicBrushMode === 'erase'
                ? 'bg-teal-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <Eraser className="h-3.5 w-3.5" />
            <span>Erase</span>
          </button>
        </div>

        <RangeSlider
          id="mosaic-brush-size"
          label="Size"
          min={4}
          max={100}
          value={mosaicBrushSize}
          defaultValue={24}
          unit="px"
          onChange={setMosaicBrushSize}
          onReset={() => setMosaicBrushSize(24)}
        />

        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <button
            type="button"
            disabled={!mosaicHasStrokes}
            onClick={triggerMosaicApply}
            className="cursor-pointer rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Apply
          </button>
          <button
            type="button"
            onClick={triggerMosaicCancel}
            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Cancel
          </button>
        </div>
      </SectionCard>

      {/* Image Cutout */}
      <SectionCard
        title="Image Cutout"
        icon={<Scissors className="h-3.5 w-3.5" />}
        open={isCutoutMode}
        onToggle={() => setIsCutoutMode(!isCutoutMode)}
      >
        <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
          {cutoutBrushMode === 'erase'
            ? `Drag on the image to erase ${cutoutArea} strokes.`
            : cutoutArea === 'keep'
              ? 'Drag on the image to mark areas to keep (teal), then click Apply.'
              : 'Drag on the image to mark areas to remove (red), then click Apply.'}
        </p>

        {/* Keep / Remove Toggle */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setCutoutArea('keep')}
            className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border py-2.5 text-xs font-semibold transition ${
              cutoutArea === 'keep'
                ? 'border-teal-600 bg-teal-600 text-white shadow-xs'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <span className={`flex h-4 w-4 items-center justify-center rounded-full ${cutoutArea === 'keep' ? 'bg-white text-teal-600' : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'}`}>
              <Plus className="h-3 w-3" strokeWidth={2.75} />
            </span>
            <span>Keep</span>
          </button>
          <button
            type="button"
            onClick={() => setCutoutArea('remove')}
            className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border py-2.5 text-xs font-semibold transition ${
              cutoutArea === 'remove'
                ? 'border-rose-500 bg-rose-500 text-white shadow-xs'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <span className={`flex h-4 w-4 items-center justify-center rounded-full ${cutoutArea === 'remove' ? 'bg-white text-rose-500' : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'}`}>
              <Minus className="h-3 w-3" strokeWidth={2.75} />
            </span>
            <span>Remove</span>
          </button>
        </div>

        {/* Add / Erase Brush Toggle */}
        <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-800/80">
          <button
            type="button"
            onClick={() => setCutoutBrushMode('add')}
            title="Brush Add"
            aria-label="Brush Add"
            className={`flex h-7 cursor-pointer items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition ${
              cutoutBrushMode === 'add'
                ? cutoutArea === 'keep'
                  ? 'bg-teal-600 text-white shadow-2xs'
                  : 'bg-rose-500 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <Brush className="h-3.5 w-3.5" />
            <span>Brush</span>
          </button>
          <button
            type="button"
            onClick={() => setCutoutBrushMode('erase')}
            title="Erase Stroke"
            aria-label="Erase Stroke"
            className={`flex h-7 cursor-pointer items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition ${
              cutoutBrushMode === 'erase'
                ? 'bg-slate-700 text-white shadow-2xs dark:bg-slate-200 dark:text-slate-900'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <Eraser className="h-3.5 w-3.5" />
            <span>Erase</span>
          </button>
        </div>

        <RangeSlider
          id="cutout-brush-size"
          label="Brush Size"
          min={4}
          max={150}
          value={cutoutBrushSize}
          defaultValue={28}
          unit="px"
          onChange={setCutoutBrushSize}
          onReset={() => setCutoutBrushSize(28)}
        />

        <RangeSlider
          id="cutout-smooth-edges"
          label="Smooth Edges"
          min={0}
          max={40}
          value={cutoutSmoothEdges}
          defaultValue={0}
          unit="px"
          onChange={setCutoutSmoothEdges}
          onReset={() => setCutoutSmoothEdges(0)}
        />

        <label className="flex cursor-pointer items-start gap-2 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
          <input
            type="checkbox"
            checked={cutoutCropMinimal}
            onChange={(e) => setCutoutCropMinimal(e.target.checked)}
            className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
          />
          <span>Crop the photo into the minimal size after applying</span>
        </label>

        {/* Hold to Preview Button */}
        <button
          type="button"
          disabled={!cutoutHasStrokes}
          onPointerDown={() => setCutoutPreviewing(true)}
          onPointerUp={() => setCutoutPreviewing(false)}
          onPointerLeave={() => setCutoutPreviewing(false)}
          onPointerCancel={() => setCutoutPreviewing(false)}
          className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
            cutoutPreviewing
              ? 'border-teal-500 bg-teal-50 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          <span>{cutoutPreviewing ? 'Previewing...' : 'Press to Preview'}</span>
          <Eye className="h-3.5 w-3.5" />
        </button>

        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <button
            type="button"
            disabled={!cutoutHasStrokes}
            onClick={triggerCutoutApply}
            className="cursor-pointer rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Apply
          </button>
          <button
            type="button"
            onClick={triggerCutoutCancel}
            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Cancel
          </button>
        </div>
      </SectionCard>
      </div>
    </div>
  )
}
