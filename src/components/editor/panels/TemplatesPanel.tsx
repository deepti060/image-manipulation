'use client'

import { ImagePlus, LayoutGrid, Search, SlidersHorizontal, Upload, X } from 'lucide-react'
import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import {
  materializeTemplateTexts,
  STATIC_COLLAGE_TEMPLATES,
  type StaticCollageTemplate,
  type StaticTemplateCategory,
} from '@/lib/collageTemplates'
import { renderCollageImage } from '@/lib/imageProcessing/collage'
import { loadHtmlImage } from '@/lib/imageProcessing/transforms'
import { useEditorStore } from '@/store/editorStore'
import type { CollageCellPhoto, CollageState } from '@/types/editor'

const CATEGORY_TABS: Array<{ id: StaticTemplateCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'travel', label: 'Travel' },
  { id: 'love', label: 'Love' },
  { id: 'retro', label: 'Retro' },
]

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(new Error('Failed to read file'))
    reader.readAsDataURL(file)
  })
}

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

export function TemplatesPanel() {
  const collage = useEditorStore((s) => s.collage)
  const commitState = useEditorStore((s) => s.commitState)
  const setCollage = useEditorStore((s) => s.setCollage)
  const setActiveTab = useEditorStore((s) => s.setActiveTab)
  const setSelectedCollageCell = useEditorStore((s) => s.setSelectedCollageCell)
  const setTemplateLoading = useEditorStore((s) => s.setTemplateLoading)

  const [searchQuery, setSearchQuery] = useState('')
  const [category, setCategory] = useState<StaticTemplateCategory>('all')
  const [loadingId, setLoadingId] = useState<string | null>(null)

  const singleFileInputRef = useRef<HTMLInputElement | null>(null)
  const multiFileInputRef = useRef<HTMLInputElement | null>(null)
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

  const handleApplyTemplate = async (tpl: StaticCollageTemplate) => {
    if (loadingId) return
    setLoadingId(tpl.id)
    setTemplateLoading(true)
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
        ungroupedGroupIds: [],
      })
    } catch {
      setTemplateLoading(false)
    } finally {
      setLoadingId(null)
    }
  }

  const handleReplaceFiles = async (files: FileList, startIdx: number, replaceAll = false) => {
    if (!collage || !activeStaticTpl) return
    const imageFiles = Array.from(files).filter((f) => f.type.startsWith('image/'))
    if (imageFiles.length === 0) return

    const loaded = await Promise.all(
      imageFiles.map(async (file) => {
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
        } satisfies CollageCellPhoto
      }),
    )
    const valid = loaded.filter((p): p is CollageCellPhoto => p !== null)
    if (valid.length === 0) return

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

  return (
    <div className="flex flex-col gap-4">
      <input
        ref={singleFileInputRef}
        type="file"
        accept="image/*"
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
        accept="image/*"
        multiple
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          if (e.target.files?.length) {
            void handleReplaceFiles(e.target.files, 0, true)
          }
          e.target.value = ''
        }}
        className="hidden"
      />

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
      <div className="editor-scrollbar flex items-center gap-1 overflow-x-auto pb-1.5">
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

      {/* Quick Edit Active Template Photos */}
      {activeStaticTpl && collage && (
        <div className="flex flex-col gap-2.5 rounded-xl border border-teal-200/80 bg-teal-50/50 p-2.5 dark:border-teal-500/30 dark:bg-teal-950/20">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[11px] font-bold text-teal-800 dark:text-teal-300">
              {activeStaticTpl.label}
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('collage')}
              className="flex shrink-0 cursor-pointer items-center gap-1 rounded-md bg-white px-2 py-1 text-[10px] font-semibold text-teal-700 shadow-2xs ring-1 ring-teal-200 hover:bg-teal-50 dark:bg-slate-800 dark:text-teal-300 dark:ring-teal-700/50"
            >
              <SlidersHorizontal className="h-3 w-3" />
              <span>Pan / Customize</span>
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

      {/* 6 Beautiful Static Collage Templates */}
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
  )
}
