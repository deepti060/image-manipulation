'use client'

import { RotateCcw } from 'lucide-react'

type RangeSliderProps = {
  id?: string
  label: string
  value: number
  min: number
  max: number
  step?: number
  defaultValue?: number
  unit?: string
  onChange: (value: number) => void
  onReset?: () => void
  onInteractionStart?: () => void
  onInteractionEnd?: () => void
}

export function RangeSlider({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  defaultValue = 0,
  unit = '',
  onChange,
  onReset,
  onInteractionStart,
  onInteractionEnd,
}: RangeSliderProps) {
  const isModified = value !== defaultValue
  const pct = max === min ? 0 : ((value - min) / (max - min)) * 100

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-xs">
        <label
          htmlFor={id}
          className="font-medium text-slate-700 dark:text-slate-200"
        >
          {label}
        </label>
        <div className="flex items-center gap-1.5">
          {isModified && onReset && (
            <button
              type="button"
              onClick={onReset}
              title={`Reset ${label}`}
              aria-label={`Reset ${label}`}
              className="flex h-4 w-4 cursor-pointer items-center justify-center rounded text-slate-400 transition hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          )}
          <span
            onDoubleClick={onReset}
            title={onReset ? 'Double-click to reset' : undefined}
            className={`min-w-[36px] text-right text-[11px] tabular-nums ${
              isModified
                ? 'font-semibold text-indigo-600 dark:text-indigo-400'
                : 'font-medium text-slate-500 dark:text-slate-400'
            }`}
          >
            {value > 0 && min < 0 ? `+${value}` : value}
            {unit}
          </span>
        </div>
      </div>

      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerDown={onInteractionStart}
        onPointerUp={onInteractionEnd}
        onDoubleClick={onReset}
        style={{
          background: `linear-gradient(to right, #6366f1 0%, #6366f1 ${pct}%, var(--slider-track, #cbd5e1) ${pct}%, var(--slider-track, #cbd5e1) 100%)`,
        }}
        className="editor-range h-1.5 w-full cursor-pointer appearance-none rounded-full"
      />
    </div>
  )
}
