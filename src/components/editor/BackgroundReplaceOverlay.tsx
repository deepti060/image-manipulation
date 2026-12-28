'use client'

import {
  ArrowLeftRight,
  ImageOff,
  ImagePlus,
  Maximize,
  Minimize,
  MoreHorizontal,
  RotateCcw,
} from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { IMAGE_FILE_ACCEPT, isSupportedImageFile, readFileAsDataUrl } from '@/lib/imageFiles'
import { renderCollageImage, resolveTemplateDefinition } from '@/lib/imageProcessing/collage'
import { useEditorStore } from '@/store/editorStore'
import type { CollageState } from '@/types/editor'

const QUICK_BG_COLORS = [
  '#ffffff',
  '#f7f7f5',
  '#fdf2f5',
  '#fef3c7',
  '#ecfdf5',
  '#eff6ff',
  '#f3e8ff',
  '#0f172a',
]

type BackgroundReplaceOverlayProps = {
  imageBox: { left: number; top: number; width: number; height: number }
}

export function BackgroundReplaceOverlay({ imageBox }: BackgroundReplaceOverlayProps) {
  const collage = useEditorStore((s) => s.collage)
  const setCollage = useEditorStore((s) => s.setCollage)

  const [openMenu, setOpenMenu] = useState<'replace' | 'more' | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const renderSeqRef = useRef(0)

  useEffect(() => {
    if (!openMenu) return
    const onPointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpenMenu(null)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null)
    }
    document.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [openMenu])

  if (!collage || imageBox.width <= 0 || imageBox.height <= 0) return null

  const resolved = resolveTemplateDefinition(collage)
  const defaultBgColor = resolved.staticTemplate?.backgroundColor ?? '#ffffff'
  const hasBgImage = Boolean(collage.backgroundImageSrc)
  const bgFit = collage.backgroundImageFit ?? 'cover'
  const isModified =
    hasBgImage || collage.borderColor.toLowerCase() !== defaultBgColor.toLowerCase()
  const swatches = Array.from(new Set([defaultBgColor, ...QUICK_BG_COLORS])).slice(0, 8)

  const commitCollage = (nextCollage: CollageState, recordHistory = true) => {
    const seq = ++renderSeqRef.current
    void renderCollageImage(nextCollage).then((rendered) => {
      if (seq !== renderSeqRef.current) return
      setCollage(nextCollage, rendered, recordHistory)
    })
  }

  const handleUploadBg = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !isSupportedImageFile(file)) return
    try {
      const src = await readFileAsDataUrl(file)
      if (!src) return
      setOpenMenu(null)
      commitCollage({ ...collage, backgroundImageSrc: src, backgroundImageFit: 'contain' }, true)
    } catch {
      // Ignore unreadable image
    }
  }

  const handleSelectColor = (hex: string) => {
    setOpenMenu(null)
    commitCollage({ ...collage, borderColor: hex, backgroundImageSrc: undefined }, true)
  }

  const handleToggleFit = () => {
    setOpenMenu(null)
    commitCollage({ ...collage, backgroundImageFit: bgFit === 'cover' ? 'contain' : 'cover' }, true)
  }

  const handleRemoveImage = () => {
    setOpenMenu(null)
    commitCollage({ ...collage, backgroundImageSrc: undefined }, true)
  }

  const handleReset = () => {
    setOpenMenu(null)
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

  // Keep pill above the canvas when room exists, otherwise tucked nicely at top inside
  const pillTop = imageBox.top >= 48 ? imageBox.top - 42 : imageBox.top + 10

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        onChange={(e) => void handleUploadBg(e)}
        className="hidden"
      />

      {/* Crisp Fotor-style green/teal selection outline around the background */}
      <div
        aria-hidden="true"
        style={{
          left: imageBox.left,
          top: imageBox.top,
          width: imageBox.width,
          height: imageBox.height,
        }}
        className="pointer-events-none absolute z-15 ring-2 ring-teal-500 ring-inset"
      />

      {/* Floating Replace + More pill (matches Fotor screenshot) */}
      <div
        ref={wrapRef}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        style={{
          left: imageBox.left + imageBox.width / 2,
          top: pillTop,
        }}
        className="absolute z-30 flex -translate-x-1/2 flex-col items-center"
      >
        <div className="flex items-center overflow-hidden rounded-lg border border-slate-200/90 bg-white shadow-lg dark:border-slate-700 dark:bg-[#1a1d28]">
          <button
            type="button"
            onClick={() => setOpenMenu((prev) => (prev === 'replace' ? null : 'replace'))}
            className={`flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs font-semibold transition ${
              openMenu === 'replace'
                ? 'bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300'
                : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>Replace</span>
          </button>
          <span className="h-4 w-px bg-slate-200 dark:bg-slate-700" />
          <button
            type="button"
            aria-label="More background options"
            onClick={() => setOpenMenu((prev) => (prev === 'more' ? null : 'more'))}
            className={`flex h-8 w-8 cursor-pointer items-center justify-center transition ${
              openMenu === 'more'
                ? 'bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300'
                : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </div>

        {/* Replace Popover: Upload Image or Pick Color */}
        {openMenu === 'replace' && (
          <div className="mt-1.5 w-56 rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-[#1a1d28]">
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-teal-700"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{hasBgImage ? 'Replace BG Image' : 'Upload BG Image'}</span>
              </button>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {hasBgImage ? 'Replace with Color' : 'Background Color'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {swatches.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      title={hex}
                      aria-label={`Set background color ${hex}`}
                      onClick={() => handleSelectColor(hex)}
                      className={`h-6 w-6 cursor-pointer rounded-full border border-slate-300 transition hover:scale-110 dark:border-slate-600 ${
                        !hasBgImage && collage.borderColor.toLowerCase() === hex.toLowerCase()
                          ? 'ring-2 ring-teal-500 ring-offset-1'
                          : ''
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <label
                    title="Custom color"
                    className="relative flex h-6 w-6 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-slate-300 bg-gradient-to-tr from-rose-400 via-amber-300 to-sky-400 dark:border-slate-600"
                  >
                    <input
                      type="color"
                      aria-label="Custom background color"
                      value={
                        /^#[0-9a-f]{6}$/i.test(collage.borderColor)
                          ? collage.borderColor
                          : '#ffffff'
                      }
                      onChange={(e) =>
                        commitCollage(
                          { ...collage, borderColor: e.target.value, backgroundImageSrc: undefined },
                          false,
                        )
                      }
                      onBlur={(e) =>
                        commitCollage(
                          { ...collage, borderColor: e.target.value, backgroundImageSrc: undefined },
                          true,
                        )
                      }
                      className="absolute inset-0 cursor-pointer opacity-0"
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* More Options Menu */}
        {openMenu === 'more' && (
          <div
            role="menu"
            className="mt-1.5 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-[#1a1d28]"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ImagePlus className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
              <span>{hasBgImage ? 'Replace BG image' : 'Set BG image'}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => setOpenMenu('replace')}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <span
                className="h-3.5 w-3.5 shrink-0 rounded-full border border-slate-300 dark:border-slate-500"
                style={{ backgroundColor: collage.borderColor || '#ffffff' }}
              />
              <span>Change color</span>
            </button>
            {hasBgImage && (
              <>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleToggleFit}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {bgFit === 'cover' ? (
                    <>
                      <Minimize className="h-3.5 w-3.5 shrink-0" />
                      <span>Fit image (contain)</span>
                    </>
                  ) : (
                    <>
                      <Maximize className="h-3.5 w-3.5 shrink-0" />
                      <span>Fill canvas (cover)</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleRemoveImage}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <ImageOff className="h-3.5 w-3.5 shrink-0" />
                  <span>Remove BG image</span>
                </button>
              </>
            )}
            {isModified && (
              <button
                type="button"
                role="menuitem"
                onClick={handleReset}
                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                <span>Reset background</span>
              </button>
            )}
          </div>
        )}
      </div>
    </>
  )
}
