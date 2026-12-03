'use client'

import { RotateCcw } from 'lucide-react'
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
} from '@/types/editor'
import { RangeSlider } from '../ui/RangeSlider'

type SliderField = {
  key: Exclude<keyof ImageAdjustments, 'invert'>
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

export function AdjustmentsPanel() {
  const image = useEditorStore((s) => s.image)
  const adjustments = useEditorStore((s) => s.adjustments)
  const filter = useEditorStore((s) => s.filter)
  const frame = useEditorStore((s) => s.frame)
  const setAdjustments = useEditorStore((s) => s.setAdjustments)
  const resetAdjustments = useEditorStore((s) => s.resetAdjustments)
  const resetFrame = useEditorStore((s) => s.resetFrame)
  const commitState = useEditorStore((s) => s.commitState)

  const [applying, setApplying] = useState(false)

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
