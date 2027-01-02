'use client'

import { ImageOff, ImagePlus, Maximize, Minimize, RotateCcw, Search, X } from 'lucide-react'
import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import {
  BACKGROUND_COLOR_PALETTE,
  BACKGROUND_PRESET_CATEGORIES,
} from '@/lib/backgroundPresets'
import { IMAGE_FILE_ACCEPT, isSupportedImageFile, readFileAsDataUrl } from '@/lib/imageFiles'
import { renderCollageImage, resolveTemplateDefinition } from '@/lib/imageProcessing/collage'
import { useEditorStore } from '@/store/editorStore'
import type { CollageState } from '@/types/editor'

function createBlankBgCollage(borderColor: string, backgroundImageSrc?: string): CollageState {
  return {
    templateId: '',
    aspectRatio: 1,
    width: 1080,
    height: 1080,
    spacing: 0,
    margins: 0,
    cornerRadius: 0,
    borderColor,
    backgroundImageSrc,
    backgroundImageFit: 'cover',
    photos: {},
  }
}

export function BackgroundPanel() {
  const image = useEditorStore((s) => s.image)
  const collage = useEditorStore((s) => s.collage)
  const setCollage = useEditorStore((s) => s.setCollage)

  const [query, setQuery] = useState('')
  const [expandedCat, setExpandedCat] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const renderSeqRef = useRef(0)

  const resolved = collage ? resolveTemplateDefinition(collage) : null
  const defaultBgColor = resolved?.staticTemplate?.backgroundColor ?? '#ffffff'
  const activeColor = collage?.borderColor ?? '#ffffff'
  const activeBgImage = collage?.backgroundImageSrc
  const bgFit = collage?.backgroundImageFit ?? 'cover'
  const hasBgImage = Boolean(activeBgImage)
  const isModified = Boolean(
    collage && (hasBgImage || activeColor.toLowerCase() !== defaultBgColor.toLowerCase()),
  )

  const commitCollage = (nextCollage: CollageState, recordHistory = true, preview = false) => {
    const seq = ++renderSeqRef.current
    void renderCollageImage(nextCollage, preview ? { preview: true } : undefined).then((rendered) => {
      if (seq !== renderSeqRef.current) return
      setCollage(nextCollage, rendered, recordHistory)
    })
  }

  const applyBgColor = (hex: string, recordHistory = true, preview = false) => {
    setError(null)
    if (collage) {
      commitCollage(
        { ...collage, borderColor: hex, backgroundImageSrc: undefined },
        recordHistory,
        preview,
      )
      return
    }
    if (!image) {
      commitCollage(createBlankBgCollage(hex), recordHistory, preview)
      return
    }
    setError('Open a template, collage, or blank canvas to replace its background color.')
  }

  const applyBgImage = (src: string, fit: 'cover' | 'contain' = 'cover') => {
    setError(null)
    if (collage) {
      commitCollage(
        {
          ...collage,
          backgroundImageSrc: src,
          backgroundImageFit: fit,
        },
        true,
      )
      return
    }
    if (!image) {
      commitCollage(
        { ...createBlankBgCollage('#ffffff', src), backgroundImageFit: fit },
        true,
      )
      return
    }
    setError('Open a template, collage, or blank canvas to replace its background image.')
  }

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!isSupportedImageFile(file)) {
      setError('Unsupported file format. Choose PNG, JPG, SVG, WEBP, or GIF.')
      return
    }
    try {
      const src = await readFileAsDataUrl(file)
      if (!src) return
      applyBgImage(src, 'contain')
    } catch {
      setError('Could not load this background image.')
    }
  }

  const handleStartBlankCanvas = () => {
    setError(null)
    commitCollage(createBlankBgCollage('#ffffff'), true)
  }

  const filteredCategories = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return BACKGROUND_PRESET_CATEGORIES
    return BACKGROUND_PRESET_CATEGORIES.map((cat) => {
      const catMatch = cat.label.toLowerCase().includes(q)
      const items = catMatch
        ? cat.items
        : cat.items.filter((item) => item.label.toLowerCase().includes(q))
      return { ...cat, items }
    }).filter((cat) => cat.items.length > 0)
  }, [query])

  return (
    <div className="flex flex-col gap-3.5">
      <input
        ref={fileInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        onChange={(e) => void handleUpload(e)}
        className="hidden"
      />

      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search backgrounds"
          aria-label="Search backgrounds"
          className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pr-7 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-800"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="absolute top-1/2 right-2 flex h-4 w-4 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>

      {/* Upload Background Image */}
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-700"
      >
        <ImagePlus className="h-3.5 w-3.5" />
        <span>{hasBgImage ? 'Replace Background Image' : 'Upload Background'}</span>
      </button>

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <span>{error}</span>
          {!collage && (
            <button
              type="button"
              onClick={handleStartBlankCanvas}
              className="w-fit cursor-pointer rounded-md bg-teal-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-teal-700"
            >
              Create Blank Canvas
            </button>
          )}
        </div>
      )}

      {/* Active Background Controls */}
      {collage && (hasBgImage || isModified) && (
        <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50/80 p-2 dark:border-slate-800 dark:bg-slate-900/50">
          <div className="flex items-center gap-2">
            {hasBgImage && activeBgImage ? (
              <img
                src={activeBgImage}
                alt="Active background"
                className="h-9 w-9 shrink-0 rounded-md border border-slate-300 object-cover dark:border-slate-600"
              />
            ) : (
              <span
                className="h-9 w-9 shrink-0 rounded-md border border-slate-300 dark:border-slate-600"
                style={{ backgroundColor: activeColor }}
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="truncate text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                {hasBgImage ? 'Image Background' : 'Color Background'}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {hasBgImage ? (bgFit === 'contain' ? 'Fit (full image)' : 'Fill (cover)') : activeColor.toUpperCase()}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {hasBgImage && (
                <button
                  type="button"
                  title="Remove background image"
                  aria-label="Remove background image"
                  onClick={() => commitCollage({ ...collage, backgroundImageSrc: undefined }, true)}
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400"
                >
                  <ImageOff className="h-3.5 w-3.5" />
                </button>
              )}
              {isModified && (
                <button
                  type="button"
                  title="Reset background to default"
                  aria-label="Reset background"
                  onClick={() =>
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
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {hasBgImage && (
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-800/80">
              <button
                type="button"
                onClick={() => commitCollage({ ...collage, backgroundImageFit: 'contain' }, true)}
                className={`flex h-7 cursor-pointer items-center justify-center gap-1 rounded-md text-[11px] font-semibold transition ${
                  bgFit === 'contain'
                    ? 'bg-teal-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                <Minimize className="h-3.5 w-3.5" />
                <span>Fit</span>
              </button>
              <button
                type="button"
                onClick={() => commitCollage({ ...collage, backgroundImageFit: 'cover' }, true)}
                className={`flex h-7 cursor-pointer items-center justify-center gap-1 rounded-md text-[11px] font-semibold transition ${
                  bgFit === 'cover'
                    ? 'bg-teal-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                <Maximize className="h-3.5 w-3.5" />
                <span>Fill</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Colors Section (Fotor-style compact grid) */}
      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">Colors</h3>
          {hasBgImage && (
            <span className="text-[10px] font-medium text-slate-400">Replaces image</span>
          )}
        </div>
        <div className="grid grid-cols-6 gap-1.5">
          <label
            title="Custom background color"
            className="relative flex aspect-square cursor-pointer items-center justify-center overflow-hidden rounded-md border border-slate-300 bg-gradient-to-tr from-rose-400 via-amber-300 to-sky-400 transition hover:scale-105 dark:border-slate-600"
          >
            <input
              type="color"
              aria-label="Custom background color"
              value={/^#[0-9a-f]{6}$/i.test(activeColor) ? activeColor : '#ffffff'}
              onChange={(e) => applyBgColor(e.target.value, false, true)}
              onBlur={(e) => applyBgColor(e.target.value, true, false)}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
            <span className="text-xs font-bold text-white drop-shadow">+</span>
          </label>
          {BACKGROUND_COLOR_PALETTE.slice(0, 17).map((hex) => {
            const isSelected =
              collage && !hasBgImage && activeColor.toLowerCase() === hex.toLowerCase()
            return (
              <button
                key={hex}
                type="button"
                title={hex}
                aria-label={`Set background color ${hex}`}
                onClick={() => applyBgColor(hex, true, false)}
                className={`aspect-square cursor-pointer rounded-md border border-slate-200 transition hover:scale-105 dark:border-slate-700 ${
                  isSelected ? 'ring-2 ring-teal-500 ring-offset-1 dark:ring-offset-[#161922]' : ''
                }`}
                style={{ backgroundColor: hex }}
              />
            )
          })}
        </div>
      </section>

      {/* Preset / Dummy Background Images by Category */}
      {filteredCategories.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          No matching backgrounds found.
        </div>
      ) : (
        <div className="flex flex-col gap-3.5">
          {filteredCategories.map((cat) => {
            const isExpanded = expandedCat === cat.id || Boolean(query.trim())
            const visibleItems = isExpanded ? cat.items : cat.items.slice(0, 3)
            const hasMore = !query.trim() && cat.items.length > 3

            return (
              <section key={cat.id} className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    {cat.label}
                  </h3>
                  {hasMore && (
                    <button
                      type="button"
                      onClick={() => setExpandedCat((prev) => (prev === cat.id ? null : cat.id))}
                      className="cursor-pointer text-[11px] font-medium text-teal-600 hover:underline dark:text-teal-400"
                    >
                      {isExpanded ? 'Show less' : `See all (${cat.items.length})`}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {visibleItems.map((item) => {
                    const isActive = activeBgImage === item.src
                    return (
                      <button
                        key={item.id}
                        type="button"
                        title={item.label}
                        aria-label={`Use ${item.label} background`}
                        onClick={() => applyBgImage(item.src)}
                        className={`group relative aspect-square cursor-pointer overflow-hidden rounded-lg border transition ${
                          isActive
                            ? 'border-teal-500 ring-2 ring-teal-500/40'
                            : 'border-slate-200 bg-slate-100 hover:border-teal-400 dark:border-slate-700 dark:bg-slate-800'
                        }`}
                      >
                        <img
                          src={item.src}
                          alt={item.label}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-150 group-hover:scale-105"
                        />
                      </button>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
