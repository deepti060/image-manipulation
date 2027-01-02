'use client'

import { RotateCcw, X } from 'lucide-react'
import { useRef } from 'react'
import {
  isCollageCellDeleted,
  isCollageCellLocked,
  renderCollageImage,
  resolveTemplateDefinition,
} from '@/lib/imageProcessing/collage'
import { useEditorStore } from '@/store/editorStore'
import { DEFAULT_ADJUSTMENTS, type CollageState, type ImageAdjustments } from '@/types/editor'

type SliderDef = {
  key: 'brightness' | 'contrast' | 'exposure' | 'saturation' | 'tint' | 'temperature' | 'blur'
  label: string
  min: number
  max: number
  step?: number
  trackGradient?: string
}

const SLIDERS: SliderDef[] = [
  { key: 'brightness', label: 'Brightness', min: -100, max: 100 },
  { key: 'contrast', label: 'Contrast', min: -100, max: 100 },
  { key: 'exposure', label: 'Exposure', min: -100, max: 100 },
  { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
  {
    key: 'tint',
    label: 'Tint',
    min: -100,
    max: 100,
    trackGradient: 'linear-gradient(to right, #d946ef, #e2e8f0 50%, #22c55e)',
  },
  {
    key: 'temperature',
    label: 'Temperature',
    min: -100,
    max: 100,
    trackGradient: 'linear-gradient(to right, #3b82f6, #e2e8f0 50%, #f97316)',
  },
  { key: 'blur', label: 'Gaussian Blur', min: 0, max: 20, step: 0.5 },
]

export function CellAdjustPanel() {
  const collage = useEditorStore((s) => s.collage)
  const selectedCollageCell = useEditorStore((s) => s.selectedCollageCell)
  const setCollage = useEditorStore((s) => s.setCollage)
  const setCellAdjustPanelOpen = useEditorStore((s) => s.setCellAdjustPanelOpen)

  const renderSeqRef = useRef(0)
  const rafRef = useRef<number | null>(null)
  const pendingRef = useRef<CollageState | null>(null)

  if (!collage) return null
  const resolved = resolveTemplateDefinition(collage)
  const cellIndex =
    selectedCollageCell !== null &&
    selectedCollageCell < resolved.cells.length &&
    !isCollageCellDeleted(collage, selectedCollageCell)
      ? selectedCollageCell
      : null
  const photo = cellIndex !== null ? (collage.photos[cellIndex] ?? null) : null
  const isLocked = cellIndex !== null ? isCollageCellLocked(collage, cellIndex) : false
  const adj: ImageAdjustments = {
    ...DEFAULT_ADJUSTMENTS,
    ...(photo?.adjustments ?? {}),
  }

  const hasChanges = SLIDERS.some((s) => Math.abs(adj[s.key] - DEFAULT_ADJUSTMENTS[s.key]) > 0.01)

  const commitAdjustments = (
    nextAdj: ImageAdjustments,
    recordHistory = true,
    preview = false,
  ) => {
    if (cellIndex === null || !photo || isLocked) return
    const nextCollage: CollageState = {
      ...collage,
      photos: {
        ...collage.photos,
        [cellIndex]: {
          ...photo,
          adjustments: nextAdj,
        },
      },
    }
    if (preview) {
      pendingRef.current = nextCollage
      if (rafRef.current !== null) return
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null
        const latest = pendingRef.current
        if (!latest) return
        const seq = ++renderSeqRef.current
        void renderCollageImage(latest, { preview: true }).then((rendered) => {
          if (seq !== renderSeqRef.current) return
          setCollage(latest, rendered, false)
        })
      })
      return
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    pendingRef.current = null
    const seq = ++renderSeqRef.current
    void renderCollageImage(nextCollage).then((rendered) => {
      if (seq !== renderSeqRef.current) return
      setCollage(nextCollage, rendered, recordHistory)
    })
  }

  const handleReset = () => {
    commitAdjustments(
      {
        ...adj,
        brightness: 0,
        contrast: 0,
        exposure: 0,
        saturation: 0,
        tint: 0,
        temperature: 0,
        blur: 0,
      },
      true,
      false,
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">Adjustment</h2>
          {cellIndex !== null && (
            <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
              Photo #{cellIndex + 1}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {hasChanges && !isLocked && (
            <button
              type="button"
              onClick={handleReset}
              className="flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-[11px] font-medium text-slate-500 hover:bg-slate-100 hover:text-teal-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-teal-400"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setCellAdjustPanelOpen(false)}
            aria-label="Close Adjustment panel"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {!photo ? (
        <div className="rounded-xl border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          Select a photo slot to adjust brightness, contrast, color, and blur.
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {SLIDERS.map(({ key, label, min, max, step = 1, trackGradient }) => {
            const value = adj[key]
            return (
              <div key={key} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    disabled={isLocked}
                    onDoubleClick={() => commitAdjustments({ ...adj, [key]: 0 }, true, false)}
                    title="Double-click to reset"
                    className="font-medium text-slate-700 dark:text-slate-200"
                  >
                    {label}
                  </button>
                  <span className="font-semibold tabular-nums text-slate-500 dark:text-slate-300">
                    {step < 1 ? Number(value.toFixed(1)) : Math.round(value)}
                  </span>
                </div>
                <input
                  type="range"
                  disabled={isLocked}
                  min={min}
                  max={max}
                  step={step}
                  value={value}
                  aria-label={label}
                  onChange={(e) =>
                    commitAdjustments({ ...adj, [key]: Number(e.target.value) }, false, true)
                  }
                  onMouseUp={(e) =>
                    commitAdjustments(
                      { ...adj, [key]: Number((e.target as HTMLInputElement).value) },
                      true,
                      false,
                    )
                  }
                  onTouchEnd={(e) =>
                    commitAdjustments(
                      { ...adj, [key]: Number((e.target as HTMLInputElement).value) },
                      true,
                      false,
                    )
                  }
                  style={
                    trackGradient
                      ? { background: trackGradient, height: 4, borderRadius: 999 }
                      : undefined
                  }
                  className={`w-full cursor-pointer accent-teal-600 disabled:opacity-40 ${
                    trackGradient ? 'appearance-none' : ''
                  }`}
                />
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
