'use client'

import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Crop,
  FilePlus2,
  FlaskConical,
  FlipHorizontal2,
  Frame,
  ImagePlus,
  Italic,
  Layers,
  LayoutGrid,
  Minus,
  Move,
  Plus,
  Search,
  Shapes,
  SlidersHorizontal,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react'
import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import {
  materializeTemplateTexts,
  STATIC_COLLAGE_TEMPLATES,
  type StaticCollageTemplate,
  type StaticTemplateCategory,
} from '@/lib/collageTemplates'
import {
  BLANK_TEMPLATE_PRESETS,
  createBlankCanvasImage,
  IMAGE_FILE_ACCEPT,
  isSupportedImageFile,
  readFileAsDataUrl,
  SUPPORTED_FORMATS_LABEL,
} from '@/lib/imageFiles'
import { renderCollageImage } from '@/lib/imageProcessing/collage'
import { loadHtmlImage } from '@/lib/imageProcessing/transforms'
import { FONT_FAMILIES } from '@/lib/textTemplates'
import { useEditorStore } from '@/store/editorStore'
import type {
  CollageCellPhoto,
  CollageState,
  EditorTab,
  OverlayImageObject,
} from '@/types/editor'
import { RangeSlider } from '../ui/RangeSlider'

export type MobileTemplatesDrawerTab = 'browse' | 'edit' | 'tools'

type TemplatesPanelProps = {
  mobileSection?: MobileTemplatesDrawerTab
  onTemplateAppliedMobile?: () => void
}

const EMPTY_OVERLAYS: OverlayImageObject[] = []

const CATEGORY_TABS: Array<{ id: StaticTemplateCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'travel', label: 'Travel' },
  { id: 'love', label: 'Love' },
  { id: 'retro', label: 'Retro' },
]

const BLANK_BG_SWATCHES = ['#ffffff', '#0f172a', '#f8fafc', '#fef3c7', '#ecfdf5', '#fdf2f5', '#0d9488']

const QUICK_TOOL_LINKS: Array<{ id: EditorTab; label: string; Icon: typeof Crop }> = [
  { id: 'crop', label: 'Crop', Icon: Crop },
  { id: 'adjust', label: 'Adjust', Icon: SlidersHorizontal },
  { id: 'filters', label: 'Effects', Icon: FlaskConical },
  { id: 'frames', label: 'Frames', Icon: Frame },
  { id: 'text', label: 'Text', Icon: Type },
  { id: 'shapes', label: 'Shapes', Icon: Shapes },
  { id: 'collage', label: 'Collage', Icon: LayoutGrid },
]

function TemplateMiniPreview({ tpl }: { tpl: StaticCollageTemplate }) {
  const mainTitle = tpl.texts[0]
  return (
    <div
      className="relative h-full w-full overflow-hidden rounded-md"
      style={{ backgroundColor: tpl.backgroundColor }}
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full">
        {tpl.decorationsBefore?.map((dec, idx) =>
          dec.kind === 'rect' ? (
            <rect
              key={`db-${idx}`}
              x={dec.x}
              y={dec.y}
              width={dec.width}
              height={dec.height}
              rx={dec.rx ?? 0}
              fill={dec.fill}
              stroke={dec.stroke}
              strokeWidth={dec.strokeWidth}
              opacity={dec.opacity ?? 1}
            />
          ) : dec.kind === 'path' ? (
            <path
              key={`db-${idx}`}
              d={dec.d}
              fill={dec.fill ?? 'none'}
              stroke={dec.stroke}
              strokeWidth={dec.strokeWidth}
              opacity={dec.opacity ?? 1}
            />
          ) : (
            <line
              key={`db-${idx}`}
              x1={dec.x1}
              y1={dec.y1}
              x2={dec.x2}
              y2={dec.y2}
              stroke={dec.stroke}
              strokeWidth={dec.strokeWidth}
              opacity={dec.opacity ?? 1}
            />
          ),
        )}

        <defs>
          {tpl.cells.map((cell, idx) => (
            <clipPath key={`cp-${tpl.id}-${idx}`} id={`cp-${tpl.id}-${idx}`}>
              <path d={cell.d} />
            </clipPath>
          ))}
        </defs>

        {tpl.cells.map((cell, idx) => {
          const imgSrc = tpl.defaultPhotoSrcs[idx % tpl.defaultPhotoSrcs.length]
          return (
            <g key={`c-${idx}`}>
              {tpl.cellFrameStyle && (
                <rect
                  x={cell.bbox.x - tpl.cellFrameStyle.padX}
                  y={cell.bbox.y - tpl.cellFrameStyle.padTop}
                  width={cell.bbox.width + tpl.cellFrameStyle.padX * 2}
                  height={
                    cell.bbox.height + tpl.cellFrameStyle.padTop + tpl.cellFrameStyle.padBottom
                  }
                  fill={tpl.cellFrameStyle.color}
                />
              )}
              <image
                href={imgSrc}
                x={cell.bbox.x}
                y={cell.bbox.y}
                width={cell.bbox.width}
                height={cell.bbox.height}
                preserveAspectRatio="xMidYMid slice"
                clipPath={`url(#cp-${tpl.id}-${idx})`}
              />
            </g>
          )
        })}

        {tpl.decorationsAfter?.map((dec, idx) =>
          dec.kind === 'rect' ? (
            <rect
              key={`da-${idx}`}
              x={dec.x}
              y={dec.y}
              width={dec.width}
              height={dec.height}
              rx={dec.rx ?? 0}
              fill={dec.fill}
              stroke={dec.stroke}
              strokeWidth={dec.strokeWidth}
              opacity={dec.opacity ?? 1}
            />
          ) : dec.kind === 'path' ? (
            <path
              key={`da-${idx}`}
              d={dec.d}
              fill={dec.fill ?? 'none'}
              stroke={dec.stroke}
              strokeWidth={dec.strokeWidth}
              opacity={dec.opacity ?? 1}
            />
          ) : (
            <line
              key={`da-${idx}`}
              x1={dec.x1}
              y1={dec.y1}
              x2={dec.x2}
              y2={dec.y2}
              stroke={dec.stroke}
              strokeWidth={dec.strokeWidth}
              opacity={dec.opacity ?? 1}
            />
          ),
        )}
      </svg>

      {mainTitle && (
        <div
          className="pointer-events-none absolute inset-x-1.5 truncate text-center leading-tight"
          style={{
            top: `${Math.min(84, (mainTitle.y / tpl.height) * 100)}%`,
            color: mainTitle.fill,
            fontFamily: mainTitle.fontFamily,
            fontSize: '9px',
            fontWeight: mainTitle.fontWeight === 'bold' ? 700 : 500,
            fontStyle: mainTitle.fontStyle,
          }}
        >
          {mainTitle.text}
        </div>
      )}
    </div>
  )
}

export function TemplatesPanel({
  mobileSection = 'browse',
  onTemplateAppliedMobile,
}: TemplatesPanelProps) {
  const image = useEditorStore((s) => s.image)
  const collage = useEditorStore((s) => s.collage)
  const texts = useEditorStore((s) => s.texts)
  const textDraft = useEditorStore((s) => s.textDraft)
  const overlayImages = useEditorStore((s) => s.overlayImages) ?? EMPTY_OVERLAYS
  const selectedId = useEditorStore((s) => s.selectedId)
  const templatePhotoEditMode = useEditorStore((s) => s.templatePhotoEditMode)

  const loadImage = useEditorStore((s) => s.loadImage)
  const commitState = useEditorStore((s) => s.commitState)
  const setCollage = useEditorStore((s) => s.setCollage)
  const setActiveTab = useEditorStore((s) => s.setActiveTab)
  const setSelectedId = useEditorStore((s) => s.setSelectedId)
  const setSelectedCollageCell = useEditorStore((s) => s.setSelectedCollageCell)
  const setTemplateLoading = useEditorStore((s) => s.setTemplateLoading)
  const setTemplatePhotoEditMode = useEditorStore((s) => s.setTemplatePhotoEditMode)
  const addText = useEditorStore((s) => s.addText)
  const updateText = useEditorStore((s) => s.updateText)
  const addOverlayImage = useEditorStore((s) => s.addOverlayImage)
  const updateOverlayImage = useEditorStore((s) => s.updateOverlayImage)
  const moveOverlayImageLayer = useEditorStore((s) => s.moveOverlayImageLayer)
  const deleteSelected = useEditorStore((s) => s.deleteSelected)

  const [searchQuery, setSearchQuery] = useState('')
  const [category, setCategory] = useState<StaticTemplateCategory>('all')
  const [loadingId, setLoadingId] = useState<string | null>(null)
  const [panelError, setPanelError] = useState<string | null>(null)
  const [showBlankCreator, setShowBlankCreator] = useState(false)
  const [blankWidth, setBlankWidth] = useState(1080)
  const [blankHeight, setBlankHeight] = useState(1080)
  const [blankBg, setBlankBg] = useState('#ffffff')

  const singleFileInputRef = useRef<HTMLInputElement | null>(null)
  const multiFileInputRef = useRef<HTMLInputElement | null>(null)
  const ownTemplateInputRef = useRef<HTMLInputElement | null>(null)
  const overlayImageInputRef = useRef<HTMLInputElement | null>(null)
  const targetCellRef = useRef<number>(0)

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return STATIC_COLLAGE_TEMPLATES.filter((tpl) => {
      if (category !== 'all' && tpl.category !== category) return false
      if (!q) return true
      return (
        tpl.label.toLowerCase().includes(q) ||
        tpl.subtitle.toLowerCase().includes(q) ||
        tpl.category.toLowerCase().includes(q)
      )
    })
  }, [category, searchQuery])

  const activeStaticTpl = collage?.activeStaticTemplateId
    ? (STATIC_COLLAGE_TEMPLATES.find((t) => t.id === collage.activeStaticTemplateId) ?? null)
    : null

  const selectedOverlay = overlayImages.find((item) => item.id === selectedId) ?? null

  const handleApplyTemplate = async (tpl: StaticCollageTemplate) => {
    if (loadingId) return
    setLoadingId(tpl.id)
    setPanelError(null)
    setTemplateLoading(true)
    setTemplatePhotoEditMode(false)
    try {
      const photos: Record<number, CollageCellPhoto> = {}
      await Promise.all(
        tpl.cells.map(async (_, idx) => {
          const src = tpl.defaultPhotoSrcs[idx % tpl.defaultPhotoSrcs.length]
          try {
            const img = await loadHtmlImage(src)
            photos[idx] = {
              src,
              naturalWidth: img.naturalWidth,
              naturalHeight: img.naturalHeight,
              scale: 1,
              offsetX: 0,
              offsetY: 0,
              rotation: 0,
              fitMode: 'cover',
              flipX: false,
              flipY: false,
            }
          } catch {
            // Skip if sample image fails
          }
        }),
      )

      const nextCollage: CollageState = {
        templateId: tpl.id,
        activeStaticTemplateId: tpl.id,
        aspectRatio: tpl.aspectRatio,
        width: tpl.width,
        height: tpl.height,
        spacing: tpl.spacing,
        margins: tpl.margins,
        cornerRadius: tpl.cornerRadius,
        borderColor: tpl.backgroundColor,
        photos,
      }
      const rendered = await renderCollageImage(nextCollage)
      const nextTexts = materializeTemplateTexts(tpl)
      setSelectedCollageCell(0)
      commitState({
        collage: nextCollage,
        image: rendered,
        texts: nextTexts,
        textGraphics: [],
        shapes: [],
        overlayImages: [],
        ungroupedGroupIds: [],
      })
      onTemplateAppliedMobile?.()
    } catch {
      setPanelError(`Could not load “${tpl.label}”. Please try again.`)
      setTemplateLoading(false)
    } finally {
      setLoadingId(null)
    }
  }

  const handleUploadOwnTemplate = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!isSupportedImageFile(file)) {
      setPanelError(`Unsupported file. Please choose ${SUPPORTED_FORMATS_LABEL}.`)
      return
    }
    setPanelError(null)
    try {
      const src = await readFileAsDataUrl(file)
      if (!src) throw new Error('Empty image')
      const img = await loadHtmlImage(src)
      loadImage({ src, width: img.naturalWidth, height: img.naturalHeight }, Boolean(image))
      setShowBlankCreator(false)
      onTemplateAppliedMobile?.()
    } catch {
      setPanelError('Could not open this template image. Try PNG, JPG, WEBP, SVG, or GIF.')
    }
  }

  const handleCreateBlankTemplate = () => {
    const w = Math.min(4096, Math.max(100, Number(blankWidth) || 1080))
    const h = Math.min(4096, Math.max(100, Number(blankHeight) || 1080))
    const blank = createBlankCanvasImage(w, h, blankBg)
    setPanelError(null)
    loadImage(blank, Boolean(image))
    setShowBlankCreator(false)
    onTemplateAppliedMobile?.()
  }

  const handleAddTemplateText = () => {
    const baseImage = image ?? createBlankCanvasImage(1080, 1080, '#ffffff')
    if (!image) loadImage(baseImage, false)
    const nextSize = Math.max(24, Math.round(Math.min(baseImage.width, baseImage.height) * 0.055))
    const boxWidth = Math.min(baseImage.width * 0.78, 420)
    addText({
      id: `text-${Date.now()}`,
      x: Math.max(16, Math.round(baseImage.width / 2 - boxWidth / 2)),
      y: Math.max(16, Math.round(baseImage.height / 2 - nextSize / 2)),
      width: boxWidth,
      rotation: 0,
      text: 'Your Text Here',
      fontSize: nextSize,
      fontFamily: textDraft.fontFamily,
      fontWeight: textDraft.fontWeight,
      fontStyle: textDraft.fontStyle,
      underline: textDraft.underline,
      textAlign: 'center',
      fill: '#1e293b',
      opacity: 100,
      shadow: { ...textDraft.shadow },
    })
  }

  const handleAddOverlayFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    e.target.value = ''
    if (!files || files.length === 0) return

    const validFiles = Array.from(files).filter(isSupportedImageFile)
    if (validFiles.length === 0) {
      setPanelError(`Unsupported file. Please choose ${SUPPORTED_FORMATS_LABEL}.`)
      return
    }

    setPanelError(null)
    const baseImage = image ?? createBlankCanvasImage(1080, 1080, '#ffffff')
    if (!image) {
      loadImage(baseImage, false)
    }

    for (let i = 0; i < validFiles.length; i++) {
      const file = validFiles[i]
      try {
        const src = await readFileAsDataUrl(file)
        if (!src) continue
        const img = await loadHtmlImage(src)
        const maxW = baseImage.width * 0.42
        const maxH = baseImage.height * 0.42
        const fitScale = Math.min(
          maxW / Math.max(1, img.naturalWidth),
          maxH / Math.max(1, img.naturalHeight),
          1,
        )
        const w = Math.max(48, Math.round(img.naturalWidth * fitScale))
        const h = Math.max(48, Math.round(img.naturalHeight * fitScale))
        const offset = i * 24
        addOverlayImage({
          id: `ov-${Date.now()}-${i}`,
          src,
          label: file.name.replace(/\.[^.]+$/, '') || `Image ${overlayImages.length + i + 1}`,
          x: Math.max(0, Math.round(baseImage.width / 2 - w / 2 + offset)),
          y: Math.max(0, Math.round(baseImage.height / 2 - h / 2 + offset)),
          width: w,
          height: h,
          rotation: 0,
          opacity: 100,
          flipX: false,
          flipY: false,
        })
      } catch {
        setPanelError(`Could not add “${file.name}”. Try another image format.`)
      }
    }
  }

  const handleReplaceFiles = async (files: FileList, startIdx: number, replaceAll = false) => {
    if (!collage || !activeStaticTpl) return
    const imageFiles = Array.from(files).filter(isSupportedImageFile)
    if (imageFiles.length === 0) {
      setPanelError(`Unsupported file. Please choose ${SUPPORTED_FORMATS_LABEL}.`)
      return
    }
    setPanelError(null)

    const loaded = await Promise.all(
      imageFiles.map(async (file): Promise<CollageCellPhoto | null> => {
        try {
          const src = await readFileAsDataUrl(file)
          if (!src) return null
          const img = await loadHtmlImage(src)
          return {
            src,
            naturalWidth: img.naturalWidth,
            naturalHeight: img.naturalHeight,
            scale: 1,
            offsetX: 0,
            offsetY: 0,
            rotation: 0,
            fitMode: 'cover',
            flipX: false,
            flipY: false,
          } satisfies CollageCellPhoto
        } catch {
          return null
        }
      }),
    )
    const valid = loaded.filter((p): p is CollageCellPhoto => p !== null)
    if (valid.length === 0) {
      setPanelError('Could not load the selected photo(s).')
      return
    }

    const nextPhotos = { ...collage.photos }
    const total = activeStaticTpl.cells.length
    if (replaceAll) {
      valid.forEach((p, idx) => {
        if (idx < total) nextPhotos[idx] = p
      })
    } else {
      valid.forEach((p, idx) => {
        nextPhotos[(startIdx + idx) % total] = p
      })
    }

    const nextCollage = { ...collage, photos: nextPhotos }
    const rendered = await renderCollageImage(nextCollage)
    setCollage(nextCollage, rendered, true)
  }

  const hasEditableContent = Boolean(activeStaticTpl && collage) || texts.length > 0 || Boolean(image)

  return (
    <div className="flex flex-col gap-3.5">
      <input
        ref={singleFileInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          if (e.target.files?.length) {
            void handleReplaceFiles(e.target.files, targetCellRef.current, false)
          }
          e.target.value = ''
        }}
        className="hidden"
      />
      <input
        ref={multiFileInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        multiple
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          if (e.target.files?.length) {
            void handleReplaceFiles(e.target.files, 0, true)
          }
          e.target.value = ''
        }}
        className="hidden"
      />
      <input
        ref={ownTemplateInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        onChange={(e) => void handleUploadOwnTemplate(e)}
        className="hidden"
      />
      <input
        ref={overlayImageInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        multiple
        onChange={(e) => void handleAddOverlayFiles(e)}
        className="hidden"
      />

      {panelError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11px] text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <span>{panelError}</span>
          <button
            type="button"
            onClick={() => setPanelError(null)}
            aria-label="Dismiss error"
            className="shrink-0 cursor-pointer text-rose-500 hover:text-rose-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* BROWSE SECTION: Upload Own Template, Blank Scratch, Search, Categories, Curated Grid */}
      <div
        className={`${
          mobileSection === 'browse' ? 'flex' : 'hidden md:flex'
        } flex-col gap-3`}
      >
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => ownTemplateInputRef.current?.click()}
            className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-2.5 py-2 text-[11px] font-semibold text-white shadow-xs transition hover:bg-teal-700"
          >
            <Upload className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Upload Template</span>
          </button>
          <button
            type="button"
            onClick={() => setShowBlankCreator((v) => !v)}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-[11px] font-semibold transition ${
              showBlankCreator
                ? 'border-teal-500 bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <FilePlus2 className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
            <span className="truncate">Blank Canvas</span>
          </button>
        </div>

        <p className="-mt-1.5 text-center text-[10px] text-slate-400 dark:text-slate-500">
          Supports {SUPPORTED_FORMATS_LABEL}
        </p>

        {showBlankCreator && (
          <section className="flex flex-col gap-2.5 rounded-xl border border-teal-200/80 bg-teal-50/40 p-2.5 dark:border-teal-500/30 dark:bg-teal-950/20">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-teal-800 dark:text-teal-300">
                Start from Scratch
              </span>
              <button
                type="button"
                onClick={() => setShowBlankCreator(false)}
                aria-label="Close blank canvas creator"
                className="cursor-pointer rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {BLANK_TEMPLATE_PRESETS.map((preset) => {
                const isSelected = blankWidth === preset.width && blankHeight === preset.height
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setBlankWidth(preset.width)
                      setBlankHeight(preset.height)
                    }}
                    className={`flex cursor-pointer flex-col rounded-lg border px-2 py-1.5 text-left transition ${
                      isSelected
                        ? 'border-teal-500 bg-white text-teal-700 ring-1 ring-teal-500/40 dark:bg-slate-800 dark:text-teal-300'
                        : 'border-slate-200 bg-white/80 text-slate-700 hover:border-teal-400 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200'
                    }`}
                  >
                    <span className="truncate text-[11px] font-semibold">{preset.label}</span>
                    <span className="text-[10px] text-slate-400 tabular-nums">{preset.sizeLabel}</span>
                  </button>
                )
              })}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <label className="flex flex-col gap-0.5 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                Width (px)
                <input
                  type="number"
                  min={100}
                  max={4096}
                  value={blankWidth}
                  onChange={(e) => setBlankWidth(Number(e.target.value))}
                  className="h-7 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-800 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </label>
              <label className="flex flex-col gap-0.5 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                Height (px)
                <input
                  type="number"
                  min={100}
                  max={4096}
                  value={blankHeight}
                  onChange={(e) => setBlankHeight(Number(e.target.value))}
                  className="h-7 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-800 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </label>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                Canvas
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  title="Transparent"
                  aria-label="Transparent background"
                  onClick={() => setBlankBg('transparent')}
                  className={`h-5 w-5 cursor-pointer rounded-full border border-slate-300 dark:border-slate-600 ${
                    blankBg === 'transparent' ? 'ring-2 ring-teal-500 ring-offset-1' : ''
                  }`}
                  style={{
                    backgroundImage:
                      'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
                    backgroundSize: '8px 8px',
                    backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0',
                  }}
                />
                {BLANK_BG_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    title={hex}
                    aria-label={`Canvas color ${hex}`}
                    onClick={() => setBlankBg(hex)}
                    className={`h-5 w-5 cursor-pointer rounded-full border border-slate-300 dark:border-slate-600 ${
                      blankBg.toLowerCase() === hex.toLowerCase()
                        ? 'ring-2 ring-teal-500 ring-offset-1'
                        : ''
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
                <input
                  type="color"
                  value={blankBg === 'transparent' ? '#ffffff' : blankBg}
                  aria-label="Custom canvas color"
                  onChange={(e) => setBlankBg(e.target.value)}
                  className="h-5 w-6 cursor-pointer rounded border border-slate-300 bg-transparent p-0 dark:border-slate-600"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleCreateBlankTemplate}
              className="w-full cursor-pointer rounded-lg bg-teal-600 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-700"
            >
              Create Blank Canvas
            </button>
          </section>
        )}

        {/* Search Templates */}
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Templates"
            aria-label="Search Templates"
            className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pr-7 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-800"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2 flex h-4 w-4 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        {/* Category Filter Pills */}
        <div className="editor-scrollbar flex items-center gap-1 overflow-x-auto pb-1">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`h-6 shrink-0 cursor-pointer rounded-full px-2.5 text-[11px] font-semibold transition ${
                category === tab.id
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Curated Templates ({filteredTemplates.length})
          </span>
          <button
            type="button"
            onClick={() => setActiveTab('collage')}
            className="flex cursor-pointer items-center gap-1 text-[11px] font-medium text-teal-600 hover:underline dark:text-teal-400"
          >
            <LayoutGrid className="h-3 w-3" />
            <span>Blank Layouts</span>
          </button>
        </div>

        {filteredTemplates.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            No matching templates found.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {filteredTemplates.map((tpl) => {
              const isActive = collage?.activeStaticTemplateId === tpl.id
              const isLoading = loadingId === tpl.id
              return (
                <button
                  key={tpl.id}
                  type="button"
                  disabled={Boolean(loadingId)}
                  onClick={() => void handleApplyTemplate(tpl)}
                  className={`group flex cursor-pointer flex-col overflow-hidden rounded-xl border text-left transition ${
                    isActive
                      ? 'border-teal-500 ring-2 ring-teal-500/40'
                      : 'border-slate-200 bg-white hover:border-teal-400 hover:shadow-sm dark:border-slate-700 dark:bg-slate-800/80'
                  }`}
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden p-1.5">
                    <TemplateMiniPreview tpl={tpl} />
                    {isLoading && (
                      <span className="absolute inset-0 flex items-center justify-center bg-slate-950/45 text-white">
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      </span>
                    )}
                    <span className="pointer-events-none absolute top-2.5 right-2.5 rounded bg-slate-900/75 px-1.5 py-0.5 text-[9px] font-bold text-white">
                      {tpl.aspectLabel}
                    </span>
                  </div>
                  <div className="border-t border-slate-100 px-2 py-1.5 dark:border-slate-700/70">
                    <p className="truncate text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                      {tpl.label}
                    </p>
                    <p className="truncate text-[10px] text-slate-400">
                      {tpl.cells.length} photos • editable text
                    </p>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* EDIT SECTION: Replace Template Photos & Edit Template Texts inline (works great on mobile & desktop!) */}
      <div
        className={`${
          mobileSection === 'edit' ? 'flex' : 'hidden md:flex'
        } flex-col gap-3`}
      >
        {!hasEditableContent && (
          <div className="rounded-xl border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            Select a template, upload an image, or create a blank canvas to edit photos and text.
          </div>
        )}

        {activeStaticTpl && collage && (
          <div className="flex flex-col gap-2.5 rounded-xl border border-teal-200/80 bg-teal-50/50 p-2.5 dark:border-teal-500/30 dark:bg-teal-950/20">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[11px] font-bold text-teal-800 dark:text-teal-300">
                {activeStaticTpl.label} Photos
              </span>
              <button
                type="button"
                onClick={() => setTemplatePhotoEditMode(!templatePhotoEditMode)}
                className={`flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold shadow-2xs transition ${
                  templatePhotoEditMode
                    ? 'bg-teal-600 text-white hover:bg-teal-700'
                    : 'bg-white text-teal-700 ring-1 ring-teal-200 hover:bg-teal-50 dark:bg-slate-800 dark:text-teal-300 dark:ring-teal-700/50'
                }`}
              >
                <Move className="h-3 w-3" />
                <span>{templatePhotoEditMode ? 'Done Pan' : 'Pan Photos'}</span>
              </button>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {activeStaticTpl.cells.map((_, idx) => {
                const photo = collage.photos[idx]
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      targetCellRef.current = idx
                      singleFileInputRef.current?.click()
                    }}
                    title={`Replace Photo ${idx + 1}`}
                    className="group relative aspect-square cursor-pointer overflow-hidden rounded-md border border-slate-200 bg-white hover:border-teal-500 dark:border-slate-700 dark:bg-slate-800"
                  >
                    {photo ? (
                      <img
                        src={photo.src}
                        alt={`Slot ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Upload className="m-auto h-3.5 w-3.5 text-slate-400" />
                    )}
                    <span className="absolute inset-0 flex items-center justify-center bg-slate-950/40 text-white opacity-0 transition group-hover:opacity-100">
                      <Upload className="h-3 w-3" />
                    </span>
                    <span className="pointer-events-none absolute bottom-0.5 left-0.5 rounded bg-slate-950/65 px-1 text-[8px] font-bold text-white">
                      {idx + 1}
                    </span>
                  </button>
                )
              })}
            </div>

            <button
              type="button"
              onClick={() => multiFileInputRef.current?.click()}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-teal-700"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span>Replace All Photos</span>
            </button>
          </div>
        )}

        {/* Inline Template Text Layers Editor */}
        {image && (
          <section className="flex flex-col gap-2 rounded-xl border border-slate-200/90 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-900/50">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                <Type className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                <span>Template Text ({texts.length})</span>
              </span>
              <button
                type="button"
                onClick={handleAddTemplateText}
                className="flex cursor-pointer items-center gap-1 rounded-md border border-teal-200 bg-white px-2 py-1 text-[10px] font-semibold text-teal-700 transition hover:bg-teal-50 dark:border-teal-700/50 dark:bg-slate-800 dark:text-teal-300"
              >
                <Plus className="h-3 w-3" />
                <span>Add Text</span>
              </button>
            </div>

            {texts.length === 0 ? (
              <p className="text-[11px] text-slate-400">
                No text on this canvas yet. Tap Add Text to start.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {texts.map((t, idx) => {
                  const isSelected = selectedId === t.id
                  return (
                    <div
                      key={t.id}
                      onClick={() => setSelectedId(t.id)}
                      className={`flex flex-col gap-1.5 rounded-lg border p-2 transition ${
                        isSelected
                          ? 'border-teal-500 bg-teal-50/50 dark:bg-teal-500/10'
                          : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800/80'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={t.text}
                          aria-label={`Edit text ${idx + 1}`}
                          onFocus={() => setSelectedId(t.id)}
                          onChange={(e) => updateText(t.id, { text: e.target.value }, false)}
                          onBlur={() => updateText(t.id, { text: t.text }, true)}
                          className="h-7 min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-800 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        />
                        <input
                          type="color"
                          value={/^#[0-9a-f]{6}$/i.test(t.fill) ? t.fill : '#1c1917'}
                          aria-label={`Text color ${idx + 1}`}
                          onChange={(e) => updateText(t.id, { fill: e.target.value }, true)}
                          className="h-7 w-7 shrink-0 cursor-pointer rounded border border-slate-200 bg-transparent p-0 dark:border-slate-700"
                        />
                        <button
                          type="button"
                          title="Delete text"
                          aria-label={`Delete text ${idx + 1}`}
                          onClick={(e) => {
                            e.stopPropagation()
                            deleteSelected(t.id)
                          }}
                          className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {isSelected && (
                        <div className="flex flex-wrap items-center gap-1 pt-0.5">
                          <select
                            value={t.fontFamily}
                            aria-label="Font family"
                            onChange={(e) =>
                              updateText(t.id, { fontFamily: e.target.value }, true)
                            }
                            className="h-6 min-w-0 flex-1 rounded border border-slate-200 bg-white px-1.5 text-[10px] text-slate-700 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                          >
                            {FONT_FAMILIES.map((f) => (
                              <option key={f.value} value={f.value}>
                                {f.label}
                              </option>
                            ))}
                          </select>
                          <div className="flex items-center rounded border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                            <button
                              type="button"
                              aria-label="Decrease font size"
                              onClick={() =>
                                updateText(
                                  t.id,
                                  { fontSize: Math.max(8, t.fontSize - 4) },
                                  true,
                                )
                              }
                              className="flex h-6 w-5 cursor-pointer items-center justify-center text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="min-w-[26px] text-center text-[10px] font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                              {Math.round(t.fontSize)}
                            </span>
                            <button
                              type="button"
                              aria-label="Increase font size"
                              onClick={() =>
                                updateText(
                                  t.id,
                                  { fontSize: Math.min(240, t.fontSize + 4) },
                                  true,
                                )
                              }
                              className="flex h-6 w-5 cursor-pointer items-center justify-center text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <button
                            type="button"
                            aria-label="Toggle bold"
                            onClick={() =>
                              updateText(
                                t.id,
                                { fontWeight: t.fontWeight === 'bold' ? 'normal' : 'bold' },
                                true,
                              )
                            }
                            className={`flex h-6 w-6 cursor-pointer items-center justify-center rounded border transition ${
                              t.fontWeight === 'bold'
                                ? 'border-teal-500 bg-teal-600 text-white'
                                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                            }`}
                          >
                            <Bold className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            aria-label="Toggle italic"
                            onClick={() =>
                              updateText(
                                t.id,
                                { fontStyle: t.fontStyle === 'italic' ? 'normal' : 'italic' },
                                true,
                              )
                            }
                            className={`flex h-6 w-6 cursor-pointer items-center justify-center rounded border transition ${
                              t.fontStyle === 'italic'
                                ? 'border-teal-500 bg-teal-600 text-white'
                                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                            }`}
                          >
                            <Italic className="h-3 w-3" />
                          </button>
                          {(
                            [
                              { align: 'left', Icon: AlignLeft },
                              { align: 'center', Icon: AlignCenter },
                              { align: 'right', Icon: AlignRight },
                            ] as const
                          ).map(({ align, Icon }) => (
                            <button
                              key={align}
                              type="button"
                              aria-label={`Align ${align}`}
                              onClick={() => updateText(t.id, { textAlign: align }, true)}
                              className={`flex h-6 w-6 cursor-pointer items-center justify-center rounded border transition ${
                                t.textAlign === align
                                  ? 'border-teal-500 bg-teal-600 text-white'
                                  : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                              }`}
                            >
                              <Icon className="h-3 w-3" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )}
      </div>

      {/* TOOLS SECTION: Add Extra Overlay Image & Jump to ALL Editing Tools (Filters, Adjust, Crop, Frames, Text, Shapes, Collage) */}
      <section
        className={`${
          mobileSection === 'tools' ? 'flex' : 'hidden md:flex'
        } flex-col gap-2 rounded-xl border border-slate-200/90 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-900/50`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1 text-[11px] font-bold text-slate-700 dark:text-slate-200">
            <Layers className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
            <span>Banner Design Tools</span>
          </span>
          <button
            type="button"
            onClick={() => overlayImageInputRef.current?.click()}
            className="flex cursor-pointer items-center gap-1 rounded-md bg-teal-600 px-2 py-1 text-[10px] font-semibold text-white transition hover:bg-teal-700"
          >
            <ImagePlus className="h-3 w-3" />
            <span>Add Image</span>
          </button>
        </div>

        {image ? (
          <div className="grid grid-cols-4 gap-1 sm:grid-cols-3">
            {QUICK_TOOL_LINKS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className="flex cursor-pointer items-center justify-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 py-1.5 text-[10px] font-semibold text-slate-700 transition hover:border-teal-400 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-500 dark:hover:text-teal-300"
              >
                <Icon className="h-3 w-3 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-[11px] text-slate-400">
            Select a template, upload an image, or create a blank canvas to apply Filters, Adjust, Crop, Frames, Text, and Shapes.
          </p>
        )}

        {overlayImages.length > 0 && (
          <div className="flex flex-col gap-1.5 border-t border-slate-200/80 pt-2 dark:border-slate-800">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Added Images ({overlayImages.length})
            </span>
            <div className="flex flex-col gap-1">
              {[...overlayImages].reverse().map((item) => {
                const isSelected = selectedId === item.id
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedId(item.id)}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border p-1.5 transition ${
                      isSelected
                        ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-500/15'
                        : 'border-slate-200 bg-white hover:border-teal-400 dark:border-slate-700 dark:bg-slate-800'
                    }`}
                  >
                    <img
                      src={item.src}
                      alt={item.label}
                      className="h-7 w-7 shrink-0 rounded border border-slate-200 object-cover dark:border-slate-700"
                    />
                    <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-slate-700 dark:text-slate-200">
                      {item.label}
                    </span>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        title="Bring forward"
                        aria-label="Bring image forward"
                        onClick={(e) => {
                          e.stopPropagation()
                          moveOverlayImageLayer(item.id, 'up')
                        }}
                        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-700"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        title="Send backward"
                        aria-label="Send image backward"
                        onClick={(e) => {
                          e.stopPropagation()
                          moveOverlayImageLayer(item.id, 'down')
                        }}
                        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-700"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        title="Flip horizontal"
                        aria-label="Flip image horizontal"
                        onClick={(e) => {
                          e.stopPropagation()
                          updateOverlayImage(item.id, { flipX: !item.flipX }, true)
                        }}
                        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-700"
                      >
                        <FlipHorizontal2 className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        title="Remove image"
                        aria-label="Remove added image"
                        onClick={(e) => {
                          e.stopPropagation()
                          deleteSelected(item.id)
                        }}
                        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>

            {selectedOverlay && (
              <RangeSlider
                id="overlay-image-opacity"
                label="Image Opacity"
                min={5}
                max={100}
                value={selectedOverlay.opacity}
                defaultValue={100}
                unit="%"
                onChange={(val) =>
                  updateOverlayImage(selectedOverlay.id, { opacity: val }, false)
                }
                onReset={() =>
                  updateOverlayImage(selectedOverlay.id, { opacity: 100 }, true)
                }
              />
            )}
          </div>
        )}
      </section>
    </div>
  )
}
