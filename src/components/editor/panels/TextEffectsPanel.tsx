'use client'

import { ChevronDown, ChevronUp, RotateCcw, X } from 'lucide-react'
import { useState } from 'react'
import { polarOffset, TEXT_EFFECT_PRESETS } from '@/lib/textEffects'
import { useEditorStore } from '@/store/editorStore'
import type { TextObject } from '@/types/editor'

export function TextEffectsPanel() {
  const selectedId = useEditorStore((s) => s.selectedId)
  const texts = useEditorStore((s) => s.texts)
  const updateText = useEditorStore((s) => s.updateText)
  const setTextEffectsPanelOpen = useEditorStore((s) => s.setTextEffectsPanelOpen)

  const [advancedOpen, setAdvancedOpen] = useState(false)

  const selectedText =
    texts.find((t) => t.id === selectedId) ??
    texts.find((t) => t.groupId === selectedId) ??
    null

  if (!selectedText) {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">Effects</h2>
          <button
            type="button"
            onClick={() => setTextEffectsPanelOpen(false)}
            aria-label="Close Effects panel"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="rounded-xl border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          Select a text layer to apply effects.
        </p>
      </div>
    )
  }

  const activeEffect = selectedText.textEffect ?? 'none'
  const isCurved = Math.abs(selectedText.effectCurve ?? 0) >= 1
  const distance = selectedText.effectDistance ?? 0
  const angle = selectedText.effectAngle ?? 135
  const isLocked = Boolean(selectedText.locked)

  const patchText = (updates: Partial<TextObject>, recordHistory = true) => {
    if (isLocked) return
    updateText(selectedText.id, updates, recordHistory)
  }

  const applyDistanceAndAngle = (nextDist: number, nextAngle: number, recordHistory = true) => {
    const { x, y } = polarOffset(nextDist, nextAngle)
    if (activeEffect === 'glitch') {
      patchText({ effectDistance: nextDist, effectAngle: nextAngle }, recordHistory)
      return
    }
    patchText(
      {
        effectDistance: nextDist,
        effectAngle: nextAngle,
        shadow: {
          ...selectedText.shadow,
          enabled: selectedText.shadow.enabled || nextDist > 0,
          color: selectedText.effectColor || selectedText.shadow.color || '#000000',
          offsetX: x,
          offsetY: y,
        },
      },
      recordHistory,
    )
  }

  const handleReset = () => {
    patchText(
      {
        textEffect: 'none',
        effectCurve: 0,
        effectColor: undefined,
        effectSecondaryColor: undefined,
        effectDistance: 0,
        effectAngle: 135,
        stroke: undefined,
        strokeWidth: 0,
        paintFirst: 'fill',
        fill: selectedText.fill === 'transparent' ? '#0f172a' : selectedText.fill,
        shadow: {
          enabled: false,
          color: '#000000',
          blur: 0,
          offsetX: 0,
          offsetY: 0,
        },
      },
      true,
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">Effects</h2>
        <div className="flex items-center gap-1">
          {(activeEffect !== 'none' || isCurved) && !isLocked && (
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
            onClick={() => setTextEffectsPanelOpen(false)}
            aria-label="Close Effects panel"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Shape: Basic Style vs Curve Text */}
      <section className="flex flex-col gap-2">
        <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-300">Shape</h3>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isLocked}
            onClick={() => patchText({ effectCurve: 0 }, true)}
            className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-3 transition disabled:opacity-40 ${
              !isCurved
                ? 'border-teal-500 bg-teal-50/70 ring-1 ring-teal-500/30 dark:bg-teal-500/15'
                : 'cursor-pointer border-slate-200 bg-slate-50 hover:border-teal-400 dark:border-slate-700 dark:bg-[#1f222d]'
            }`}
          >
            <span className="text-lg font-bold tracking-wider text-emerald-500">ABCD</span>
            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
              Basic Style
            </span>
          </button>

          <button
            type="button"
            disabled={isLocked}
            onClick={() => patchText({ effectCurve: isCurved ? selectedText.effectCurve : 45 }, true)}
            className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-3 transition disabled:opacity-40 ${
              isCurved
                ? 'border-teal-500 bg-teal-50/70 ring-1 ring-teal-500/30 dark:bg-teal-500/15'
                : 'cursor-pointer border-slate-200 bg-slate-50 hover:border-teal-400 dark:border-slate-700 dark:bg-[#1f222d]'
            }`}
          >
            <svg viewBox="0 0 80 34" className="h-7 w-16" aria-hidden="true">
              <defs>
                <path id="curve-preview-arc" d="M 8 28 Q 40 2 72 28" />
              </defs>
              <text
                fill="#4ade80"
                fontSize="16"
                fontWeight="700"
                letterSpacing="2"
                textAnchor="middle"
              >
                <textPath href="#curve-preview-arc" startOffset="50%">
                  ABCD
                </textPath>
              </text>
            </svg>
            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
              Curve Text
            </span>
          </button>
        </div>

        {isCurved && (
          <div className="flex flex-col gap-1 pt-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-600 dark:text-slate-300">Curve</span>
              <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                {Math.round(selectedText.effectCurve ?? 0)}
              </span>
            </div>
            <input
              type="range"
              disabled={isLocked}
              min={-100}
              max={100}
              value={Math.round(selectedText.effectCurve ?? 0)}
              onChange={(e) => patchText({ effectCurve: Number(e.target.value) }, false)}
              onMouseUp={(e) =>
                patchText({ effectCurve: Number((e.target as HTMLInputElement).value) }, true)
              }
              onTouchEnd={(e) =>
                patchText({ effectCurve: Number((e.target as HTMLInputElement).value) }, true)
              }
              className="w-full cursor-pointer accent-teal-600"
            />
          </div>
        )}
      </section>

      {/* Style 3x3 Grid (Fotor-style) */}
      <section className="flex flex-col gap-2">
        <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-300">Style</h3>
        <div className="grid grid-cols-3 gap-2">
          {TEXT_EFFECT_PRESETS.map((preset) => {
            const isSelected = activeEffect === preset.id
            return (
              <button
                key={preset.id}
                type="button"
                disabled={isLocked}
                onClick={() => patchText(preset.buildUpdates(selectedText), true)}
                className="group flex flex-col items-center gap-1 disabled:opacity-40"
              >
                <div
                  className={`flex h-14 w-full items-center justify-center rounded-xl border transition ${
                    isSelected
                      ? 'border-teal-500 bg-slate-900 ring-2 ring-teal-500/35 dark:bg-[#101218]'
                      : 'cursor-pointer border-slate-200 bg-slate-800/90 hover:border-teal-400 dark:border-slate-700 dark:bg-[#1f222d]'
                  }`}
                >
                  <span
                    className="text-xl font-extrabold leading-none select-none"
                    style={preset.previewStyle}
                  >
                    Aa
                  </span>
                </div>
                <span
                  className={`w-full truncate text-center text-[10px] ${
                    isSelected
                      ? 'font-semibold text-teal-600 dark:text-teal-400'
                      : 'font-medium text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {preset.label}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Color Pickers */}
      <section className="flex flex-col gap-2">
        <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-300">Color</h3>
        <div className="flex items-center gap-2">
          <label
            title="Text fill color"
            className="relative h-7 w-7 cursor-pointer overflow-hidden rounded-md border border-slate-300 dark:border-slate-600"
            style={{
              backgroundColor:
                selectedText.fill === 'transparent' ? '#ffffff' : selectedText.fill || '#000000',
            }}
          >
            <input
              type="color"
              disabled={isLocked}
              aria-label="Text color"
              value={/^#[0-9a-f]{6}$/i.test(selectedText.fill) ? selectedText.fill : '#000000'}
              onChange={(e) => patchText({ fill: e.target.value }, false)}
              onBlur={(e) => patchText({ fill: e.target.value }, true)}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>

          {activeEffect !== 'none' && (
            <label
              title="Effect color"
              className="relative h-7 w-7 cursor-pointer overflow-hidden rounded-md border border-slate-300 dark:border-slate-600"
              style={{
                backgroundColor:
                  selectedText.effectColor || selectedText.shadow.color || '#ec4899',
              }}
            >
              <input
                type="color"
                disabled={isLocked}
                aria-label="Effect primary color"
                value={
                  /^#[0-9a-f]{6}$/i.test(selectedText.effectColor || '')
                    ? (selectedText.effectColor as string)
                    : '#ec4899'
                }
                onChange={(e) => {
                  const hex = e.target.value
                  patchText(
                    {
                      effectColor: hex,
                      stroke:
                        activeEffect === 'stroke' ||
                        activeEffect === 'stroke-shadow' ||
                        activeEffect === 'duplicate-stroke' ||
                        activeEffect === 'neon'
                          ? hex
                          : selectedText.stroke,
                      shadow: { ...selectedText.shadow, color: hex },
                    },
                    false,
                  )
                }}
                onBlur={(e) => patchText({ effectColor: e.target.value }, true)}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
            </label>
          )}

          {activeEffect === 'glitch' && (
            <label
              title="Secondary glitch color"
              className="relative h-7 w-7 cursor-pointer overflow-hidden rounded-md border border-slate-300 dark:border-slate-600"
              style={{
                backgroundColor: selectedText.effectSecondaryColor || '#06b6d4',
              }}
            >
              <input
                type="color"
                disabled={isLocked}
                aria-label="Effect secondary color"
                value={
                  /^#[0-9a-f]{6}$/i.test(selectedText.effectSecondaryColor || '')
                    ? (selectedText.effectSecondaryColor as string)
                    : '#06b6d4'
                }
                onChange={(e) => patchText({ effectSecondaryColor: e.target.value }, false)}
                onBlur={(e) => patchText({ effectSecondaryColor: e.target.value }, true)}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
            </label>
          )}
        </div>
      </section>

      {/* Distance & Angle Sliders */}
      {activeEffect !== 'none' && (
        <section className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-300">Distance</span>
              <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                {Math.round(distance)}
              </span>
            </div>
            <input
              type="range"
              disabled={isLocked}
              min={0}
              max={30}
              value={Math.round(distance)}
              onChange={(e) => applyDistanceAndAngle(Number(e.target.value), angle, false)}
              onMouseUp={(e) =>
                applyDistanceAndAngle(Number((e.target as HTMLInputElement).value), angle, true)
              }
              onTouchEnd={(e) =>
                applyDistanceAndAngle(Number((e.target as HTMLInputElement).value), angle, true)
              }
              className="w-full cursor-pointer accent-teal-600"
            />
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-300">Angle</span>
              <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                {Math.round(angle)}°
              </span>
            </div>
            <input
              type="range"
              disabled={isLocked}
              min={0}
              max={360}
              value={Math.round(angle)}
              onChange={(e) => applyDistanceAndAngle(distance, Number(e.target.value), false)}
              onMouseUp={(e) =>
                applyDistanceAndAngle(distance, Number((e.target as HTMLInputElement).value), true)
              }
              onTouchEnd={(e) =>
                applyDistanceAndAngle(distance, Number((e.target as HTMLInputElement).value), true)
              }
              className="w-full cursor-pointer accent-teal-600"
            />
          </div>
        </section>
      )}

      {/* Advanced Settings */}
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
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-600 dark:text-slate-300">Stroke Thickness</span>
                <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                  {Math.round(selectedText.strokeWidth ?? 0)}
                </span>
              </div>
              <input
                type="range"
                disabled={isLocked}
                min={0}
                max={16}
                step={0.5}
                value={selectedText.strokeWidth ?? 0}
                onChange={(e) => {
                  const val = Number(e.target.value)
                  patchText(
                    {
                      strokeWidth: val,
                      stroke: val > 0 ? selectedText.stroke || selectedText.effectColor || '#0f172a' : undefined,
                      paintFirst: 'stroke',
                    },
                    false,
                  )
                }}
                onMouseUp={(e) =>
                  patchText({ strokeWidth: Number((e.target as HTMLInputElement).value) }, true)
                }
                onTouchEnd={(e) =>
                  patchText({ strokeWidth: Number((e.target as HTMLInputElement).value) }, true)
                }
                className="w-full cursor-pointer accent-teal-600"
              />
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-600 dark:text-slate-300">Blur</span>
                <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                  {Math.round(selectedText.shadow.blur ?? 0)}
                </span>
              </div>
              <input
                type="range"
                disabled={isLocked}
                min={0}
                max={40}
                value={Math.round(selectedText.shadow.blur ?? 0)}
                onChange={(e) =>
                  patchText(
                    {
                      shadow: {
                        ...selectedText.shadow,
                        enabled: true,
                        blur: Number(e.target.value),
                      },
                    },
                    false,
                  )
                }
                onMouseUp={(e) =>
                  patchText(
                    {
                      shadow: {
                        ...selectedText.shadow,
                        enabled: true,
                        blur: Number((e.target as HTMLInputElement).value),
                      },
                    },
                    true,
                  )
                }
                onTouchEnd={(e) =>
                  patchText(
                    {
                      shadow: {
                        ...selectedText.shadow,
                        enabled: true,
                        blur: Number((e.target as HTMLInputElement).value),
                      },
                    },
                    true,
                  )
                }
                className="w-full cursor-pointer accent-teal-600"
              />
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-600 dark:text-slate-300">Letter Spacing</span>
                <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                  {Math.round(selectedText.charSpacing ?? 0)}
                </span>
              </div>
              <input
                type="range"
                disabled={isLocked}
                min={-100}
                max={600}
                step={10}
                value={Math.round(selectedText.charSpacing ?? 0)}
                onChange={(e) => patchText({ charSpacing: Number(e.target.value) }, false)}
                onMouseUp={(e) =>
                  patchText({ charSpacing: Number((e.target as HTMLInputElement).value) }, true)
                }
                onTouchEnd={(e) =>
                  patchText({ charSpacing: Number((e.target as HTMLInputElement).value) }, true)
                }
                className="w-full cursor-pointer accent-teal-600"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
