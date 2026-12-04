'use client'

import { Brush, ChevronDown, ChevronUp, Eraser, Grid3x3, RotateCcw, Triangle } from 'lucide-react'
import { useState } from 'react'
import {
  hasPendingAdjustments,
  renderProcessedDataUrl,
} from '@/lib/imageProcessing/adjustments'
import { useEditorStore } from '@/store/editorStore'
import {
  DEFAULT_ADJUSTMENTS,
  DEFAULT_FILTER,
  DEFAULT_FRAME,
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
  { key: 'temperature', label: 'Temperature', min: -100, max: 100, defaultValue: 0 },
  { key: 'tint', label: 'Tint', min: -100, max: 100, defaultValue: 0 },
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

const MOSAIC_PATTERNS: Array<{ id: MosaicPattern; label: string }> = [
  { id: 'square', label: 'Square' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'hexagon', label: 'Hexagon' },
]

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

export function AdjustmentsPanel() {
  const image = useEditorStore((s) => s.image)
  const adjustments = useEditorStore((s) => s.adjustments)
  const filter = useEditorStore((s) => s.filter)
  const frame = useEditorStore((s) => s.frame)
  const setAdjustments = useEditorStore((s) => s.setAdjustments)
  const resetAdjustments = useEditorStore((s) => s.resetAdjustments)
  const resetFrame = useEditorStore((s) => s.resetFrame)
  const commitState = useEditorStore((s) => s.commitState)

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

  const [applying, setApplying] = useState(false)
  const [showStructure, setShowStructure] = useState(true)

  if (!image) return null

  const hasAdjChanges =
    JSON.stringify(adjustments) !== JSON.stringify(DEFAULT_ADJUSTMENTS)

  const handleApply = async () => {
    if (!hasPendingAdjustments(adjustments, filter, frame) || applying) return
    setApplying(true)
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
      resetAdjustments()
      useEditorStore.getState().resetFilter()
      resetFrame()
    } finally {
      setApplying(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Light & Tone
        </h2>
        {hasAdjChanges && (
          <button
            type="button"
            onClick={resetAdjustments}
            className="flex cursor-pointer items-center gap-1 text-[11px] font-medium text-slate-500 transition hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
          >
            <RotateCcw className="h-3 w-3" />
            Reset All
          </button>
        )}
      </div>

      <section className="flex flex-col gap-3.5">
        {LIGHT_CONTROLS.map((ctrl) => (
          <RangeSlider
            key={ctrl.key}
            id={`adj-${ctrl.key}`}
            label={ctrl.label}
            min={ctrl.min}
            max={ctrl.max}
            step={ctrl.step}
            value={adjustments[ctrl.key]}
            defaultValue={ctrl.defaultValue}
            unit={ctrl.unit}
            onChange={(val) => setAdjustments({ [ctrl.key]: val })}
            onReset={() => setAdjustments({ [ctrl.key]: ctrl.defaultValue })}
          />
        ))}
      </section>

      <section className="flex flex-col gap-3.5 border-t border-slate-200 pt-4 dark:border-slate-800">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Color
        </h2>
        {COLOR_CONTROLS.map((ctrl) => (
          <RangeSlider
            key={ctrl.key}
            id={`adj-${ctrl.key}`}
            label={ctrl.label}
            min={ctrl.min}
            max={ctrl.max}
            step={ctrl.step}
            value={adjustments[ctrl.key]}
            defaultValue={ctrl.defaultValue}
            unit={ctrl.unit}
            onChange={(val) => setAdjustments({ [ctrl.key]: val })}
            onReset={() => setAdjustments({ [ctrl.key]: ctrl.defaultValue })}
          />
        ))}
      </section>

      <section className="flex flex-col gap-3.5 border-t border-slate-200 pt-4 dark:border-slate-800">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Detail & Transparency
        </h2>
        {DETAIL_CONTROLS.map((ctrl) => (
          <RangeSlider
            key={ctrl.key}
            id={`adj-${ctrl.key}`}
            label={ctrl.label}
            min={ctrl.min}
            max={ctrl.max}
            step={ctrl.step}
            value={adjustments[ctrl.key]}
            defaultValue={ctrl.defaultValue}
            unit={ctrl.unit}
            onChange={(val) => setAdjustments({ [ctrl.key]: val })}
            onReset={() => setAdjustments({ [ctrl.key]: ctrl.defaultValue })}
          />
        ))}

        <div className="flex items-center justify-between pt-1">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
            Invert Colors
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={adjustments.invert}
            onClick={() => setAdjustments({ invert: !adjustments.invert })}
            className={`relative h-5 w-9 cursor-pointer rounded-full transition ${
              adjustments.invert ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                adjustments.invert ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Advanced Edits: Structure & Mosaic */}
      <section className="flex flex-col gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Advanced Edits
        </h2>

        {/* Structure */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
          <button
            type="button"
            onClick={() => setShowStructure((v) => !v)}
            className="flex w-full cursor-pointer items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-100"
          >
            <span className="flex items-center gap-2">
              <Triangle className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>Structure</span>
            </span>
            {showStructure ? (
              <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            )}
          </button>

          {showStructure && (
            <div className="flex flex-col gap-3.5">
              {STRUCTURE_CONTROLS.map((ctrl) => (
                <RangeSlider
                  key={ctrl.key}
                  id={`adj-${ctrl.key}`}
                  label={ctrl.label}
                  min={ctrl.min}
                  max={ctrl.max}
                  step={ctrl.step}
                  value={adjustments[ctrl.key]}
                  defaultValue={ctrl.defaultValue}
                  unit={ctrl.unit}
                  onChange={(val) => setAdjustments({ [ctrl.key]: val })}
                  onReset={() => setAdjustments({ [ctrl.key]: ctrl.defaultValue })}
                />
              ))}
            </div>
          )}
        </div>

        {/* Mosaic */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
          <button
            type="button"
            onClick={() => setIsMosaicMode(!isMosaicMode)}
            className="flex w-full cursor-pointer items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-100"
          >
            <span className="flex items-center gap-2">
              <Grid3x3 className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>Mosaic</span>
            </span>
            {isMosaicMode ? (
              <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            )}
          </button>

          {isMosaicMode && (
            <div className="flex flex-col gap-3.5">
              {/* Mosaic Pattern Thumbnails */}
              <div className="grid grid-cols-3 gap-2">
                {MOSAIC_PATTERNS.map((item) => {
                  const active = mosaicPattern === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setMosaicPattern(item.id)}
                      title={`${item.label} mosaic`}
                      aria-label={`${item.label} mosaic`}
                      className={`group relative aspect-square cursor-pointer overflow-hidden rounded-lg border-2 transition ${
                        active
                          ? 'border-indigo-500 ring-2 ring-indigo-500/30'
                          : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600'
                      }`}
                    >
                      <MosaicPatternPreview pattern={item.id} />
                      <span className="sr-only">{item.label}</span>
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

              {/* Brush Add / Erase Mode */}
              <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setMosaicBrushMode('add')}
                  title="Paint Mosaic"
                  aria-label="Paint Mosaic"
                  className={`flex h-8 cursor-pointer items-center justify-center gap-1.5 text-xs font-semibold transition ${
                    mosaicBrushMode === 'add'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700'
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
                  className={`flex h-8 cursor-pointer items-center justify-center gap-1.5 border-l border-slate-200 text-xs font-semibold transition dark:border-slate-700 ${
                    mosaicBrushMode === 'erase'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700'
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

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!mosaicHasStrokes}
                  onClick={triggerMosaicApply}
                  className="cursor-pointer rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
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
            </div>
          )}
        </div>
      </section>

      {hasPendingAdjustments(adjustments, filter, frame) && (
        <div className="grid grid-cols-2 gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
          <button
            type="button"
            disabled={applying}
            onClick={handleApply}
            className="cursor-pointer rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {applying ? 'Applying...' : 'Bake Changes'}
          </button>
          <button
            type="button"
            onClick={resetAdjustments}
            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Reset
          </button>
        </div>
      )}
    </div>
  )
}
