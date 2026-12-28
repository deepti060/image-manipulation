'use client'

import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  ChevronDown,
  Eye,
  EyeOff,
  FlipHorizontal2,
  FlipVertical2,
  ImagePlus,
  Lock,
  MoreHorizontal,
  RotateCw,
  Trash2,
  Unlock,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { IMAGE_FILE_ACCEPT, isSupportedImageFile, readFileAsDataUrl } from '@/lib/imageFiles'
import { loadHtmlImage } from '@/lib/imageProcessing/transforms'
import { useEditorStore } from '@/store/editorStore'
import type { OverlayImageObject } from '@/types/editor'

const EMPTY_OVERLAYS: OverlayImageObject[] = []
const TAPE_COLOR_SWATCHES = ['#9ca3af', '#cbd5e1', '#e2e8f0', '#fcd34d', '#fda4af', '#99f6e4', '#0f172a']

function createTapeSvgDataUrl(fill: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="36" viewBox="0 0 120 36" preserveAspectRatio="none"><path d="M2 1 L118 0 L116 7 L119 14 L117 21 L120 29 L117 35 L2 36 L4 28 L1 20 L3 12 L0 5 Z" fill="${fill}"/></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

export function OverlayElementToolbar() {
  const selectedId = useEditorStore((s) => s.selectedId)
  const overlayImages = useEditorStore((s) => s.overlayImages) ?? EMPTY_OVERLAYS
  const updateOverlayImage = useEditorStore((s) => s.updateOverlayImage)
  const moveOverlayImageLayer = useEditorStore((s) => s.moveOverlayImageLayer)
  const deleteSelected = useEditorStore((s) => s.deleteSelected)
  const setSelectedId = useEditorStore((s) => s.setSelectedId)

  const [colorAnchor, setColorAnchor] = useState<{ top: number; left: number; mobile?: boolean } | null>(null)
  const [opacityAnchor, setOpacityAnchor] = useState<{ top: number; left: number; mobile?: boolean } | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const colorRef = useRef<HTMLDivElement | null>(null)
  const opacityRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!colorAnchor && !opacityAnchor) return
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (colorAnchor && colorRef.current && !colorRef.current.contains(target)) {
        setColorAnchor(null)
      }
      if (opacityAnchor && opacityRef.current && !opacityRef.current.contains(target)) {
        setOpacityAnchor(null)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setColorAnchor(null)
        setOpacityAnchor(null)
      }
    }
    document.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [colorAnchor, opacityAnchor])

  const item = overlayImages.find((ov) => ov.id === selectedId) ?? null
  if (!item) return null

  const isLocked = Boolean(item.locked)
  const isHidden = Boolean(item.hidden)
  const isTapeElement = item.src.startsWith('data:image/svg+xml') && item.label.toLowerCase().includes('tape')
  const itemIdx = overlayImages.findIndex((ov) => ov.id === item.id)
  const canMoveUp = itemIdx >= 0 && itemIdx < overlayImages.length - 1
  const canMoveDown = itemIdx > 0

  const handleReplaceFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !isSupportedImageFile(file)) return
    try {
      const src = await readFileAsDataUrl(file)
      if (!src) return
      const img = await loadHtmlImage(src)
      const natRatio = img.naturalWidth / Math.max(1, img.naturalHeight)
      const curArea = Math.max(32 * 32, item.width * item.height)
      const nextW = Math.max(24, Math.round(Math.sqrt(curArea * natRatio)))
      const nextH = Math.max(24, Math.round(nextW / Math.max(0.1, natRatio)))
      updateOverlayImage(
        item.id,
        {
          src,
          label: file.name.replace(/\.[^.]+$/, '') || item.label,
          width: nextW,
          height: nextH,
        },
        true,
      )
      setColorAnchor(null)
    } catch {
      // Ignore unreadable image
    }
  }

  const handleTapeColor = (hex: string) => {
    updateOverlayImage(item.id, { src: createTapeSvgDataUrl(hex) }, true)
    setColorAnchor(null)
  }

  const openColorMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    setOpacityAnchor(null)
    if (colorAnchor) {
      setColorAnchor(null)
      return
    }
    const rect = e.currentTarget.getBoundingClientRect()
    setColorAnchor({
      top: rect.bottom + 6,
      left: Math.min(window.innerWidth - 220, Math.max(8, rect.left)),
    })
  }

  const openOpacityMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    setColorAnchor(null)
    if (opacityAnchor) {
      setOpacityAnchor(null)
      return
    }
    const rect = e.currentTarget.getBoundingClientRect()
    setOpacityAnchor({
      top: rect.bottom + 6,
      left: Math.min(window.innerWidth - 220, Math.max(8, rect.left)),
    })
  }

  const btnBase =
    'flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40'
  const btnIdle =
    'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
  const btnActive =
    'border-teal-500 bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300'
  const mobItem =
    'flex min-w-[54px] shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-1.5 text-[10px] font-semibold text-slate-700 transition active:bg-slate-100 disabled:opacity-35 dark:text-slate-200 dark:active:bg-slate-800'

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        onChange={(e) => void handleReplaceFile(e)}
        className="hidden"
      />

      {/* DESKTOP (md+): Top Contextual Element Toolbar */}
      <div className="relative z-20 hidden w-full shrink-0 justify-center border-b border-slate-200/90 bg-white/95 px-4 py-1.5 backdrop-blur-md dark:border-slate-800 dark:bg-[#14171f]/95 md:flex">
        <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto py-0.5">
          <div className="flex items-center gap-1.5 pr-1.5">
            <img
              src={item.src}
              alt={item.label}
              className="h-5 w-5 rounded border border-slate-200 bg-slate-50 object-contain p-0.5 dark:border-slate-700 dark:bg-slate-900"
            />
            <span className="max-w-[120px] truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
              {item.label}
            </span>
          </div>

          <button
            type="button"
            disabled={isLocked}
            onClick={() => fileInputRef.current?.click()}
            title={isLocked ? 'Unlock to replace' : 'Replace element with image'}
            className={`${btnBase} border-teal-200 bg-teal-50/80 px-2.5 text-teal-700 hover:bg-teal-100 dark:border-teal-700/60 dark:bg-teal-500/15 dark:text-teal-300`}
          >
            <ImagePlus className="h-3.5 w-3.5" />
            <span>Replace</span>
          </button>

          {isTapeElement && (
            <button
              type="button"
              disabled={isLocked}
              onClick={openColorMenu}
              title="Change tape color"
              className={`${btnBase} px-2 ${colorAnchor ? btnActive : btnIdle}`}
            >
              <span>Color</span>
              <ChevronDown className="h-3 w-3 opacity-60" />
            </button>
          )}

          <span className="mx-0.5 h-4 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

          <button
            type="button"
            disabled={isLocked}
            onClick={openOpacityMenu}
            title="Element opacity"
            className={`${btnBase} px-2 tabular-nums ${opacityAnchor ? btnActive : btnIdle}`}
          >
            <span>{Math.round(item.opacity ?? 100)}%</span>
          </button>

          <button
            type="button"
            disabled={isLocked}
            onClick={() => updateOverlayImage(item.id, { flipX: !item.flipX }, true)}
            title="Flip horizontal"
            aria-label="Flip element horizontal"
            className={`${btnBase} w-8 ${item.flipX ? btnActive : btnIdle}`}
          >
            <FlipHorizontal2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={isLocked}
            onClick={() => updateOverlayImage(item.id, { flipY: !item.flipY }, true)}
            title="Flip vertical"
            aria-label="Flip element vertical"
            className={`${btnBase} w-8 ${item.flipY ? btnActive : btnIdle}`}
          >
            <FlipVertical2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={isLocked}
            onClick={() =>
              updateOverlayImage(item.id, { rotation: (item.rotation + 90) % 360 }, true)
            }
            title="Rotate 90°"
            aria-label="Rotate element 90 degrees"
            className={`${btnBase} w-8 ${btnIdle}`}
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>

          {overlayImages.length > 1 && (
            <>
              <button
                type="button"
                disabled={!canMoveUp}
                onClick={() => moveOverlayImageLayer(item.id, 'up')}
                title="Bring forward"
                aria-label="Bring element forward"
                className={`${btnBase} w-8 ${btnIdle}`}
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={!canMoveDown}
                onClick={() => moveOverlayImageLayer(item.id, 'down')}
                title="Send backward"
                aria-label="Send element backward"
                className={`${btnBase} w-8 ${btnIdle}`}
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
            </>
          )}

          <span className="mx-0.5 h-4 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

          <button
            type="button"
            onClick={() => {
              setColorAnchor(null)
              setOpacityAnchor(null)
              updateOverlayImage(item.id, { locked: !isLocked }, true)
            }}
            title={isLocked ? 'Unlock element' : 'Lock element'}
            aria-label={isLocked ? 'Unlock element' : 'Lock element'}
            aria-pressed={isLocked}
            className={`${btnBase} w-8 ${isLocked ? btnActive : btnIdle}`}
          >
            {isLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => updateOverlayImage(item.id, { hidden: !isHidden }, true)}
            title={isHidden ? 'Show element' : 'Hide element'}
            aria-label={isHidden ? 'Show element' : 'Hide element'}
            aria-pressed={isHidden}
            className={`${btnBase} w-8 ${isHidden ? btnActive : btnIdle}`}
          >
            {isHidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            disabled={isLocked}
            onClick={() => deleteSelected(item.id)}
            title={isLocked ? 'Unlock to delete' : 'Delete element'}
            aria-label="Delete element"
            className="flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 text-xs font-medium text-red-600 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400 dark:hover:bg-red-950/70"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedId(null)}
            title="Deselect element"
            aria-label="Deselect element"
            className={`${btnBase} w-8 ${btnIdle}`}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* MOBILE (< md): Bottom Docked Element Edit Bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center border-t border-slate-200 bg-white/98 px-1.5 py-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgba(15,23,42,0.08)] backdrop-blur-md dark:border-slate-800 dark:bg-[#14171f]/98 md:hidden">
        <div className="no-scrollbar flex flex-1 items-center gap-0.5 overflow-x-auto pr-1">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`${mobItem} text-teal-600 dark:text-teal-400`}
          >
            <ImagePlus className="h-[18px] w-[18px]" strokeWidth={1.9} />
            <span>Replace</span>
          </button>

          {isTapeElement && (
            <button
              type="button"
              onClick={() => {
                setOpacityAnchor(null)
                setColorAnchor((prev) => (prev ? null : { top: 0, left: 0, mobile: true }))
              }}
              className={mobItem}
            >
              <span className="h-[18px] w-[18px] rounded-full border border-slate-300 bg-slate-400" />
              <span>Color</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setColorAnchor(null)
              setOpacityAnchor((prev) => (prev ? null : { top: 0, left: 0, mobile: true }))
            }}
            className={mobItem}
          >
            <span className="text-xs font-bold tabular-nums">{Math.round(item.opacity ?? 100)}%</span>
            <span>Opacity</span>
          </button>

          <button
            type="button"
            onClick={() => updateOverlayImage(item.id, { flipX: !item.flipX }, true)}
            className={mobItem}
          >
            <FlipHorizontal2 className="h-[18px] w-[18px]" strokeWidth={1.8} />
            <span>Flip</span>
          </button>

          <button
            type="button"
            onClick={() =>
              updateOverlayImage(item.id, { rotation: (item.rotation + 90) % 360 }, true)
            }
            className={mobItem}
          >
            <RotateCw className="h-[18px] w-[18px]" strokeWidth={1.8} />
            <span>Rotate</span>
          </button>

          <button
            type="button"
            onClick={() => deleteSelected(item.id)}
            className={`${mobItem} text-rose-600 dark:text-rose-400`}
          >
            <Trash2 className="h-[18px] w-[18px]" strokeWidth={1.8} />
            <span>Delete</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setSelectedId(null)}
          aria-label="Close element tools"
          className="ml-1 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Tape Color Popover */}
      {colorAnchor && isTapeElement && (
        <div
          ref={colorRef}
          style={colorAnchor.mobile ? undefined : { top: colorAnchor.top, left: colorAnchor.left }}
          className={`fixed z-50 w-52 rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-[#1a1d28] ${
            colorAnchor.mobile ? 'right-3 bottom-20 left-3 w-auto' : ''
          }`}
        >
          <span className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Tape Color
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {TAPE_COLOR_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                title={hex}
                aria-label={`Set tape color ${hex}`}
                onClick={() => handleTapeColor(hex)}
                className="h-6 w-6 cursor-pointer rounded-full border border-slate-300 transition hover:scale-110 dark:border-slate-600"
                style={{ backgroundColor: hex }}
              />
            ))}
            <label
              title="Custom tape color"
              className="relative flex h-6 w-6 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-slate-300 bg-gradient-to-tr from-rose-400 via-amber-300 to-sky-400 dark:border-slate-600"
            >
              <input
                type="color"
                aria-label="Custom tape color"
                onChange={(e) => handleTapeColor(e.target.value)}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
            </label>
          </div>
        </div>
      )}

      {/* Opacity Popover */}
      {opacityAnchor && (
        <div
          ref={opacityRef}
          style={
            opacityAnchor.mobile ? undefined : { top: opacityAnchor.top, left: opacityAnchor.left }
          }
          className={`fixed z-50 w-52 rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-[#1a1d28] ${
            opacityAnchor.mobile ? 'right-3 bottom-20 left-3 w-auto' : ''
          }`}
        >
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            <span>Opacity</span>
            <span className="tabular-nums">{Math.round(item.opacity ?? 100)}%</span>
          </div>
          <input
            type="range"
            min={5}
            max={100}
            value={Math.round(item.opacity ?? 100)}
            onChange={(e) =>
              updateOverlayImage(item.id, { opacity: Number(e.target.value) }, false)
            }
            onMouseUp={(e) =>
              updateOverlayImage(item.id, { opacity: Number((e.target as HTMLInputElement).value) }, true)
            }
            onTouchEnd={(e) =>
              updateOverlayImage(item.id, { opacity: Number((e.target as HTMLInputElement).value) }, true)
            }
            className="w-full accent-teal-600"
          />
        </div>
      )}
    </>
  )
}

type OverlayElementFloatingPillProps = {
  item: OverlayImageObject
  imageBox: { left: number; top: number; width: number; height: number }
  imageNaturalWidth: number
}

export function OverlayElementFloatingPill({
  item,
  imageBox,
  imageNaturalWidth,
}: OverlayElementFloatingPillProps) {
  const updateOverlayImage = useEditorStore((s) => s.updateOverlayImage)
  const deleteSelected = useEditorStore((s) => s.deleteSelected)

  const [menuOpen, setMenuOpen] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const wrapRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!menuOpen) return
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  if (imageBox.width <= 0 || imageNaturalWidth <= 0) return null
  const scale = imageBox.width / imageNaturalWidth
  const rad = ((item.rotation || 0) * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  // Compute visual bounding box of rotated element with originX='left', originY='top'
  const corners = [
    { x: 0, y: 0 },
    { x: item.width, y: 0 },
    { x: item.width, y: item.height },
    { x: 0, y: item.height },
  ].map((c) => ({
    x: item.x + c.x * cos - c.y * sin,
    y: item.y + c.x * sin + c.y * cos,
  }))
  const minX = Math.min(...corners.map((c) => c.x))
  const maxX = Math.max(...corners.map((c) => c.x))
  const minY = Math.min(...corners.map((c) => c.y))
  const maxY = Math.max(...corners.map((c) => c.y))

  const centerX = imageBox.left + ((minX + maxX) / 2) * scale
  const topY = imageBox.top + minY * scale
  const bottomY = imageBox.top + maxY * scale
  const pillTop = topY >= 48 ? topY - 44 : bottomY + 14

  const handleReplace = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !isSupportedImageFile(file)) return
    try {
      const src = await readFileAsDataUrl(file)
      if (!src) return
      const img = await loadHtmlImage(src)
      const natRatio = img.naturalWidth / Math.max(1, img.naturalHeight)
      const curArea = Math.max(32 * 32, item.width * item.height)
      const nextW = Math.max(24, Math.round(Math.sqrt(curArea * natRatio)))
      const nextH = Math.max(24, Math.round(nextW / Math.max(0.1, natRatio)))
      updateOverlayImage(
        item.id,
        {
          src,
          label: file.name.replace(/\.[^.]+$/, '') || item.label,
          width: nextW,
          height: nextH,
        },
        true,
      )
      setMenuOpen(false)
    } catch {
      // Ignore unreadable image
    }
  }

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        onChange={(e) => void handleReplace(e)}
        className="hidden"
      />
      <div
        ref={wrapRef}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        style={{ left: Math.max(64, centerX), top: Math.max(8, pillTop) }}
        className="absolute z-30 flex -translate-x-1/2 flex-col items-center"
      >
        <div className="flex items-center overflow-hidden rounded-lg border border-slate-200/90 bg-white shadow-lg dark:border-slate-700 dark:bg-[#1a1d28]">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs font-semibold text-slate-700 transition hover:bg-teal-50 hover:text-teal-700 dark:text-slate-200 dark:hover:bg-teal-500/15 dark:hover:text-teal-300"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>Replace</span>
          </button>
          <span className="h-4 w-px bg-slate-200 dark:bg-slate-700" />
          <button
            type="button"
            aria-label="More element options"
            onClick={() => setMenuOpen((v) => !v)}
            className="flex h-8 w-8 cursor-pointer items-center justify-center text-slate-600 transition hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </div>

        {menuOpen && (
          <div
            role="menu"
            className="mt-1.5 w-40 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-[#1a1d28]"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false)
                fileInputRef.current?.click()
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ImagePlus className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
              <span>Replace</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false)
                deleteSelected(item.id)
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" />
              <span>Delete element</span>
            </button>
          </div>
        )}
      </div>
    </>
  )
}
