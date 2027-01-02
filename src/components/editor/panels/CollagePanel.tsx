'use client'

import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  FlipHorizontal2,
  ImageOff,
  ImagePlus,
  Maximize,
  Minimize,
  RotateCcw,
  RotateCw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import {
  COLLAGE_ASPECT_RATIOS,
  COLLAGE_CATEGORIES,
  type CollageCategoryId,
  type CollageTemplateItem,
} from '@/lib/collageLayouts'
import { IMAGE_FILE_ACCEPT, isSupportedImageFile, readFileAsDataUrl } from '@/lib/imageFiles'
import {
  COLLAGE_CELL_DRAG_MIME,
  createCollageCellPhoto,
  deleteCollageCellElement,
  deleteCollageCellImage,
  getVisibleCollageCellIndices,
  isCollageCellDeleted,
  renderCollageImage,
  resolveTemplateDefinition,
  setAllPhotosFitMode,
  swapCollagePhotos,
} from '@/lib/imageProcessing/collage'
import { loadHtmlImage } from '@/lib/imageProcessing/transforms'
import { useEditorStore } from '@/store/editorStore'
import { DEFAULT_ADJUSTMENTS, DEFAULT_FILTER, DEFAULT_FRAME } from '@/types/editor'
import type { CollageCellPhoto, CollageState, EditorSnapshot } from '@/types/editor'
import { RangeSlider } from '../ui/RangeSlider'
import { ConfirmDiscardModal } from '../ui/ConfirmDiscardModal'

export type MobileCollageDrawerTab = 'layouts' | 'spacing' | 'photos'

type CollagePanelProps = {
  mobileSection?: MobileCollageDrawerTab
  onSelectLayoutMobile?: () => void
}

const BORDER_SWATCHES = ['#ffffff', '#0f172a', '#f1f5f9', '#fef2f2', '#ecfdf5', '#fefce8', '#0d9488']

const SAMPLE_PHOTOS = [
  '/images/sample-landscape.jpg',
  '/images/portrait-woman.jpg',
  '/images/sample-cat.jpg',
  '/images/portrait-man.jpg',
  '/images/sample-flower.jpg',
]

const FILTER_PILLS: Array<{ id: 'all' | CollageCategoryId; label: string }> = [
  { id: 'all', label: 'All' },
  { id: '2-3-cells', label: '2-3' },
  { id: '4-5-cells', label: '4-5' },
  { id: '6-cells', label: '6' },
  { id: '7-cells', label: '7' },
  { id: '10-cells', label: '10' },
  { id: '10-plus-cell', label: '10+' },
  { id: 'funky', label: 'Funky' },
  { id: 'pro', label: 'Pro' },
]

async function filesToCellPhotos(files: FileList | File[]): Promise<CollageCellPhoto[]> {
  const imageFiles = Array.from(files).filter(isSupportedImageFile)
  const results = await Promise.all(
    imageFiles.map(async (file): Promise<CollageCellPhoto | null> => {
      try {
        const src = await readFileAsDataUrl(file)
        if (!src) return null
        const img = await loadHtmlImage(src)
        return createCollageCellPhoto(src, img.naturalWidth, img.naturalHeight, 'cover')
      } catch {
        return null
      }
    }),
  )
  return results.filter((item): item is CollageCellPhoto => item !== null)
}

export function CollagePanel({ mobileSection = 'layouts', onSelectLayoutMobile }: CollagePanelProps) {
  const image = useEditorStore((s) => s.image)
  const collage = useEditorStore((s) => s.collage)
  const selectedCollageCell = useEditorStore((s) => s.selectedCollageCell)
  const texts = useEditorStore((s) => s.texts)
  const textGraphics = useEditorStore((s) => s.textGraphics)
  const shapes = useEditorStore((s) => s.shapes)
  const overlayImages = useEditorStore((s) => s.overlayImages) ?? []
  const ungroupedGroupIds = useEditorStore((s) => s.ungroupedGroupIds)
  const adjustments = useEditorStore((s) => s.adjustments)
  const filter = useEditorStore((s) => s.filter)
  const frame = useEditorStore((s) => s.frame)

  const setCollage = useEditorStore((s) => s.setCollage)
  const commitState = useEditorStore((s) => s.commitState)
  const resetAdjustments = useEditorStore((s) => s.resetAdjustments)
  const resetFilter = useEditorStore((s) => s.resetFilter)
  const resetFrame = useEditorStore((s) => s.resetFrame)
  const setSelectedCollageCell = useEditorStore((s) => s.setSelectedCollageCell)
  const setCollageZoomEditCell = useEditorStore((s) => s.setCollageZoomEditCell)
  const setTemplatePhotoEditMode = useEditorStore((s) => s.setTemplatePhotoEditMode)
  const setCollageLivePreview = useEditorStore((s) => s.setCollageLivePreview)
  const collageLivePreview = useEditorStore((s) => s.collageLivePreview)
  const pushHistorySnapshot = useEditorStore((s) => s.pushHistorySnapshot)

  const [activeFilter, setActiveFilter] = useState<'all' | CollageCategoryId>('all')
  const [swapSourceCell, setSwapSourceCell] = useState<number | null>(null)
  const [draggingCell, setDraggingCell] = useState<number | null>(null)
  const [dragOverCell, setDragOverCell] = useState<number | null>(null)
  const [targetSingleCell, setTargetSingleCell] = useState<number>(0)
  const [isLoadingPhotos, setIsLoadingPhotos] = useState(false)
  const [pendingLayoutSwitch, setPendingLayoutSwitch] = useState<CollageTemplateItem | null>(null)

  const multiFileInputRef = useRef<HTMLInputElement | null>(null)
  const singleFileInputRef = useRef<HTMLInputElement | null>(null)
  const bgImageInputRef = useRef<HTMLInputElement | null>(null)
  const filterScrollRef = useRef<HTMLDivElement | null>(null)
  const renderSeqRef = useRef(0)
  const previewRafRef = useRef<number | null>(null)
  const pendingPreviewRef = useRef<CollageState | null>(null)
  const pendingZoomRef = useRef<{ cellIndex: number; photo: CollageCellPhoto } | null>(null)
  const dragSnapshotRef = useRef<EditorSnapshot | null>(null)

  const resolved = collage ? resolveTemplateDefinition(collage) : null
  const cellCount = resolved?.cells.length ?? 0
  const visibleCellIndices = collage ? getVisibleCollageCellIndices(collage, cellCount) : []

  const startSnapshot = () => {
    dragSnapshotRef.current = {
      image,
      collage,
      texts,
      textGraphics,
      shapes,
      overlayImages,
      ungroupedGroupIds,
      adjustments: { ...adjustments },
      filter: { ...filter },
      frame: { ...frame },
    }
  }

  const endSnapshot = () => {
    if (dragSnapshotRef.current) {
      pushHistorySnapshot(dragSnapshotRef.current)
      dragSnapshotRef.current = null
    }
  }

  const commitCollageUpdate = async (
    nextCollage: CollageState,
    recordHistory = true,
    preview = false,
  ) => {
    const seq = ++renderSeqRef.current
    const rendered = await renderCollageImage(nextCollage, preview ? { preview: true } : undefined)
    if (seq !== renderSeqRef.current) return
    setCollage(nextCollage, rendered, recordHistory)
    if (!preview) {
      requestAnimationFrame(() => {
        if (seq === renderSeqRef.current) setCollageLivePreview(null)
      })
    }
  }

  const scheduleCollagePreview = (nextCollage: CollageState) => {
    pendingPreviewRef.current = nextCollage
    if (previewRafRef.current !== null) return
    previewRafRef.current = requestAnimationFrame(() => {
      previewRafRef.current = null
      const latest = pendingPreviewRef.current
      if (!latest) return
      void commitCollageUpdate(latest, false, true)
    })
  }

  const endSliderWithFlush = () => {
    if (previewRafRef.current !== null) {
      cancelAnimationFrame(previewRafRef.current)
      previewRafRef.current = null
    }
    const latestPending = pendingPreviewRef.current
    pendingPreviewRef.current = null
    if (latestPending) {
      if (dragSnapshotRef.current) {
        pushHistorySnapshot(dragSnapshotRef.current)
        dragSnapshotRef.current = null
      }
      void commitCollageUpdate(latestPending, false, false)
      return
    }
    endSnapshot()
  }

  const endZoomSlider = () => {
    const zoomDraft = pendingZoomRef.current
    pendingZoomRef.current = null
    if (zoomDraft && collage) {
      const nextCollage = {
        ...collage,
        photos: {
          ...collage.photos,
          [zoomDraft.cellIndex]: zoomDraft.photo,
        },
      }
      if (dragSnapshotRef.current) {
        pushHistorySnapshot(dragSnapshotRef.current)
        dragSnapshotRef.current = null
      }
      void commitCollageUpdate(nextCollage, false, false)
      return
    }
    endSnapshot()
  }

  const applyTemplateSwitch = async (tpl: CollageTemplateItem, discardCurrentTemplate = false) => {
    setSwapSourceCell(null)
    if (!collage) {
      const photos: Record<number, CollageCellPhoto> = {}
      if (image) {
        photos[0] = {
          src: image.src,
          naturalWidth: image.width,
          naturalHeight: image.height,
          scale: 1,
          offsetX: 0,
          offsetY: 0,
          rotation: 0,
          fitMode: 'cover',
          flipX: false,
          flipY: false,
        }
      }
      const nextCollage: CollageState = {
        templateId: tpl.id,
        aspectRatio: 1,
        width: 1200,
        height: 1200,
        spacing: 12,
        margins: 12,
        cornerRadius: 0,
        borderColor: '#ffffff',
        photos,
      }
      setSelectedCollageCell(0)
      await commitCollageUpdate(nextCollage, true)
      resetAdjustments()
      resetFilter()
      resetFrame()
      onSelectLayoutMobile?.()
      return
    }

    if (discardCurrentTemplate && collage.activeStaticTemplateId) {
      const blankCollage: CollageState = {
        ...collage,
        templateId: tpl.id,
        activeStaticTemplateId: undefined,
        photos: {},
      }
      const rendered = await renderCollageImage(blankCollage)
      setSelectedCollageCell(0)
      setCollageZoomEditCell(null)
      setTemplatePhotoEditMode(false)
      commitState({
        image: rendered,
        collage: blankCollage,
        texts: [],
        textGraphics: [],
        shapes: [],
        overlayImages: [],
        ungroupedGroupIds: [],
        adjustments: { ...DEFAULT_ADJUSTMENTS },
        filter: { ...DEFAULT_FILTER },
        frame: { ...DEFAULT_FRAME },
      })
      onSelectLayoutMobile?.()
      return
    }

    const orderedExisting = Object.keys(collage.photos)
      .map(Number)
      .sort((a, b) => a - b)
      .map((idx) => collage.photos[idx])
      .filter(Boolean)

    const nextPhotos: Record<number, CollageCellPhoto> = {}
    tpl.cells.forEach((_, idx) => {
      const kept = collage.photos[idx] ?? orderedExisting[idx]
      if (kept) {
        nextPhotos[idx] = {
          ...kept,
          scale: 1,
          offsetX: 0,
          offsetY: 0,
        }
      }
    })

    const firstFilled = tpl.cells.findIndex((_, idx) => Boolean(nextPhotos[idx]))
    const nextSelected =
      selectedCollageCell !== null &&
      selectedCollageCell < tpl.cells.length &&
      Boolean(nextPhotos[selectedCollageCell])
        ? selectedCollageCell
        : firstFilled >= 0
          ? firstFilled
          : 0
    setSelectedCollageCell(nextSelected)

    await commitCollageUpdate(
      {
        ...collage,
        templateId: tpl.id,
        activeStaticTemplateId: undefined,
        deletedCells: undefined,
        photos: nextPhotos,
      },
      true,
    )
    resetAdjustments()
    resetFilter()
    resetFrame()
    onSelectLayoutMobile?.()
  }

  const handleSelectTemplate = async (tpl: CollageTemplateItem) => {
    if (collage?.activeStaticTemplateId) {
      setPendingLayoutSwitch(tpl)
      return
    }
    await applyTemplateSwitch(tpl)
  }

  const ensureActiveCollage = (): CollageState => {
    if (collage) return collage
    const fallbackTpl = COLLAGE_CATEGORIES[0].items[0]
    const photos: Record<number, CollageCellPhoto> = {}
    if (image) {
      photos[0] = {
        src: image.src,
        naturalWidth: image.width,
        naturalHeight: image.height,
        scale: 1,
        offsetX: 0,
        offsetY: 0,
        rotation: 0,
        fitMode: 'cover',
        flipX: false,
        flipY: false,
      }
    }
    return {
      templateId: fallbackTpl.id,
      aspectRatio: 1,
      width: 1200,
      height: 1200,
      spacing: 12,
      margins: 12,
      cornerRadius: 0,
      borderColor: '#ffffff',
      photos,
    }
  }

  const handleMultipleFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return
    setIsLoadingPhotos(true)
    try {
      const newPhotos = await filesToCellPhotos(Array.from(files))
      if (newPhotos.length === 0) return

      const base = useEditorStore.getState().collage ?? ensureActiveCollage()
      const maxCells = resolveTemplateDefinition(base).cells.length || 4
      const visibleIndices = getVisibleCollageCellIndices(base, maxCells)
      if (visibleIndices.length === 0) return
      const nextPhotos: Record<number, CollageCellPhoto> = { ...base.photos }

      const emptyIndices = visibleIndices.filter((i) => !nextPhotos[i])

      let cursor = 0
      let fallbackPos = 0
      let firstAssignedIdx: number | null = null
      for (const photo of newPhotos) {
        let targetIdx: number
        if (cursor < emptyIndices.length) {
          targetIdx = emptyIndices[cursor++]
        } else {
          targetIdx = visibleIndices[fallbackPos % visibleIndices.length]
          fallbackPos++
        }
        nextPhotos[targetIdx] = photo
        if (firstAssignedIdx === null) firstAssignedIdx = targetIdx
      }

      setSelectedCollageCell(firstAssignedIdx ?? visibleIndices[0])
      await commitCollageUpdate({ ...base, photos: nextPhotos }, true)
    } finally {
      setIsLoadingPhotos(false)
      e.target.value = ''
    }
  }

  const handleSingleCellFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return
    setIsLoadingPhotos(true)
    try {
      const newPhotos = await filesToCellPhotos(Array.from(files))
      if (newPhotos.length === 0) return
      const base = useEditorStore.getState().collage ?? ensureActiveCollage()
      const maxCells = resolveTemplateDefinition(base).cells.length || 4
      const nextPhotos: Record<number, CollageCellPhoto> = { ...base.photos }
      const targetIdx = Math.min(maxCells - 1, Math.max(0, targetSingleCell))
      nextPhotos[targetIdx] = newPhotos[0]
      setSelectedCollageCell(targetIdx)
      await commitCollageUpdate({ ...base, photos: nextPhotos }, true)
    } finally {
      setIsLoadingPhotos(false)
      e.target.value = ''
    }
  }

  const handleFillSamplePhotos = async () => {
    setIsLoadingPhotos(true)
    try {
      const base = ensureActiveCollage()
      const maxCells = resolveTemplateDefinition(base).cells.length || 4
      const loadedSamples = await Promise.all(
        SAMPLE_PHOTOS.map(async (src) => {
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
        }),
      )
      const nextPhotos: Record<number, CollageCellPhoto> = { ...base.photos }
      const visibleIndices = getVisibleCollageCellIndices(base, maxCells)
      for (let i = 0; i < visibleIndices.length; i++) {
        const cellIdx = visibleIndices[i]
        if (!nextPhotos[cellIdx]) {
          nextPhotos[cellIdx] = { ...loadedSamples[i % loadedSamples.length] }
        }
      }
      setSelectedCollageCell(visibleIndices[0] ?? 0)
      await commitCollageUpdate({ ...base, photos: nextPhotos }, true)
    } finally {
      setIsLoadingPhotos(false)
    }
  }

  const handleCellClick = (index: number) => {
    if (!collage) return
    if (swapSourceCell !== null) {
      if (swapSourceCell !== index) {
        const nextPhotos = swapCollagePhotos(collage.photos, swapSourceCell, index)
        setSelectedCollageCell(index)
        void commitCollageUpdate({ ...collage, photos: nextPhotos }, true)
      }
      setSwapSourceCell(null)
      return
    }
    setSelectedCollageCell(index)
    if (!collage.photos[index]) {
      setTargetSingleCell(index)
      singleFileInputRef.current?.click()
    }
  }

  const handleCellThumbDragStart = (e: DragEvent<HTMLButtonElement>, index: number) => {
    if (!collage?.photos[index]) {
      e.preventDefault()
      return
    }
    setDraggingCell(index)
    setSwapSourceCell(null)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData(COLLAGE_CELL_DRAG_MIME, String(index))
  }

  const handleCellThumbDragOver = (e: DragEvent<HTMLButtonElement>, index: number) => {
    e.preventDefault()
    e.stopPropagation()
    const isInternal = Array.from(e.dataTransfer.types).includes(COLLAGE_CELL_DRAG_MIME)
    e.dataTransfer.dropEffect = isInternal ? 'move' : 'copy'
    if (dragOverCell !== index) setDragOverCell(index)
  }

  const handleCellThumbDrop = async (e: DragEvent<HTMLButtonElement>, targetIndex: number) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOverCell(null)
    const sourceRaw = e.dataTransfer.getData(COLLAGE_CELL_DRAG_MIME)
    setDraggingCell(null)

    if (sourceRaw !== '' && collage) {
      const sourceIndex = Number(sourceRaw)
      if (Number.isInteger(sourceIndex) && sourceIndex >= 0 && sourceIndex !== targetIndex) {
        const nextPhotos = swapCollagePhotos(collage.photos, sourceIndex, targetIndex)
        setSelectedCollageCell(targetIndex)
        await commitCollageUpdate({ ...collage, photos: nextPhotos }, true)
      }
      return
    }

    if (e.dataTransfer.files?.length) {
      setIsLoadingPhotos(true)
      try {
        const newPhotos = await filesToCellPhotos(e.dataTransfer.files)
        if (newPhotos.length === 0) return
        const base = ensureActiveCollage()
        const maxCells = resolveTemplateDefinition(base).cells.length || 4
        const nextPhotos: Record<number, CollageCellPhoto> = { ...base.photos }
        nextPhotos[targetIndex] = newPhotos[0]
        if (newPhotos.length > 1) {
          let cursor = 1
          for (let i = 0; i < maxCells && cursor < newPhotos.length; i++) {
            if (i !== targetIndex && !nextPhotos[i]) {
              nextPhotos[i] = newPhotos[cursor++]
            }
          }
          let fallback = (targetIndex + 1) % maxCells
          while (cursor < newPhotos.length) {
            nextPhotos[fallback % maxCells] = newPhotos[cursor++]
            fallback++
          }
        }
        setSelectedCollageCell(targetIndex)
        await commitCollageUpdate({ ...base, photos: nextPhotos }, true)
      } finally {
        setIsLoadingPhotos(false)
      }
    }
  }

  const hasAnyContain = collage
    ? Object.values(collage.photos).some((p) => p.fitMode === 'contain')
    : false

  const updateSelectedCellPhoto = (
    updater: (prev: CollageCellPhoto) => CollageCellPhoto,
    recordHistory = true,
  ) => {
    if (!collage || selectedCollageCell === null) return
    const current = collage.photos[selectedCollageCell]
    if (!current) return
    const nextPhotos = {
      ...collage.photos,
      [selectedCollageCell]: updater(current),
    }
    void commitCollageUpdate({ ...collage, photos: nextPhotos }, recordHistory)
  }

  const removeSelectedCellPhoto = () => {
    if (!collage || selectedCollageCell === null || !collage.photos[selectedCollageCell]) return
    void commitCollageUpdate(deleteCollageCellImage(collage, selectedCollageCell), true)
  }

  const deleteSelectedCellElement = () => {
    if (!collage || selectedCollageCell === null) return
    const nextCollage = deleteCollageCellElement(collage, selectedCollageCell)
    setSelectedCollageCell(null)
    void commitCollageUpdate(nextCollage, true)
  }

  const handleBgImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!collage || !file || !isSupportedImageFile(file)) return
    try {
      const src = await readFileAsDataUrl(file)
      if (!src) return
      void commitCollageUpdate(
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

  const scrollFilterRow = (dir: -1 | 1) => {
    filterScrollRef.current?.scrollBy({ left: dir * 140, behavior: 'smooth' })
  }

  const selectedPhoto =
    collage && selectedCollageCell !== null ? (collage.photos[selectedCollageCell] ?? null) : null

  const visibleLayouts =
    activeFilter === 'all'
      ? COLLAGE_CATEGORIES.flatMap((c) => c.items)
      : (COLLAGE_CATEGORIES.find((c) => c.id === activeFilter)?.items ?? [])

  const previewSpacing = collage?.spacing ?? 12
  const previewMargins = collage?.margins ?? 12
  const previewRadius = collage?.cornerRadius ?? 0

  return (
    <div className="flex flex-col gap-3.5 md:gap-4">
      <input
        ref={multiFileInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        multiple
        onChange={handleMultipleFiles}
        className="hidden"
      />
      <input
        ref={singleFileInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        onChange={handleSingleCellFile}
        className="hidden"
      />
      <input
        ref={bgImageInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        onChange={(e) => void handleBgImageUpload(e)}
        className="hidden"
      />

      {/* Customize Sliders (always visible on md+, shown in 'spacing' drawer tab on mobile) */}
      <section
        className={`${
          mobileSection === 'spacing' ? 'flex' : 'hidden md:flex'
        } flex-col gap-3`}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold tracking-tight text-slate-800 dark:text-slate-100">
            Customize
          </h3>
          {collage && (
            <button
              type="button"
              onClick={() =>
                void commitCollageUpdate(
                  { ...collage, spacing: 0, margins: 0, cornerRadius: 0 },
                  true,
                )
              }
              className="cursor-pointer text-[11px] font-medium text-teal-600 hover:underline dark:text-teal-400"
            >
              Reset
            </button>
          )}
        </div>

        <RangeSlider
          id="collage-spacing"
          label="Spacing"
          min={0}
          max={40}
          value={previewSpacing}
          defaultValue={12}
          onInteractionStart={startSnapshot}
          onInteractionEnd={endSliderWithFlush}
          onChange={(val) => {
            if (!collage) return
            scheduleCollagePreview({ ...collage, spacing: val })
          }}
          onReset={() => {
            if (!collage) return
            void commitCollageUpdate({ ...collage, spacing: 12 }, true)
          }}
        />

        <RangeSlider
          id="collage-margins"
          label="Margins"
          min={0}
          max={40}
          value={previewMargins}
          defaultValue={12}
          onInteractionStart={startSnapshot}
          onInteractionEnd={endSliderWithFlush}
          onChange={(val) => {
            if (!collage) return
            scheduleCollagePreview({ ...collage, margins: val })
          }}
          onReset={() => {
            if (!collage) return
            void commitCollageUpdate({ ...collage, margins: 12 }, true)
          }}
        />

        <RangeSlider
          id="collage-radius"
          label="Corner Radius"
          min={0}
          max={40}
          value={previewRadius}
          defaultValue={0}
          onInteractionStart={startSnapshot}
          onInteractionEnd={endSliderWithFlush}
          onChange={(val) => {
            if (!collage) return
            scheduleCollagePreview({ ...collage, cornerRadius: val })
          }}
          onReset={() => {
            if (!collage) return
            void commitCollageUpdate({ ...collage, cornerRadius: 0 }, true)
          }}
        />

        {collage && (
          <div className="flex flex-col gap-2.5 pt-0.5">
            <div className="grid grid-cols-5 gap-1">
              {COLLAGE_ASPECT_RATIOS.map((ar) => {
                const isActive = Math.abs(collage.aspectRatio - ar.ratio) < 0.02
                return (
                  <button
                    key={ar.id}
                    type="button"
                    onClick={() =>
                      void commitCollageUpdate(
                        {
                          ...collage,
                          aspectRatio: ar.ratio,
                          width: ar.width,
                          height: ar.height,
                        },
                        true,
                      )
                    }
                    className={`cursor-pointer rounded-md border py-1 text-[11px] font-semibold transition ${
                      isActive
                        ? 'border-teal-500 bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {ar.label}
                  </button>
                )
              })}
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Background
                </span>
                {collage.backgroundImageSrc && (
                  <button
                    type="button"
                    onClick={() =>
                      void commitCollageUpdate({ ...collage, backgroundImageSrc: undefined }, true)
                    }
                    className="cursor-pointer text-[10px] font-semibold text-rose-600 hover:underline dark:text-rose-400"
                  >
                    Remove image
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1">
                  {BORDER_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      title={hex}
                      aria-label={`Background color ${hex}`}
                      onClick={() =>
                        void commitCollageUpdate(
                          { ...collage, borderColor: hex, backgroundImageSrc: undefined },
                          true,
                        )
                      }
                      className={`h-5 w-5 cursor-pointer rounded-full border border-slate-300 transition hover:scale-110 dark:border-slate-600 ${
                        !collage.backgroundImageSrc &&
                        collage.borderColor.toLowerCase() === hex.toLowerCase()
                          ? 'ring-2 ring-teal-500 ring-offset-1'
                          : ''
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                <input
                  type="color"
                  value={/^#[0-9a-f]{6}$/i.test(collage.borderColor) ? collage.borderColor : '#ffffff'}
                  aria-label="Custom background color"
                  onChange={(e) =>
                    void commitCollageUpdate(
                      { ...collage, borderColor: e.target.value, backgroundImageSrc: undefined },
                      true,
                    )
                  }
                  className="h-5 w-6 cursor-pointer rounded border border-slate-300 bg-transparent p-0 dark:border-slate-600"
                />
              </div>
              <div className="flex items-center gap-1.5">
                {collage.backgroundImageSrc && (
                  <img
                    src={collage.backgroundImageSrc}
                    alt="Current background"
                    className="h-6 w-6 shrink-0 rounded border border-slate-300 object-cover dark:border-slate-600"
                  />
                )}
                <button
                  type="button"
                  onClick={() => bgImageInputRef.current?.click()}
                  className="flex h-6 flex-1 cursor-pointer items-center justify-center gap-1 rounded border border-teal-200 bg-teal-50 px-2 text-[10px] font-semibold text-teal-700 transition hover:bg-teal-100 dark:border-teal-700/60 dark:bg-teal-500/15 dark:text-teal-300"
                >
                  <ImagePlus className="h-3 w-3" />
                  <span>{collage.backgroundImageSrc ? 'Replace BG Image' : 'Replace with Image'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Photo Actions & Selected Cell Adjuster (placed right above Layouts on desktop so never buried!) */}
      <div
        className={`${
          mobileSection === 'photos' ? 'flex' : 'hidden md:flex'
        } flex-col gap-2.5`}
      >
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={isLoadingPhotos}
            onClick={() => multiFileInputRef.current?.click()}
            className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-2.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-700 disabled:opacity-60"
          >
            <ImagePlus className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{isLoadingPhotos ? 'Loading...' : 'Add Photos'}</span>
          </button>
          <button
            type="button"
            disabled={isLoadingPhotos}
            onClick={() => void handleFillSamplePhotos()}
            className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
            <span className="truncate">Auto-Fill</span>
          </button>
        </div>

        {collage && resolved && cellCount > 0 && (
          <section className="flex flex-col gap-2.5 rounded-xl border border-slate-200/90 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-900/50">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Cells ({visibleCellIndices.filter((i) => collage.photos[i]).length}/{visibleCellIndices.length})
              </span>
              {swapSourceCell !== null ? (
                <button
                  type="button"
                  onClick={() => setSwapSourceCell(null)}
                  className="cursor-pointer text-[11px] font-semibold text-amber-600 hover:underline dark:text-amber-400"
                >
                  Cancel Swap
                </button>
              ) : Object.keys(collage.photos).length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    const nextMode = hasAnyContain ? 'cover' : 'contain'
                    const nextPhotos = setAllPhotosFitMode(collage.photos, nextMode)
                    void commitCollageUpdate({ ...collage, photos: nextPhotos }, true)
                  }}
                  title={
                    hasAnyContain
                      ? 'Fill every shape edge-to-edge (cover)'
                      : 'Fit entire photo inside every shape (contain)'
                  }
                  className="cursor-pointer rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-teal-700 transition hover:bg-teal-50 dark:border-slate-700 dark:bg-slate-800 dark:text-teal-300 dark:hover:bg-teal-500/15"
                >
                  {hasAnyContain ? 'Fill All' : 'Fit All'}
                </button>
              ) : null}
            </div>

            {swapSourceCell !== null ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300">
                Tap any cell below to swap with Cell {swapSourceCell + 1}
              </div>
            ) : (
              <p className="-mt-1 text-[10px] text-slate-400">
                Drag cells to swap • Drop file to add • Scroll canvas to zoom
              </p>
            )}

            <div className="grid grid-cols-5 gap-1.5 md:grid-cols-4">
              {visibleCellIndices.map((idx) => {
                const photo = collage.photos[idx]
                const isSelected = selectedCollageCell === idx
                const isSwapOrigin = swapSourceCell === idx
                const isDragging = draggingCell === idx
                const isDropTarget = dragOverCell === idx && draggingCell !== idx
                return (
                  <button
                    key={idx}
                    type="button"
                    draggable={Boolean(photo)}
                    onDragStart={(e) => handleCellThumbDragStart(e, idx)}
                    onDragEnd={() => {
                      setDraggingCell(null)
                      setDragOverCell(null)
                    }}
                    onDragOver={(e) => handleCellThumbDragOver(e, idx)}
                    onDragLeave={() => setDragOverCell((prev) => (prev === idx ? null : prev))}
                    onDrop={(e) => void handleCellThumbDrop(e, idx)}
                    onClick={() => handleCellClick(idx)}
                    title={
                      photo
                        ? `Cell ${idx + 1} — drag to swap or drop a file to replace`
                        : `Cell ${idx + 1} — click or drop a photo`
                    }
                    className={`group relative aspect-square cursor-pointer overflow-hidden rounded-lg border transition ${
                      isDropTarget
                        ? 'scale-105 border-teal-500 ring-2 ring-teal-500'
                        : isDragging
                          ? 'border-teal-400 opacity-50'
                          : isSwapOrigin
                            ? 'border-amber-500 ring-2 ring-amber-400/70'
                            : isSelected
                              ? 'border-teal-500 ring-2 ring-teal-500/40'
                              : 'border-slate-200 bg-white hover:border-teal-400 dark:border-slate-700 dark:bg-slate-800'
                    }`}
                  >
                    {photo ? (
                      <img
                        src={photo.src}
                        alt={`Cell ${idx + 1}`}
                        draggable={false}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-0.5 text-slate-400 group-hover:text-teal-600 dark:group-hover:text-teal-400">
                        <Upload className="h-3.5 w-3.5" />
                        <span className="text-[9px] font-semibold">{idx + 1}</span>
                      </div>
                    )}
                    <span className="pointer-events-none absolute bottom-0.5 left-0.5 rounded bg-slate-950/65 px-1 text-[9px] font-bold text-white">
                      {idx + 1}
                    </span>
                  </button>
                )
              })}
            </div>

            {selectedCollageCell !== null && !isCollageCellDeleted(collage, selectedCollageCell) && (
              <div className="flex flex-col gap-2 border-t border-slate-200/80 pt-2 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                    Cell {selectedCollageCell + 1}
                  </span>
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setTargetSingleCell(selectedCollageCell)
                        singleFileInputRef.current?.click()
                      }}
                      className="flex h-6 cursor-pointer items-center gap-1 rounded border border-slate-200 bg-white px-2 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <Upload className="h-3 w-3" />
                      <span>{selectedPhoto ? 'Replace' : 'Upload'}</span>
                    </button>
                    {selectedPhoto && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedCellPhoto(
                              (p) => ({
                                ...p,
                                fitMode: p.fitMode === 'contain' ? 'cover' : 'contain',
                                scale: 1,
                                offsetX: 0,
                                offsetY: 0,
                              }),
                              true,
                            )
                          }
                          title={
                            selectedPhoto.fitMode === 'contain'
                              ? 'Fill frame (cover)'
                              : 'Fit full image (contain)'
                          }
                          className="flex h-6 cursor-pointer items-center gap-1 rounded border border-slate-200 bg-white px-1.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          {selectedPhoto.fitMode === 'contain' ? (
                            <>
                              <Maximize className="h-3 w-3" />
                              <span>Fill</span>
                            </>
                          ) : (
                            <>
                              <Minimize className="h-3 w-3" />
                              <span>Fit</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedCellPhoto(
                              (p) => ({ ...p, rotation: (p.rotation + 90) % 360 }),
                              true,
                            )
                          }
                          title="Rotate 90°"
                          aria-label="Rotate cell photo 90 degrees"
                          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <RotateCw className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedCellPhoto((p) => ({ ...p, flipX: !p.flipX }), true)
                          }
                          title="Flip horizontal"
                          aria-label="Flip cell photo horizontal"
                          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <FlipHorizontal2 className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedCellPhoto(
                              (p) => ({
                                ...p,
                                scale: 1,
                                offsetX: 0,
                                offsetY: 0,
                                rotation: 0,
                                flipX: false,
                                flipY: false,
                              }),
                              true,
                            )
                          }
                          title="Reset photo"
                          aria-label="Reset cell photo"
                          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <RotateCcw className="h-3 w-3" />
                        </button>
                        {visibleCellIndices.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setSwapSourceCell((prev) =>
                                prev === selectedCollageCell ? null : selectedCollageCell,
                              )
                            }
                            title="Swap with another cell"
                            aria-label="Swap cell photo"
                            className={`flex h-6 w-6 cursor-pointer items-center justify-center rounded border transition ${
                              swapSourceCell === selectedCollageCell
                                ? 'border-amber-500 bg-amber-50 text-amber-600'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                            }`}
                          >
                            <ArrowLeftRight className="h-3 w-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={removeSelectedCellPhoto}
                          title="Delete image (keep frame)"
                          aria-label="Delete cell image"
                          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        >
                          <ImageOff className="h-3 w-3" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={deleteSelectedCellElement}
                      title="Delete element"
                      aria-label="Delete cell element"
                      className="flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                {selectedPhoto && (
                  <RangeSlider
                    id="collage-cell-zoom"
                    label="Cell Zoom"
                    min={selectedPhoto.fitMode === 'contain' ? 50 : 100}
                    max={400}
                    value={Math.round(
                      (collageLivePreview?.cellIndex === selectedCollageCell
                        ? collageLivePreview.photo.scale
                        : selectedPhoto.scale) * 100,
                    )}
                    defaultValue={100}
                    unit="%"
                    onInteractionStart={startSnapshot}
                    onInteractionEnd={endZoomSlider}
                    onChange={(val) => {
                      const nextPhoto: CollageCellPhoto = {
                        ...selectedPhoto,
                        scale: val / 100,
                      }
                      pendingZoomRef.current = {
                        cellIndex: selectedCollageCell,
                        photo: nextPhoto,
                      }
                      setCollageLivePreview({
                        cellIndex: selectedCollageCell,
                        photo: nextPhoto,
                      })
                    }}
                    onReset={() => {
                      pendingZoomRef.current = null
                      setCollageLivePreview(null)
                      updateSelectedCellPhoto(
                        (p) => ({ ...p, scale: 1, offsetX: 0, offsetY: 0 }),
                        true,
                      )
                    }}
                  />
                )}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Fotor-style Layouts Drawer Section (4-col on mobile drawer, 3-col on desktop sidebar) */}
      <section
        className={`${
          mobileSection === 'layouts' ? 'flex' : 'hidden md:flex'
        } flex-col gap-2.5`}
      >
        <div className="hidden items-center justify-between md:flex">
          <h3 className="text-xs font-bold tracking-tight text-slate-800 dark:text-slate-100">
            Layouts
          </h3>
          <span className="text-[10px] font-medium text-slate-400">
            {visibleLayouts.length} layouts
          </span>
        </div>

        {/* Scrollable Pill Filter Row with < > Arrows (Fotor style) */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => scrollFilterRow(-1)}
            aria-label="Scroll layouts left"
            className="flex h-6 w-5 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <div
            ref={filterScrollRef}
            className="no-scrollbar flex flex-1 items-center gap-1 overflow-x-auto"
          >
            {FILTER_PILLS.map((pill) => {
              const isActive = activeFilter === pill.id
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setActiveFilter(pill.id)}
                  className={`h-6 shrink-0 cursor-pointer rounded-full px-2.5 text-[11px] font-semibold transition ${
                    isActive
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {pill.label}
                </button>
              )
            })}
          </div>
          <button
            type="button"
            onClick={() => scrollFilterRow(1)}
            aria-label="Scroll layouts right"
            className="flex h-6 w-5 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Crisp Wireframe Layout Grid (4 columns on mobile drawer like Fotor, 3 columns on desktop) */}
        <div className="grid grid-cols-4 gap-2 md:grid-cols-3">
          {visibleLayouts.map((tpl) => {
            const isActive = collage?.templateId === tpl.id && !collage?.activeStaticTemplateId
            return (
              <button
                key={tpl.id}
                type="button"
                title={`${tpl.label} (${tpl.cells.length} cells)`}
                aria-label={`Use ${tpl.label} layout`}
                onClick={() => void handleSelectTemplate(tpl)}
                className={`group relative flex aspect-square cursor-pointer items-center justify-center overflow-hidden rounded-lg border p-1.5 transition md:p-2 ${
                  isActive
                    ? 'border-teal-500 bg-teal-50/70 ring-2 ring-teal-500/40 dark:bg-teal-500/15'
                    : 'border-slate-200 bg-slate-50/80 hover:border-teal-400 hover:bg-white dark:border-slate-700/80 dark:bg-[#1e222e] dark:hover:bg-[#252a38]'
                }`}
              >
                <img
                  src={tpl.src}
                  alt={tpl.label}
                  loading="lazy"
                  className="h-full w-full object-contain transition-transform duration-150 group-hover:scale-105"
                />
                <span className="pointer-events-none absolute right-0.5 bottom-0.5 rounded bg-slate-900/65 px-1 text-[8px] font-bold text-white md:right-1 md:bottom-1 md:text-[9px]">
                  {tpl.cells.length}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      <ConfirmDiscardModal
        open={Boolean(pendingLayoutSwitch)}
        title="Discard template edits?"
        message="You are currently editing a template. Switching to this collage layout will discard your template edits. Are you sure you want to continue?"
        confirmLabel="Discard & Switch"
        cancelLabel="Cancel"
        onCancel={() => setPendingLayoutSwitch(null)}
        onConfirm={() => {
          const target = pendingLayoutSwitch
          setPendingLayoutSwitch(null)
          if (target) void applyTemplateSwitch(target, true)
        }}
      />
    </div>
  )
}
