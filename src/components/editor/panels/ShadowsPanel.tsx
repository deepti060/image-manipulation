'use client'

import { ChevronDown, ChevronUp, RotateCcw, X } from 'lucide-react'
import { useRef, useState } from 'react'
import {
  isCollageCellDeleted,
  isCollageCellLocked,
  renderCollageImage,
  resolveTemplateDefinition,
} from '@/lib/imageProcessing/collage'
import { useEditorStore } from '@/store/editorStore'
import type { CellShadowConfig, CollageState } from '@/types/editor'

const DEFAULT_CELL_SHADOW: CellShadowConfig = {
  enabled: false,
  color: '#000000',
  blur: 18,
  distance: 10,
  angle: 135,
  opacity: 40,
  strokeColor: '#ff4d22',
  strokeWidth: 0,
  roundedCorner: false,
}

type ShadowPreset = {
  id: string
  label: string
  config: CellShadowConfig
  previewBoxShadow?: string
  previewBorder?: string
}

const SHADOW_PRESETS: ShadowPreset[] = [
  {
    id: 'none',
    label: 'None',
    config: { ...DEFAULT_CELL_SHADOW, enabled: false },
  },
  {
    id: 'soft-drop',
    label: 'Soft Drop',
    config: {
      enabled: true,
      color: '#000000',
      blur: 18,
      distance: 10,
      angle: 135,
      opacity: 38,
      strokeWidth: 0,
      roundedCorner: false,
    },
    previewBoxShadow: '-3px 5px 10px rgba(0,0,0,0.45)',
  },
  {
    id: 'hard-drop',
    label: 'Hard Drop',
    config: {
      enabled: true,
      color: '#0f172a',
      blur: 0,
      distance: 12,
      angle: 45,
      opacity: 75,
      strokeWidth: 0,
      roundedCorner: false,
    },
    previewBoxShadow: '4px 4px 0 rgba(15,23,42,0.8)',
  },
  {
    id: 'dark-outline',
    label: 'Outline',
    config: {
      enabled: true,
      color: '#0f172a',
      blur: 6,
      distance: 0,
      angle: 0,
      opacity: 35,
      strokeColor: '#1e293b',
      strokeWidth: 4,
      roundedCorner: true,
    },
    previewBorder: '2.5px solid #1e293b',
    previewBoxShadow: '0 2px 6px rgba(15,23,42,0.28)',
  },
  {
    id: 'white-frame',
    label: 'White Frame',
    config: {
      enabled: true,
      color: '#000000',
      blur: 14,
      distance: 4,
      angle: 90,
      opacity: 35,
      strokeColor: '#ffffff',
      strokeWidth: 6,
      roundedCorner: true,
    },
    previewBorder: '3px solid #ffffff',
    previewBoxShadow: '0 3px 10px rgba(0,0,0,0.4)',
  },
  {
    id: 'stroke-glow',
    label: 'Stroke Glow',
    config: {
      enabled: true,
      color: '#ff4d22',
      blur: 28,
      distance: 0,
      angle: 0,
      opacity: 45,
      strokeColor: '#ff4d22',
      strokeWidth: 7,
      roundedCorner: true,
    },
    previewBorder: '3px solid #ff4d22',
    previewBoxShadow: '0 0 12px rgba(255,77,34,0.65)',
  },
  {
    id: 'teal-glow',
    label: 'Teal Glow',
    config: {
      enabled: true,
      color: '#14b8a6',
      blur: 28,
      distance: 0,
      angle: 0,
      opacity: 65,
      strokeWidth: 0,
      roundedCorner: false,
    },
    previewBoxShadow: '0 0 14px rgba(20,184,166,0.8)',
  },
  {
    id: 'neon-dual',
    label: 'Neon',
    config: {
      enabled: true,
      color: '#ec4899',
      secondaryColor: '#06b6d4',
      blur: 18,
      distance: 12,
      angle: 135,
      opacity: 75,
      strokeWidth: 0,
      roundedCorner: false,
    },
    previewBoxShadow: '-4px 4px 10px rgba(236,72,153,0.75), 4px -4px 10px rgba(6,182,212,0.75)',
  },
  {
    id: 'blue-stroke',
    label: 'Sky Stroke',
    config: {
      enabled: true,
      color: '#0ea5e9',
      blur: 20,
      distance: 0,
      angle: 0,
      opacity: 55,
      strokeColor: '#0ea5e9',
      strokeWidth: 6,
      roundedCorner: true,
    },
    previewBorder: '2.5px solid #0ea5e9',
    previewBoxShadow: '0 0 12px rgba(14,165,233,0.65)',
  },
  {
    id: 'purple-glow',
    label: 'Purple Glow',
    config: {
      enabled: true,
      color: '#8b5cf6',
      blur: 26,
      distance: 0,
      angle: 0,
      opacity: 65,
      strokeWidth: 0,
      roundedCorner: false,
    },
    previewBoxShadow: '0 0 14px rgba(139,92,246,0.8)',
  },
  {
    id: 'amber-stroke',
    label: 'Warm Stroke',
    config: {
      enabled: true,
      color: '#f59e0b',
      blur: 22,
      distance: 4,
      angle: 90,
      opacity: 55,
      strokeColor: '#f59e0b',
      strokeWidth: 5,
      roundedCorner: true,
    },
    previewBorder: '2.5px solid #f59e0b',
    previewBoxShadow: '0 2px 10px rgba(245,158,11,0.6)',
  },
  {
    id: 'lift',
    label: 'Lift',
    config: {
      enabled: true,
      color: '#000000',
      blur: 32,
      distance: 16,
      angle: 90,
      opacity: 48,
      strokeWidth: 0,
      roundedCorner: false,
    },
    previewBoxShadow: '0 8px 14px rgba(0,0,0,0.5)',
  },
]

const COLOR_SWATCHES = ['#000000', '#ff4d22', '#ec4899', '#06b6d4', '#14b8a6', '#8b5cf6', '#f59e0b', '#ffffff']

export function ShadowsPanel() {
  const collage = useEditorStore((s) => s.collage)
  const selectedCollageCell = useEditorStore((s) => s.selectedCollageCell)
  const setCollage = useEditorStore((s) => s.setCollage)
  const setShadowsPanelOpen = useEditorStore((s) => s.setShadowsPanelOpen)

  const [advancedOpen, setAdvancedOpen] = useState(true)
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

  const activeShadow: CellShadowConfig = {
    ...DEFAULT_CELL_SHADOW,
    ...(photo?.shadow ?? {}),
  }

  const commitShadow = (
    nextShadow: CellShadowConfig,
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
          shadow: nextShadow,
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

  const patchShadow = (
    partial: Partial<CellShadowConfig>,
    recordHistory = true,
    preview = false,
  ) => {
    commitShadow({ ...activeShadow, ...partial }, recordHistory, preview)
  }

  return (
    <div className="flex flex-col gap-3.5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">Shadows</h2>
          {cellIndex !== null && (
            <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
              Photo #{cellIndex + 1}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {activeShadow.enabled && !isLocked && (
            <button
              type="button"
              onClick={() =>
                commitShadow({ ...DEFAULT_CELL_SHADOW, enabled: false, secondaryColor: undefined }, true, false)
              }
              title="Reset shadow"
              className="flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-[11px] font-medium text-slate-500 transition hover:bg-slate-100 hover:text-teal-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-teal-400"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShadowsPanelOpen(false)}
            aria-label="Close Shadows panel"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {!photo ? (
        <div className="rounded-xl border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          Select a photo on the canvas to apply a shadow or stroke.
        </div>
      ) : (
        <>
          {/* 3-Column Visual Shadow Presets Grid (Fotor-style) */}
          <div className="grid grid-cols-3 gap-2">
            {SHADOW_PRESETS.map((preset) => {
              const isSelected =
                (!preset.config.enabled && !activeShadow.enabled) ||
                (preset.config.enabled &&
                  activeShadow.enabled &&
                  activeShadow.color.toLowerCase() === preset.config.color.toLowerCase() &&
                  (activeShadow.secondaryColor ?? '') === (preset.config.secondaryColor ?? '') &&
                  (activeShadow.strokeWidth ?? 0) === (preset.config.strokeWidth ?? 0) &&
                  activeShadow.blur === preset.config.blur &&
                  activeShadow.distance === preset.config.distance)

              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={isLocked}
                  title={preset.label}
                  aria-label={preset.label}
                  onClick={() =>
                    commitShadow(
                      { ...preset.config, secondaryColor: preset.config.secondaryColor },
                      true,
                      false,
                    )
                  }
                  className={`flex aspect-square cursor-pointer flex-col items-center justify-center rounded-xl border p-2 transition disabled:cursor-not-allowed disabled:opacity-40 ${
                    isSelected
                      ? 'border-teal-500 bg-teal-50/70 ring-2 ring-teal-500/35 dark:bg-teal-500/15'
                      : 'border-slate-200 bg-slate-100/80 hover:border-teal-400 hover:bg-slate-50 dark:border-slate-700/80 dark:bg-[#1f222d] dark:hover:bg-[#262a37]'
                  }`}
                >
                  <div
                    className="h-9 w-9 overflow-hidden rounded-md bg-gradient-to-br from-emerald-300 to-lime-200"
                    style={{
                      boxShadow: preset.previewBoxShadow,
                      border: preset.previewBorder,
                    }}
                  >
                    <svg viewBox="0 0 36 36" className="h-full w-full" aria-hidden="true">
                      <circle cx="24" cy="11" r="4.2" fill="#ecfdf5" fillOpacity="0.9" />
                      <path d="M0 29 L12 18 L21 25 L28 20 L36 27 V36 H0 Z" fill="#86efac" />
                    </svg>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Color Swatches */}
          <div className="flex flex-col gap-2 pt-1">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              Color
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  disabled={isLocked}
                  title={hex}
                  onClick={() =>
                    patchShadow({ enabled: true, color: hex, strokeColor: hex }, true, false)
                  }
                  className={`h-6 w-6 cursor-pointer rounded-md border border-slate-300 transition hover:scale-110 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 ${
                    activeShadow.enabled && activeShadow.color.toLowerCase() === hex.toLowerCase()
                      ? 'ring-2 ring-teal-500 ring-offset-1 dark:ring-offset-[#161922]'
                      : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <label
                title="Custom color"
                className="relative h-6 w-7 cursor-pointer overflow-hidden rounded-md border border-slate-300 dark:border-slate-600"
                style={{ backgroundColor: activeShadow.color }}
              >
                <input
                  type="color"
                  disabled={isLocked}
                  aria-label="Custom shadow color"
                  value={/^#[0-9a-f]{6}$/i.test(activeShadow.color) ? activeShadow.color : '#000000'}
                  onChange={(e) => patchShadow({ enabled: true, color: e.target.value }, false, true)}
                  onBlur={(e) => patchShadow({ enabled: true, color: e.target.value }, true, false)}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
              </label>
            </div>
          </div>

          {/* Advanced Settings (Stroke Color, Thickness, Rounded corner, Distance, Angle, Blur, Opacity) */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/40">
            <button
              type="button"
              onClick={() => setAdvancedOpen((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <span>Advanced Settings</span>
              {advancedOpen ? (
                <ChevronUp className="h-4 w-4 text-slate-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400" />
              )}
            </button>

            {advancedOpen && (
              <div className="flex flex-col gap-3 border-t border-slate-200/80 p-3 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Stroke Color
                  </span>
                  <label
                    title="Stroke color"
                    className="relative h-6 w-8 cursor-pointer overflow-hidden rounded-md border border-slate-300 dark:border-slate-600"
                    style={{ backgroundColor: activeShadow.strokeColor || activeShadow.color }}
                  >
                    <input
                      type="color"
                      disabled={isLocked}
                      aria-label="Stroke color"
                      value={
                        /^#[0-9a-f]{6}$/i.test(activeShadow.strokeColor || activeShadow.color)
                          ? activeShadow.strokeColor || activeShadow.color
                          : '#ff4d22'
                      }
                      onChange={(e) =>
                        patchShadow({ enabled: true, strokeColor: e.target.value }, false, true)
                      }
                      onBlur={(e) =>
                        patchShadow({ enabled: true, strokeColor: e.target.value }, true, false)
                      }
                      className="absolute inset-0 cursor-pointer opacity-0"
                    />
                  </label>
                </div>

                {/* Thickness */}
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-600 dark:text-slate-300">Thickness</span>
                    <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                      {Math.round(activeShadow.strokeWidth ?? 0)}
                    </span>
                  </div>
                  <input
                    type="range"
                    disabled={isLocked}
                    min={0}
                    max={30}
                    value={Math.round(activeShadow.strokeWidth ?? 0)}
                    onChange={(e) =>
                      patchShadow({ enabled: true, strokeWidth: Number(e.target.value) }, false, true)
                    }
                    onMouseUp={(e) =>
                      patchShadow(
                        { enabled: true, strokeWidth: Number((e.target as HTMLInputElement).value) },
                        true,
                        false,
                      )
                    }
                    onTouchEnd={(e) =>
                      patchShadow(
                        { enabled: true, strokeWidth: Number((e.target as HTMLInputElement).value) },
                        true,
                        false,
                      )
                    }
                    className="w-full cursor-pointer accent-teal-600"
                  />
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-[11px] font-medium text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    disabled={isLocked}
                    checked={Boolean(activeShadow.roundedCorner)}
                    onChange={(e) =>
                      patchShadow({ enabled: true, roundedCorner: e.target.checked }, true, false)
                    }
                    className="h-3.5 w-3.5 cursor-pointer rounded accent-teal-600"
                  />
                  <span>Rounded corner</span>
                </label>

                <div className="flex flex-col gap-1 border-t border-slate-200/70 pt-2.5 dark:border-slate-800">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-600 dark:text-slate-300">Distance</span>
                    <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                      {Math.round(activeShadow.distance)}
                    </span>
                  </div>
                  <input
                    type="range"
                    disabled={isLocked}
                    min={0}
                    max={60}
                    value={Math.round(activeShadow.distance)}
                    onChange={(e) =>
                      patchShadow({ enabled: true, distance: Number(e.target.value) }, false, true)
                    }
                    onMouseUp={(e) =>
                      patchShadow(
                        { enabled: true, distance: Number((e.target as HTMLInputElement).value) },
                        true,
                        false,
                      )
                    }
                    onTouchEnd={(e) =>
                      patchShadow(
                        { enabled: true, distance: Number((e.target as HTMLInputElement).value) },
                        true,
                        false,
                      )
                    }
                    className="w-full cursor-pointer accent-teal-600"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-600 dark:text-slate-300">Angle</span>
                    <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                      {Math.round(activeShadow.angle)}°
                    </span>
                  </div>
                  <input
                    type="range"
                    disabled={isLocked}
                    min={0}
                    max={360}
                    value={Math.round(activeShadow.angle)}
                    onChange={(e) =>
                      patchShadow({ enabled: true, angle: Number(e.target.value) }, false, true)
                    }
                    onMouseUp={(e) =>
                      patchShadow(
                        { enabled: true, angle: Number((e.target as HTMLInputElement).value) },
                        true,
                        false,
                      )
                    }
                    onTouchEnd={(e) =>
                      patchShadow(
                        { enabled: true, angle: Number((e.target as HTMLInputElement).value) },
                        true,
                        false,
                      )
                    }
                    className="w-full cursor-pointer accent-teal-600"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-600 dark:text-slate-300">Blur</span>
                    <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                      {Math.round(activeShadow.blur)}
                    </span>
                  </div>
                  <input
                    type="range"
                    disabled={isLocked}
                    min={0}
                    max={60}
                    value={Math.round(activeShadow.blur)}
                    onChange={(e) =>
                      patchShadow({ enabled: true, blur: Number(e.target.value) }, false, true)
                    }
                    onMouseUp={(e) =>
                      patchShadow(
                        { enabled: true, blur: Number((e.target as HTMLInputElement).value) },
                        true,
                        false,
                      )
                    }
                    onTouchEnd={(e) =>
                      patchShadow(
                        { enabled: true, blur: Number((e.target as HTMLInputElement).value) },
                        true,
                        false,
                      )
                    }
                    className="w-full cursor-pointer accent-teal-600"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-600 dark:text-slate-300">Shadow Opacity</span>
                    <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                      {Math.round(activeShadow.opacity)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    disabled={isLocked}
                    min={10}
                    max={100}
                    value={Math.round(activeShadow.opacity)}
                    onChange={(e) =>
                      patchShadow({ enabled: true, opacity: Number(e.target.value) }, false, true)
                    }
                    onMouseUp={(e) =>
                      patchShadow(
                        { enabled: true, opacity: Number((e.target as HTMLInputElement).value) },
                        true,
                        false,
                      )
                    }
                    onTouchEnd={(e) =>
                      patchShadow(
                        { enabled: true, opacity: Number((e.target as HTMLInputElement).value) },
                        true,
                        false,
                      )
                    }
                    className="w-full cursor-pointer accent-teal-600"
                  />
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
