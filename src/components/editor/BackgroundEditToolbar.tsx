'use client'

import {
  ChevronDown,
  ImageOff,
  ImagePlus,
  Maximize,
  Minimize,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { IMAGE_FILE_ACCEPT, isSupportedImageFile, readFileAsDataUrl } from '@/lib/imageFiles'
import { renderCollageImage, resolveTemplateDefinition } from '@/lib/imageProcessing/collage'
import { useEditorStore } from '@/store/editorStore'
import type { CollageState } from '@/types/editor'

const BG_COLOR_SWATCHES = [
  '#ffffff',
  '#f7f7f5',
  '#fdf2f5',
  '#fef3c7',
  '#ecfdf5',
  '#eff6ff',
  '#f3e8ff',
  '#e8d4c8',
  '#8ebfae',
  '#0f172a',
]

export function BackgroundEditToolbar() {
  const collage = useEditorStore((s) => s.collage)
  const setCollage = useEditorStore((s) => s.setCollage)
  const setSelectedBackground = useEditorStore((s) => s.setSelectedBackground)

  const [colorMenuAnchor, setColorMenuAnchor] = useState<{
    top: number
    left: number
    mobile?: boolean
  } | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const colorMenuRef = useRef<HTMLDivElement | null>(null)
  const renderSeqRef = useRef(0)
  const bgRafRef = useRef<number | null>(null)
  const pendingBgRef = useRef<CollageState | null>(null)

  useEffect(() => {
    if (!colorMenuAnchor) return
    const onPointerDown = (e: MouseEvent) => {
      if (colorMenuRef.current && !colorMenuRef.current.contains(e.target as Node)) {
        setColorMenuAnchor(null)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setColorMenuAnchor(null)
    }
    document.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [colorMenuAnchor])

  useEffect(() => {
    return () => {
      if (bgRafRef.current !== null) cancelAnimationFrame(bgRafRef.current)
    }
  }, [])

  if (!collage) return null
  const resolved = resolveTemplateDefinition(collage)
  const defaultBgColor = resolved.staticTemplate?.backgroundColor ?? '#ffffff'
  const hasBgImage = Boolean(collage.backgroundImageSrc)
  const bgFit = collage.backgroundImageFit ?? 'cover'
  const isModified =
    hasBgImage || collage.borderColor.toLowerCase() !== defaultBgColor.toLowerCase()

  const commitCollage = (nextCollage: CollageState, recordHistory = true) => {
    const seq = ++renderSeqRef.current
    void renderCollageImage(nextCollage).then((rendered) => {
      if (seq !== renderSeqRef.current) return
      setCollage(nextCollage, rendered, recordHistory)
    })
  }

  const handleColorChange = (hex: string, commit = false) => {
    const nextCollage: CollageState = {
      ...collage,
      borderColor: hex,
      backgroundImageSrc: undefined,
    }
    if (!commit) {
      pendingBgRef.current = nextCollage
      if (bgRafRef.current !== null) return
      bgRafRef.current = requestAnimationFrame(() => {
        bgRafRef.current = null
        const latest = pendingBgRef.current
        if (!latest) return
        const seq = ++renderSeqRef.current
        void renderCollageImage(latest, { preview: true }).then((rendered) => {
          if (seq !== renderSeqRef.current) return
          setCollage(latest, rendered, false)
        })
      })
      return
    }
    if (bgRafRef.current !== null) {
      cancelAnimationFrame(bgRafRef.current)
      bgRafRef.current = null
    }
    pendingBgRef.current = null
    commitCollage(nextCollage, true)
  }

  const handleBgImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !isSupportedImageFile(file)) return
    try {
      const src = await readFileAsDataUrl(file)
      if (!src) return
      setColorMenuAnchor(null)
      commitCollage(
        {
          ...collage,
          backgroundImageSrc: src,
          backgroundImageFit: 'contain',
        },
        true,
      )
    } catch {
      // Ignore unreadable image
    }
  }

  const handleToggleFit = () => {
    if (!hasBgImage) return
    commitCollage(
      {
        ...collage,
        backgroundImageFit: bgFit === 'cover' ? 'contain' : 'cover',
      },
      true,
    )
  }

  const handleRemoveBgImage = () => {
    if (!hasBgImage) return
    setColorMenuAnchor(null)
    commitCollage(
      {
        ...collage,
        backgroundImageSrc: undefined,
      },
      true,
    )
  }

  const handleResetBg = () => {
    setColorMenuAnchor(null)
    commitCollage(
      {
        ...collage,
        borderColor: defaultBgColor,
        backgroundImageSrc: undefined,
        backgroundImageFit: 'cover',
      },
      true,
    )
  }

  const openDesktopColorMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    if (colorMenuAnchor) {
      setColorMenuAnchor(null)
      return
    }
    const rect = e.currentTarget.getBoundingClientRect()
    setColorMenuAnchor({
      top: rect.bottom + 6,
      left: Math.min(window.innerWidth - 260, Math.max(8, rect.left)),
    })
  }

  const swatches = Array.from(new Set([defaultBgColor, ...BG_COLOR_SWATCHES])).slice(0, 10)

  const btnBase =
    'flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition'
  const btnIdle =
    'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
  const btnActive =
    'border-teal-500 bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300'
  const mobItem =
    'flex min-w-[60px] shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-[10px] font-semibold text-slate-700 transition active:bg-slate-100 dark:text-slate-200 dark:active:bg-slate-800'

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        onChange={(e) => void handleBgImageUpload(e)}
        className="hidden"
      />

      {/* DESKTOP (md+): Top Contextual Background Toolbar */}
      <div className="relative z-20 hidden w-full shrink-0 justify-center border-b border-slate-200/90 bg-white/95 px-4 py-1.5 backdrop-blur-md dark:border-slate-800 dark:bg-[#14171f]/95 md:flex">
        <div className="no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto py-0.5">
          <span className="px-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Background
          </span>

          <button
            type="button"
            onClick={openDesktopColorMenu}
            title="Change background color (replaces background image)"
            aria-label="Change background color"
            className={`${btnBase} px-2.5 ${colorMenuAnchor ? btnActive : btnIdle}`}
          >
            <span
              className="h-4 w-4 rounded border border-slate-300 shadow-2xs dark:border-slate-500"
              style={{ backgroundColor: collage.borderColor || '#ffffff' }}
            />
            <span>Color</span>
            <ChevronDown className="h-3 w-3 opacity-60" />
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title={
              hasBgImage
                ? 'Replace background image'
                : 'Replace background color with an image'
            }
            className={`${btnBase} border-teal-200 bg-teal-50/80 px-2.5 text-teal-700 hover:bg-teal-100 dark:border-teal-700/60 dark:bg-teal-500/15 dark:text-teal-300`}
          >
            <ImagePlus className="h-3.5 w-3.5" />
            <span>{hasBgImage ? 'Replace Image' : 'Replace with Image'}</span>
          </button>

          {hasBgImage && (
            <>
              <span className="mx-0.5 h-4 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />
              <button
                type="button"
                onClick={handleToggleFit}
                title={
                  bgFit === 'cover'
                    ? 'Fit full background image (contain)'
                    : 'Fill entire canvas (cover)'
                }
                className={`${btnBase} px-2.5 ${btnIdle}`}
              >
                {bgFit === 'cover' ? (
                  <>
                    <Minimize className="h-3.5 w-3.5" />
                    <span>Fit</span>
                  </>
                ) : (
                  <>
                    <Maximize className="h-3.5 w-3.5" />
                    <span>Fill</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleRemoveBgImage}
                title="Remove background image and use color"
                aria-label="Remove background image"
                className="flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 text-xs font-medium text-red-600 transition hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400 dark:hover:bg-red-950/70"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Remove Image</span>
              </button>
            </>
          )}

          {isModified && (
            <button
              type="button"
              onClick={handleResetBg}
              title="Reset background to default"
              aria-label="Reset background"
              className={`${btnBase} px-2.5 ${btnIdle}`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          )}

          <span className="mx-0.5 h-4 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />
          <button
            type="button"
            onClick={() => setSelectedBackground(false)}
            title="Done editing background"
            aria-label="Done editing background"
            className={`${btnBase} w-8 ${btnIdle}`}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* MOBILE (< md): Bottom Docked Background Edit Bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center border-t border-slate-200 bg-white/98 px-1.5 py-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgba(15,23,42,0.08)] backdrop-blur-md dark:border-slate-800 dark:bg-[#14171f]/98 md:hidden">
        <div className="no-scrollbar flex flex-1 items-center gap-0.5 overflow-x-auto pr-1">
          <button
            type="button"
            onClick={() =>
              setColorMenuAnchor((prev) => (prev ? null : { top: 0, left: 0, mobile: true }))
            }
            className={mobItem}
          >
            <span
              className="h-[18px] w-[18px] rounded border border-slate-300 dark:border-slate-500"
              style={{ backgroundColor: collage.borderColor || '#ffffff' }}
            />
            <span>Color</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`${mobItem} text-teal-600 dark:text-teal-400`}
          >
            <ImagePlus className="h-[18px] w-[18px]" strokeWidth={1.9} />
            <span>{hasBgImage ? 'Replace' : 'BG Image'}</span>
          </button>

          {hasBgImage && (
            <>
              <button type="button" onClick={handleToggleFit} className={mobItem}>
                {bgFit === 'cover' ? (
                  <>
                    <Minimize className="h-[18px] w-[18px]" strokeWidth={1.8} />
                    <span>Fit</span>
                  </>
                ) : (
                  <>
                    <Maximize className="h-[18px] w-[18px]" strokeWidth={1.8} />
                    <span>Fill</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleRemoveBgImage}
                className={`${mobItem} text-rose-600 dark:text-rose-400`}
              >
                <ImageOff className="h-[18px] w-[18px]" strokeWidth={1.8} />
                <span>Remove</span>
              </button>
            </>
          )}

          {isModified && (
            <button type="button" onClick={handleResetBg} className={mobItem}>
              <RotateCcw className="h-[18px] w-[18px]" strokeWidth={1.8} />
              <span>Reset</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setSelectedBackground(false)}
          aria-label="Close background tools"
          className="ml-1 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Color Picker Popover */}
      {colorMenuAnchor && (
        <div
          ref={colorMenuRef}
          style={
            colorMenuAnchor.mobile
              ? undefined
              : { top: colorMenuAnchor.top, left: colorMenuAnchor.left }
          }
          className={`fixed z-50 w-60 rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-[#1a1d28] ${
            colorMenuAnchor.mobile ? 'right-3 bottom-20 left-3 w-auto' : ''
          }`}
        >
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Background Color
              </span>
              {hasBgImage && (
                <span className="text-[10px] font-medium text-teal-600 dark:text-teal-400">
                  Replaces image
                </span>
              )}
            </div>

            <div className="grid grid-cols-6 gap-1.5">
              {swatches.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  title={hex}
                  aria-label={`Set background color ${hex}`}
                  onClick={() => handleColorChange(hex, true)}
                  className={`h-7 w-7 cursor-pointer rounded-full border border-slate-300 transition hover:scale-110 dark:border-slate-600 ${
                    !hasBgImage && collage.borderColor.toLowerCase() === hex.toLowerCase()
                      ? 'ring-2 ring-teal-500 ring-offset-1'
                      : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <label
                title="Custom background color"
                className="relative flex h-7 w-7 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-slate-300 bg-gradient-to-tr from-rose-400 via-amber-300 to-sky-400 dark:border-slate-600"
              >
                <input
                  type="color"
                  aria-label="Custom background color"
                  value={/^#[0-9a-f]{6}$/i.test(collage.borderColor) ? collage.borderColor : '#ffffff'}
                  onChange={(e) => handleColorChange(e.target.value, false)}
                  onBlur={(e) => handleColorChange(e.target.value, true)}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
              </label>
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-2 text-xs font-semibold text-teal-700 transition hover:bg-teal-100 dark:border-teal-700/60 dark:bg-teal-500/15 dark:text-teal-300"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span>{hasBgImage ? 'Replace BG Image' : 'Replace with Image'}</span>
            </button>
          </div>
        </div>
      )}
    </>
  )
}
