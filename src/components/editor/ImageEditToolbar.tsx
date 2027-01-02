'use client'

import {
  ArrowLeftRight,
  Crop,
  FlaskConical,
  FlipHorizontal2,
  Frame,
  Maximize,
  Minimize,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  Scissors,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react'
import { useRef, useState, type ChangeEvent } from 'react'
import { IMAGE_FILE_ACCEPT, isSupportedImageFile, readFileAsDataUrl } from '@/lib/imageFiles'
import {
  createCollageCellPhoto,
  renderCollageImage,
  resolveTemplateDefinition,
  swapCollagePhotos,
} from '@/lib/imageProcessing/collage'
import { loadHtmlImage } from '@/lib/imageProcessing/transforms'
import { useEditorStore } from '@/store/editorStore'
import type { CollageCellPhoto } from '@/types/editor'

export function ImageEditToolbar() {
  const collage = useEditorStore((s) => s.collage)
  const selectedCollageCell = useEditorStore((s) => s.selectedCollageCell)
  const collageLivePreview = useEditorStore((s) => s.collageLivePreview)

  const setCollage = useEditorStore((s) => s.setCollage)
  const setSelectedCollageCell = useEditorStore((s) => s.setSelectedCollageCell)
  const setCollageZoomEditCell = useEditorStore((s) => s.setCollageZoomEditCell)
  const setActiveTab = useEditorStore((s) => s.setActiveTab)
  const setIsCutoutMode = useEditorStore((s) => s.setIsCutoutMode)

  const [swapSource, setSwapSource] = useState<number | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const bgColorInputRef = useRef<HTMLInputElement | null>(null)
  const renderSeqRef = useRef(0)
  const bgRafRef = useRef<number | null>(null)
  const pendingBgRef = useRef<typeof collage>(null)

  if (!collage) return null
  const resolved = resolveTemplateDefinition(collage)
  const totalCells = resolved.cells.length
  if (totalCells === 0) return null
  const canEditBg = !resolved.staticTemplate?.backgroundImageSrc

  const cellIndex =
    selectedCollageCell !== null && selectedCollageCell < totalCells ? selectedCollageCell : 0
  const photo = collage.photos[cellIndex] ?? null
  const liveScale =
    collageLivePreview?.cellIndex === cellIndex ? collageLivePreview.photo.scale : photo?.scale ?? 1

  const commitCollage = (nextCollage: typeof collage, recordHistory = true) => {
    if (!nextCollage) return
    const seq = ++renderSeqRef.current
    void renderCollageImage(nextCollage).then((rendered) => {
      if (seq !== renderSeqRef.current) return
      setCollage(nextCollage, rendered, recordHistory)
    })
  }

  const updateCell = (updater: (prev: CollageCellPhoto) => CollageCellPhoto) => {
    if (!photo) return
    commitCollage(
      {
        ...collage,
        photos: {
          ...collage.photos,
          [cellIndex]: updater(photo),
        },
      },
      true,
    )
  }

  const handleReplaceFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !isSupportedImageFile(file)) return
    try {
      const src = await readFileAsDataUrl(file)
      if (!src) return
      const img = await loadHtmlImage(src)
      const nextPhoto = createCollageCellPhoto(src, img.naturalWidth, img.naturalHeight, 'cover')
      commitCollage(
        {
          ...collage,
          photos: {
            ...collage.photos,
            [cellIndex]: nextPhoto,
          },
        },
        true,
      )
    } catch {
      // Ignore unreadable image
    }
  }

  const handleBgColorChange = (hex: string, commit = false) => {
    const nextCollage = { ...collage, borderColor: hex }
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

  const handleRemove = () => {
    if (!photo) return
    const nextPhotos = { ...collage.photos }
    delete nextPhotos[cellIndex]
    commitCollage({ ...collage, photos: nextPhotos }, true)
  }

  const handleQuickSwap = (targetIndex: number) => {
    if (swapSource === null || swapSource === targetIndex) {
      setSwapSource(null)
      return
    }
    const nextPhotos = swapCollagePhotos(collage.photos, swapSource, targetIndex)
    setSelectedCollageCell(targetIndex)
    setSwapSource(null)
    commitCollage({ ...collage, photos: nextPhotos }, true)
  }

  // Desktop button classes
  const btnBase =
    'flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border text-xs font-medium transition'
  const btnIdle =
    'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
  const btnActive =
    'border-teal-500 bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300'

  // Mobile Fotor-style bottom bar item classes
  const mobItem =
    'flex min-w-[54px] shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-1.5 text-[10px] font-semibold text-slate-700 transition active:bg-slate-100 dark:text-slate-200 dark:active:bg-slate-800'

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        onChange={(e) => void handleReplaceFile(e)}
        className="hidden"
      />
      <input
        ref={bgColorInputRef}
        type="color"
        value={/^#[0-9a-f]{6}$/i.test(collage.borderColor) ? collage.borderColor : '#ffffff'}
        onChange={(e) => handleBgColorChange(e.target.value, false)}
        onBlur={(e) => handleBgColorChange(e.target.value, true)}
        className="sr-only"
      />

      {/* DESKTOP (md+): Sleek Top Image Edit Toolbar */}
      <div className="relative z-20 hidden w-full shrink-0 justify-center border-b border-slate-200/90 bg-white/95 px-4 py-1.5 backdrop-blur-md dark:border-slate-800 dark:bg-[#14171f]/95 md:flex">
        <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto py-0.5">
          {swapSource !== null ? (
            <>
              <span className="whitespace-nowrap px-2 text-xs font-semibold text-amber-600 dark:text-amber-400">
                Pick slot to swap with #{swapSource + 1}:
              </span>
              {resolved.cells.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={idx === swapSource}
                  onClick={() => handleQuickSwap(idx)}
                  className={`${btnBase} min-w-[30px] px-2 disabled:opacity-35 ${
                    idx === swapSource ? btnActive : btnIdle
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSwapSource(null)}
                className="ml-1 flex h-8 cursor-pointer items-center rounded-lg border border-amber-300 bg-amber-50 px-2.5 text-xs font-semibold text-amber-700 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
              >
                Cancel
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setActiveTab('adjust')}
                title="Edit photo adjustments"
                className={`${btnBase} px-2 ${btnIdle}`}
              >
                {photo ? (
                  <img
                    src={photo.src}
                    alt={`Slot ${cellIndex + 1}`}
                    className="h-5 w-5 rounded border border-slate-200 object-cover dark:border-slate-600"
                  />
                ) : (
                  <span className="flex h-5 w-5 items-center justify-center rounded bg-slate-100 text-[10px] font-bold text-slate-500 dark:bg-slate-700 dark:text-slate-300">
                    {cellIndex + 1}
                  </span>
                )}
                <span className="font-semibold">Edit Photo</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title={photo ? 'Replace photo' : 'Upload photo'}
                className={`${btnBase} border-teal-200 bg-teal-50/80 px-2 text-teal-700 hover:bg-teal-100 dark:border-teal-700/60 dark:bg-teal-500/15 dark:text-teal-300`}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{photo ? 'Replace' : 'Add'}</span>
              </button>

              <span className="mx-0.5 h-4 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

              <button
                type="button"
                onClick={() => {
                  setActiveTab('adjust')
                  setIsCutoutMode(true)
                }}
                title="Image Cutout (Remove / Keep areas)"
                className={`${btnBase} px-2 ${btnIdle}`}
              >
                <Scissors className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Cutout</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('filters')}
                title="Effects & Filters"
                aria-label="Effects and Filters"
                className={`${btnBase} px-2 ${btnIdle}`}
              >
                <FlaskConical className="h-3.5 w-3.5" />
                <span>Effects</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('adjust')}
                title="Adjust (Light, Color, Detail)"
                aria-label="Adjust"
                className={`${btnBase} px-2 ${btnIdle}`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Adjust</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('crop')}
                title="Crop & Resize"
                aria-label="Crop and Resize"
                className={`${btnBase} w-8 ${btnIdle}`}
              >
                <Crop className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('frames')}
                title="Frames"
                aria-label="Frames"
                className={`${btnBase} w-8 ${btnIdle}`}
              >
                <Frame className="h-3.5 w-3.5" />
              </button>

              {canEditBg && (
                <button
                  type="button"
                  onClick={() => bgColorInputRef.current?.click()}
                  title="Change background color"
                  aria-label="Change background color"
                  className={`${btnBase} gap-1.5 px-2 ${btnIdle}`}
                >
                  <span
                    className="h-4 w-4 rounded-full border border-slate-300 shadow-2xs dark:border-slate-500"
                    style={{ backgroundColor: collage.borderColor || '#ffffff' }}
                  />
                  <span className="hidden text-[11px] font-semibold lg:inline">BG</span>
                </button>
              )}

              {photo && (
                <>
                  <span className="mx-0.5 h-4 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

                  <button
                    type="button"
                    onClick={() => setCollageZoomEditCell(cellIndex)}
                    title="Zoom & reframe photo (or double-click cell)"
                    aria-label="Zoom and reframe photo"
                    className={`${btnBase} px-2 ${btnIdle}`}
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                    <span>Zoom</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      updateCell((p) => ({
                        ...p,
                        fitMode: p.fitMode === 'contain' ? 'cover' : 'contain',
                        scale: 1,
                        offsetX: 0,
                        offsetY: 0,
                      }))
                    }
                    title={photo.fitMode === 'contain' ? 'Fill shape (cover)' : 'Fit full photo (contain)'}
                    className={`${btnBase} px-2 ${btnIdle}`}
                  >
                    {photo.fitMode === 'contain' ? (
                      <>
                        <Maximize className="h-3.5 w-3.5" />
                        <span>Fill</span>
                      </>
                    ) : (
                      <>
                        <Minimize className="h-3.5 w-3.5" />
                        <span>Fit</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      updateCell((p) => ({
                        ...p,
                        scale: Math.max(
                          p.fitMode === 'contain' ? 0.5 : 1,
                          Number((p.scale - 0.15).toFixed(2)),
                        ),
                      }))
                    }
                    title="Zoom out"
                    aria-label="Zoom out photo"
                    className={`${btnBase} w-7 ${btnIdle}`}
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-[36px] text-center text-[11px] font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                    {Math.round(liveScale * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateCell((p) => ({
                        ...p,
                        scale: Math.min(4, Number((p.scale + 0.15).toFixed(2))),
                      }))
                    }
                    title="Zoom in"
                    aria-label="Zoom in photo"
                    className={`${btnBase} w-7 ${btnIdle}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => updateCell((p) => ({ ...p, rotation: (p.rotation + 90) % 360 }))}
                    title="Rotate 90°"
                    aria-label="Rotate 90 degrees"
                    className={`${btnBase} w-8 ${btnIdle}`}
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateCell((p) => ({ ...p, flipX: !p.flipX }))}
                    title="Flip horizontal"
                    aria-label="Flip horizontal"
                    className={`${btnBase} w-8 ${btnIdle}`}
                  >
                    <FlipHorizontal2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateCell((p) => ({
                        ...p,
                        scale: 1,
                        offsetX: 0,
                        offsetY: 0,
                        rotation: 0,
                        flipX: false,
                        flipY: false,
                      }))
                    }
                    title="Reset photo framing"
                    aria-label="Reset photo framing"
                    className={`${btnBase} w-8 ${btnIdle}`}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>

                  {totalCells > 1 && (
                    <button
                      type="button"
                      onClick={() => setSwapSource(cellIndex)}
                      title="Swap with another cell (or drag onto another cell)"
                      aria-label="Swap photo"
                      className={`${btnBase} w-8 ${btnIdle}`}
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleRemove}
                    title="Remove photo"
                    aria-label="Remove photo"
                    className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-600 transition hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400 dark:hover:bg-red-950/70"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* MOBILE (< md): Fotor-style Bottom Docked Contextual Image Edit Bar (replaces main bottom nav while editing photo) */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center border-t border-slate-200 bg-white/98 px-1.5 py-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgba(15,23,42,0.08)] backdrop-blur-md dark:border-slate-800 dark:bg-[#14171f]/98 md:hidden">
        {swapSource !== null ? (
          <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto px-1 py-1">
            <span className="whitespace-nowrap text-[11px] font-semibold text-amber-600 dark:text-amber-400">
              Swap #{swapSource + 1} with:
            </span>
            {resolved.cells.map((_, idx) => (
              <button
                key={idx}
                type="button"
                disabled={idx === swapSource}
                onClick={() => handleQuickSwap(idx)}
                className="flex h-8 min-w-[32px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700 disabled:opacity-35 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {idx + 1}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setSwapSource(null)}
              className="ml-auto shrink-0 cursor-pointer rounded-lg bg-amber-100 px-2.5 py-1.5 text-[11px] font-semibold text-amber-700"
            >
              Cancel
            </button>
          </div>
        ) : (
          <div className="no-scrollbar flex flex-1 items-center gap-0.5 overflow-x-auto pr-1">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={`${mobItem} text-teal-600 dark:text-teal-400`}
            >
              <Upload className="h-[18px] w-[18px]" strokeWidth={1.9} />
              <span>{photo ? 'Replace' : 'Add'}</span>
            </button>

            {photo && (
              <button
                type="button"
                onClick={() => setCollageZoomEditCell(cellIndex)}
                className={mobItem}
              >
                <ZoomIn className="h-[18px] w-[18px]" strokeWidth={1.8} />
                <span>Zoom</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('adjust')}
              className={mobItem}
            >
              <SlidersHorizontal className="h-[18px] w-[18px]" strokeWidth={1.8} />
              <span>Adjust</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('filters')}
              className={mobItem}
            >
              <FlaskConical className="h-[18px] w-[18px]" strokeWidth={1.8} />
              <span>Effects</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('adjust')
                setIsCutoutMode(true)
              }}
              className={mobItem}
            >
              <Scissors className="h-[18px] w-[18px]" strokeWidth={1.8} />
              <span>Cutout</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('crop')}
              className={mobItem}
            >
              <Crop className="h-[18px] w-[18px]" strokeWidth={1.8} />
              <span>Crop</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('frames')}
              className={mobItem}
            >
              <Frame className="h-[18px] w-[18px]" strokeWidth={1.8} />
              <span>Frames</span>
            </button>

            {canEditBg && (
              <button
                type="button"
                onClick={() => bgColorInputRef.current?.click()}
                className={mobItem}
              >
                <span
                  className="h-[18px] w-[18px] rounded-full border border-slate-300 dark:border-slate-500"
                  style={{ backgroundColor: collage.borderColor || '#ffffff' }}
                />
                <span>BG</span>
              </button>
            )}

            {photo && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    updateCell((p) => ({
                      ...p,
                      fitMode: p.fitMode === 'contain' ? 'cover' : 'contain',
                      scale: 1,
                      offsetX: 0,
                      offsetY: 0,
                    }))
                  }
                  className={mobItem}
                >
                  {photo.fitMode === 'contain' ? (
                    <>
                      <Maximize className="h-[18px] w-[18px]" strokeWidth={1.8} />
                      <span>Fill</span>
                    </>
                  ) : (
                    <>
                      <Minimize className="h-[18px] w-[18px]" strokeWidth={1.8} />
                      <span>Fit</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => updateCell((p) => ({ ...p, rotation: (p.rotation + 90) % 360 }))}
                  className={mobItem}
                >
                  <RotateCw className="h-[18px] w-[18px]" strokeWidth={1.8} />
                  <span>Rotate</span>
                </button>
                <button
                  type="button"
                  onClick={() => updateCell((p) => ({ ...p, flipX: !p.flipX }))}
                  className={mobItem}
                >
                  <FlipHorizontal2 className="h-[18px] w-[18px]" strokeWidth={1.8} />
                  <span>Flip</span>
                </button>
                {totalCells > 1 && (
                  <button
                    type="button"
                    onClick={() => setSwapSource(cellIndex)}
                    className={mobItem}
                  >
                    <ArrowLeftRight className="h-[18px] w-[18px]" strokeWidth={1.8} />
                    <span>Swap</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    updateCell((p) => ({
                      ...p,
                      scale: 1,
                      offsetX: 0,
                      offsetY: 0,
                      rotation: 0,
                      flipX: false,
                      flipY: false,
                    }))
                  }
                  className={mobItem}
                >
                  <RotateCcw className="h-[18px] w-[18px]" strokeWidth={1.8} />
                  <span>Reset</span>
                </button>
                <button
                  type="button"
                  onClick={handleRemove}
                  className={`${mobItem} text-rose-600 dark:text-rose-400`}
                >
                  <Trash2 className="h-[18px] w-[18px]" strokeWidth={1.8} />
                  <span>Delete</span>
                </button>
              </>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => setSelectedCollageCell(null)}
          aria-label="Close photo tools"
          title="Done editing photo"
          className="ml-1 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </>
  )
}
