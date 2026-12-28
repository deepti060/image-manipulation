'use client'

import {
  ArrowLeftRight,
  ChevronDown,
  Crop,
  Eraser,
  Eye,
  EyeOff,
  FlaskConical,
  FlipHorizontal2,
  Frame,
  ImageOff,
  ImagePlus,
  Lock,
  Maximize,
  Minimize,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  Scissors,
  SlidersHorizontal,
  Trash2,
  Unlock,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { IMAGE_FILE_ACCEPT, isSupportedImageFile, readFileAsDataUrl } from '@/lib/imageFiles'
import {
  alignCollageCellToPage,
  createCollageCellPhoto,
  deleteCollageCellElement,
  deleteCollageCellImage,
  getVisibleCollageCellIndices,
  isCollageCellDeleted,
  isCollageCellHidden,
  isCollageCellLocked,
  renderCollageImage,
  resetCollageCellOffset,
  resolveCollageCellGeometry,
  resolveTemplateDefinition,
  swapCollagePhotos,
  toggleCollageCellHidden,
  toggleCollageCellLock,
  type AlignToPageTarget,
} from '@/lib/imageProcessing/collage'
import { loadHtmlImage } from '@/lib/imageProcessing/transforms'
import { useEditorStore } from '@/store/editorStore'
import type { CellShadowConfig, CollageCellPhoto } from '@/types/editor'
import { MagicEraserModal } from './MagicEraserModal'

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

const SHADOW_PRESETS: Array<{
  id: string
  label: string
  config: CellShadowConfig
}> = [
  {
    id: 'none',
    label: 'None',
    config: { ...DEFAULT_CELL_SHADOW, enabled: false },
  },
  {
    id: 'drop',
    label: 'Drop',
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
  },
  {
    id: 'glow',
    label: 'Glow',
    config: {
      enabled: true,
      color: '#14b8a6',
      blur: 28,
      distance: 0,
      angle: 0,
      opacity: 60,
      strokeWidth: 0,
      roundedCorner: false,
    },
  },
  {
    id: 'offset',
    label: 'Offset',
    config: {
      enabled: true,
      color: '#0f172a',
      blur: 0,
      distance: 14,
      angle: 45,
      opacity: 75,
      strokeWidth: 0,
      roundedCorner: false,
    },
  },
  {
    id: 'neon',
    label: 'Neon',
    config: {
      enabled: true,
      color: '#ec4899',
      secondaryColor: '#06b6d4',
      blur: 20,
      distance: 14,
      angle: 135,
      opacity: 70,
      strokeWidth: 0,
      roundedCorner: false,
    },
  },
  {
    id: 'stroke',
    label: 'Stroke',
    config: {
      enabled: true,
      color: '#ff4d22',
      blur: 28,
      distance: 0,
      angle: 0,
      opacity: 40,
      strokeColor: '#ff4d22',
      strokeWidth: 7,
      roundedCorner: true,
    },
  },
]

const SHADOW_COLOR_SWATCHES = ['#000000', '#ff4d22', '#ec4899', '#06b6d4', '#14b8a6', '#f59e0b', '#ffffff']

function TransparencyIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
      <rect x="2" y="2" width="3" height="3" rx="0.4" />
      <rect x="8" y="2" width="3" height="3" rx="0.4" />
      <rect x="5" y="5" width="3" height="3" rx="0.4" />
      <rect x="11" y="5" width="3" height="3" rx="0.4" />
      <rect x="2" y="8" width="3" height="3" rx="0.4" />
      <rect x="8" y="8" width="3" height="3" rx="0.4" />
      <rect x="5" y="11" width="3" height="3" rx="0.4" />
      <rect x="11" y="11" width="3" height="3" rx="0.4" />
    </svg>
  )
}

function ShadowsIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <rect x="2.2" y="2.2" width="9.2" height="9.2" rx="1.8" />
      <path d="M11.6 5.2h1.2a1 1 0 0 1 1 1v6.6a1 1 0 0 1-1 1H6.2a1 1 0 0 1-1-1v-1.2" opacity="0.6" />
    </svg>
  )
}

function AlignPageIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
      <rect x="2" y="2" width="1.6" height="12" rx="0.5" />
      <rect x="5" y="4" width="9" height="3.2" rx="0.7" />
      <rect x="5" y="8.8" width="5.8" height="3.2" rx="0.7" />
    </svg>
  )
}

const BG_QUICK_SWATCHES = [
  '#ffffff',
  '#f7f7f5',
  '#fdf2f5',
  '#fef3c7',
  '#ecfdf5',
  '#eff6ff',
  '#f3e8ff',
  '#0f172a',
]

export function ImageEditToolbar() {
  const collage = useEditorStore((s) => s.collage)
  const selectedCollageCell = useEditorStore((s) => s.selectedCollageCell)
  const collageLivePreview = useEditorStore((s) => s.collageLivePreview)

  const setCollage = useEditorStore((s) => s.setCollage)
  const setSelectedCollageCell = useEditorStore((s) => s.setSelectedCollageCell)
  const setCollageZoomEditCell = useEditorStore((s) => s.setCollageZoomEditCell)
  const setActiveTab = useEditorStore((s) => s.setActiveTab)
  const setIsCutoutMode = useEditorStore((s) => s.setIsCutoutMode)
  const shadowsPanelOpen = useEditorStore((s) => s.shadowsPanelOpen)
  const setShadowsPanelOpen = useEditorStore((s) => s.setShadowsPanelOpen)
  const cellAdjustPanelOpen = useEditorStore((s) => s.cellAdjustPanelOpen)
  const setCellAdjustPanelOpen = useEditorStore((s) => s.setCellAdjustPanelOpen)

  const [swapSource, setSwapSource] = useState<number | null>(null)
  const [magicEraserOpen, setMagicEraserOpen] = useState(false)
  const [deleteMenuAnchor, setDeleteMenuAnchor] = useState<{
    top: number
    right: number
    mobile?: boolean
  } | null>(null)
  const [bgMenuAnchor, setBgMenuAnchor] = useState<{
    top: number
    left: number
    mobile?: boolean
  } | null>(null)
  const [opacityAnchor, setOpacityAnchor] = useState<{
    top: number
    left: number
    mobile?: boolean
  } | null>(null)
  const [shadowAnchor, setShadowAnchor] = useState<{
    top: number
    left: number
    mobile?: boolean
  } | null>(null)
  const [alignAnchor, setAlignAnchor] = useState<{
    top: number
    left: number
    mobile?: boolean
  } | null>(null)
  const [hoverTip, setHoverTip] = useState<{ label: string; x: number; y: number } | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const bgImageInputRef = useRef<HTMLInputElement | null>(null)
  const deleteMenuRef = useRef<HTMLDivElement | null>(null)
  const bgMenuRef = useRef<HTMLDivElement | null>(null)
  const opacityMenuRef = useRef<HTMLDivElement | null>(null)
  const shadowMenuRef = useRef<HTMLDivElement | null>(null)
  const alignMenuRef = useRef<HTMLDivElement | null>(null)
  const renderSeqRef = useRef(0)
  const bgRafRef = useRef<number | null>(null)
  const pendingBgRef = useRef<typeof collage>(null)

  const closeAllMenus = () => {
    setDeleteMenuAnchor(null)
    setBgMenuAnchor(null)
    setOpacityAnchor(null)
    setShadowAnchor(null)
    setAlignAnchor(null)
    setHoverTip(null)
  }

  const tipHandlers = (label: string) => ({
    onMouseEnter: (e: React.MouseEvent<HTMLElement>) => {
      const rect = e.currentTarget.getBoundingClientRect()
      setHoverTip({ label, x: rect.left + rect.width / 2, y: rect.bottom + 8 })
    },
    onMouseLeave: () => setHoverTip(null),
    onFocus: (e: React.FocusEvent<HTMLElement>) => {
      const rect = e.currentTarget.getBoundingClientRect()
      setHoverTip({ label, x: rect.left + rect.width / 2, y: rect.bottom + 8 })
    },
    onBlur: () => setHoverTip(null),
  })

  useEffect(() => {
    if (!deleteMenuAnchor && !bgMenuAnchor && !opacityAnchor && !shadowAnchor && !alignAnchor) return
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (deleteMenuAnchor && deleteMenuRef.current && !deleteMenuRef.current.contains(target)) {
        setDeleteMenuAnchor(null)
      }
      if (bgMenuAnchor && bgMenuRef.current && !bgMenuRef.current.contains(target)) {
        setBgMenuAnchor(null)
      }
      if (opacityAnchor && opacityMenuRef.current && !opacityMenuRef.current.contains(target)) {
        setOpacityAnchor(null)
      }
      if (shadowAnchor && shadowMenuRef.current && !shadowMenuRef.current.contains(target)) {
        setShadowAnchor(null)
      }
      if (alignAnchor && alignMenuRef.current && !alignMenuRef.current.contains(target)) {
        setAlignAnchor(null)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDeleteMenuAnchor(null)
        setBgMenuAnchor(null)
        setOpacityAnchor(null)
        setShadowAnchor(null)
        setAlignAnchor(null)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [deleteMenuAnchor, bgMenuAnchor, opacityAnchor, shadowAnchor, alignAnchor])

  if (!collage) return null
  const resolved = resolveTemplateDefinition(collage)
  const totalCells = resolved.cells.length
  if (totalCells === 0) return null
  const visibleCellIndices = getVisibleCollageCellIndices(collage, totalCells)
  if (visibleCellIndices.length === 0) return null
  const canEditBg = true

  const cellIndex =
    selectedCollageCell !== null &&
    selectedCollageCell < totalCells &&
    !isCollageCellDeleted(collage, selectedCollageCell)
      ? selectedCollageCell
      : visibleCellIndices[0]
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

  const updateCell = (
    updater: (prev: CollageCellPhoto) => CollageCellPhoto,
    recordHistory = true,
    preview = false,
  ) => {
    if (!photo) return
    const nextCollage = {
      ...collage,
      photos: {
        ...collage.photos,
        [cellIndex]: updater(photo),
      },
    }
    if (preview) {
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
    commitCollage(nextCollage, recordHistory)
  }

  const updateCellShadow = (
    partial: Partial<CellShadowConfig>,
    recordHistory = true,
    preview = false,
  ) => {
    if (!photo) return
    const baseShadow: CellShadowConfig = {
      ...DEFAULT_CELL_SHADOW,
      ...(photo.shadow ?? {}),
    }
    updateCell(
      (p) => ({
        ...p,
        shadow: { ...baseShadow, ...partial },
      }),
      recordHistory,
      preview,
    )
  }

  const handleAlignCell = (target: AlignToPageTarget) => {
    setAlignAnchor(null)
    commitCollage(alignCollageCellToPage(collage, cellIndex, target), true)
  }

  const handleResetAlign = () => {
    setAlignAnchor(null)
    commitCollage(resetCollageCellOffset(collage, cellIndex), true)
  }

  const openDesktopOpacityMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    const wasOpen = Boolean(opacityAnchor)
    closeAllMenus()
    if (wasOpen) return
    const rect = e.currentTarget.getBoundingClientRect()
    setOpacityAnchor({
      top: rect.bottom + 6,
      left: Math.min(window.innerWidth - 240, Math.max(8, rect.left)),
    })
  }

  const openDesktopShadowMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    closeAllMenus()
    setShadowsPanelOpen(!shadowsPanelOpen)
  }

  const activeOpacity = Math.round(photo?.opacity ?? 100)
  const activeShadow: CellShadowConfig = {
    ...DEFAULT_CELL_SHADOW,
    ...(photo?.shadow ?? {}),
  }
  const hasCellShift = Boolean(collage.cellOffsets?.[cellIndex])
  const isCellLocked = isCollageCellLocked(collage, cellIndex)
  const isCellHidden = isCollageCellHidden(collage, cellIndex)

  const handleToggleLock = () => {
    closeAllMenus()
    commitCollage(toggleCollageCellLock(collage, cellIndex), true)
  }

  const handleToggleHidden = () => {
    closeAllMenus()
    commitCollage(toggleCollageCellHidden(collage, cellIndex), true)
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
    const nextCollage = { ...collage, borderColor: hex, backgroundImageSrc: undefined }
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

  const handleBgImageFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !isSupportedImageFile(file)) return
    try {
      const src = await readFileAsDataUrl(file)
      if (!src) return
      setBgMenuAnchor(null)
      commitCollage({ ...collage, backgroundImageSrc: src, backgroundImageFit: 'contain' }, true)
    } catch {
      // Ignore unreadable image
    }
  }

  const handleRemoveBgImage = () => {
    setBgMenuAnchor(null)
    commitCollage({ ...collage, backgroundImageSrc: undefined }, true)
  }

  const handleDeleteImage = () => {
    setDeleteMenuAnchor(null)
    if (!photo) return
    commitCollage(deleteCollageCellImage(collage, cellIndex), true)
  }

  const handleDeleteElement = () => {
    setDeleteMenuAnchor(null)
    const nextCollage = deleteCollageCellElement(collage, cellIndex)
    setSelectedCollageCell(null)
    commitCollage(nextCollage, true)
  }

  const openDesktopDeleteMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    const wasOpen = Boolean(deleteMenuAnchor)
    closeAllMenus()
    if (wasOpen) return
    const rect = e.currentTarget.getBoundingClientRect()
    setDeleteMenuAnchor({
      top: rect.bottom + 6,
      right: Math.max(8, window.innerWidth - rect.right),
    })
  }

  const openDesktopBgMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    const wasOpen = Boolean(bgMenuAnchor)
    closeAllMenus()
    if (wasOpen) return
    const rect = e.currentTarget.getBoundingClientRect()
    setBgMenuAnchor({
      top: rect.bottom + 6,
      left: Math.min(window.innerWidth - 236, Math.max(8, rect.left)),
    })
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
        ref={bgImageInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        onChange={(e) => void handleBgImageFile(e)}
        className="hidden"
      />

      {/* DESKTOP (md+): Sleek Top Image Edit Toolbar */}
      <div className="relative z-20 hidden w-full shrink-0 justify-center border-b border-slate-200/90 bg-white/95 px-4 py-1.5 backdrop-blur-md dark:border-slate-800 dark:bg-[#14171f]/95 md:flex">
        <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto py-0.5">
          {swapSource !== null ? (
            <>
              <span className="whitespace-nowrap px-2 text-xs font-semibold text-amber-600 dark:text-amber-400">
                Pick slot to swap with #{swapSource + 1}:
              </span>
              {visibleCellIndices.map((idx) => (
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
                aria-label="Edit photo"
                {...tipHandlers('Edit Photo')}
                className={`${btnBase} w-8 ${btnIdle}`}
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
              </button>

              <button
                type="button"
                disabled={isCellLocked}
                onClick={() => fileInputRef.current?.click()}
                aria-label={photo ? 'Replace photo' : 'Upload photo'}
                {...tipHandlers(isCellLocked ? 'Locked' : photo ? 'Replace' : 'Add Photo')}
                className={`${btnBase} w-8 border-teal-200 bg-teal-50/80 text-teal-700 hover:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-teal-700/60 dark:bg-teal-500/15 dark:text-teal-300`}
              >
                <Upload className="h-3.5 w-3.5" />
              </button>

              <span className="mx-0.5 h-4 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

              <button
                type="button"
                disabled={isCellLocked}
                onClick={() => {
                  setActiveTab('adjust')
                  setIsCutoutMode(true)
                }}
                aria-label="Cutout"
                {...tipHandlers('Cutout')}
                className={`${btnBase} w-8 disabled:cursor-not-allowed disabled:opacity-40 ${btnIdle}`}
              >
                <Scissors className="h-3.5 w-3.5" />
              </button>
              {photo && (
                <button
                  type="button"
                  disabled={isCellLocked}
                  onClick={() => {
                    setHoverTip(null)
                    setMagicEraserOpen(true)
                  }}
                  aria-label="Magic Eraser"
                  {...tipHandlers('Magic Eraser')}
                  className={`${btnBase} w-8 disabled:cursor-not-allowed disabled:opacity-40 ${btnIdle}`}
                >
                  <Eraser className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveTab('filters')}
                aria-label="Effects"
                {...tipHandlers('Effects')}
                className={`${btnBase} w-8 ${btnIdle}`}
              >
                <FlaskConical className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={isCellLocked}
                onClick={() => {
                  closeAllMenus()
                  setCellAdjustPanelOpen(!cellAdjustPanelOpen)
                }}
                aria-label="Adjust"
                aria-pressed={cellAdjustPanelOpen}
                {...tipHandlers('Adjust')}
                className={`${btnBase} w-8 disabled:cursor-not-allowed disabled:opacity-40 ${cellAdjustPanelOpen ? btnActive : btnIdle}`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('crop')}
                aria-label="Crop"
                {...tipHandlers('Crop')}
                className={`${btnBase} w-8 ${btnIdle}`}
              >
                <Crop className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('frames')}
                aria-label="Frames"
                {...tipHandlers('Frames')}
                className={`${btnBase} w-8 ${btnIdle}`}
              >
                <Frame className="h-3.5 w-3.5" />
              </button>

              {photo && (
                <>
                  <button
                    type="button"
                    disabled={isCellLocked}
                    onClick={openDesktopOpacityMenu}
                    aria-label="Transparency"
                    {...tipHandlers(`Transparency (${activeOpacity}%)`)}
                    className={`${btnBase} w-8 disabled:cursor-not-allowed disabled:opacity-40 ${opacityAnchor || activeOpacity < 100 ? btnActive : btnIdle}`}
                  >
                    <TransparencyIcon />
                  </button>
                  <button
                    type="button"
                    disabled={isCellLocked}
                    onClick={openDesktopShadowMenu}
                    aria-label="Shadows"
                    aria-pressed={shadowsPanelOpen}
                    {...tipHandlers('Shadows')}
                    className={`${btnBase} w-8 disabled:cursor-not-allowed disabled:opacity-40 ${shadowsPanelOpen || activeShadow.enabled ? btnActive : btnIdle}`}
                  >
                    <ShadowsIcon />
                  </button>
                </>
              )}

              <span
                className="inline-flex shrink-0 cursor-not-allowed"
                {...tipHandlers('Align to Page (text only)')}
              >
                <button
                  type="button"
                  disabled
                  aria-label="Align to Page (text only)"
                  aria-disabled="true"
                  className={`${btnBase} pointer-events-none w-8 opacity-40 ${btnIdle}`}
                >
                  <AlignPageIcon />
                </button>
              </span>

              {canEditBg && (
                <button
                  type="button"
                  onClick={openDesktopBgMenu}
                  aria-label="Background"
                  {...tipHandlers('Background')}
                  className={`${btnBase} gap-1 px-2 ${bgMenuAnchor ? btnActive : btnIdle}`}
                >
                  {collage.backgroundImageSrc ? (
                    <img
                      src={collage.backgroundImageSrc}
                      alt="Background"
                      className="h-4 w-4 rounded-full border border-slate-300 object-cover shadow-2xs dark:border-slate-500"
                    />
                  ) : (
                    <span
                      className="h-4 w-4 rounded-full border border-slate-300 shadow-2xs dark:border-slate-500"
                      style={{ backgroundColor: collage.borderColor || '#ffffff' }}
                    />
                  )}
                  <ChevronDown className="h-3 w-3 opacity-60" />
                </button>
              )}

              {photo && (
                <>
                  <span className="mx-0.5 h-4 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

                  <button
                    type="button"
                    disabled={isCellLocked}
                    onClick={() => setCollageZoomEditCell(cellIndex)}
                    aria-label="Zoom & Reframe"
                    {...tipHandlers('Zoom & Reframe')}
                    className={`${btnBase} w-8 disabled:cursor-not-allowed disabled:opacity-40 ${btnIdle}`}
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    disabled={isCellLocked}
                    onClick={() =>
                      updateCell((p) => ({
                        ...p,
                        fitMode: p.fitMode === 'contain' ? 'cover' : 'contain',
                        scale: 1,
                        offsetX: 0,
                        offsetY: 0,
                      }))
                    }
                    aria-label={photo.fitMode === 'contain' ? 'Fill' : 'Fit'}
                    {...tipHandlers(photo.fitMode === 'contain' ? 'Fill' : 'Fit')}
                    className={`${btnBase} w-8 disabled:cursor-not-allowed disabled:opacity-40 ${btnIdle}`}
                  >
                    {photo.fitMode === 'contain' ? (
                      <Maximize className="h-3.5 w-3.5" />
                    ) : (
                      <Minimize className="h-3.5 w-3.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={isCellLocked}
                    onClick={() =>
                      updateCell((p) => ({
                        ...p,
                        scale: Math.max(
                          p.fitMode === 'contain' ? 0.5 : 1,
                          Number((p.scale - 0.15).toFixed(2)),
                        ),
                      }))
                    }
                    aria-label="Zoom Out"
                    {...tipHandlers('Zoom Out')}
                    className={`${btnBase} w-7 disabled:cursor-not-allowed disabled:opacity-40 ${btnIdle}`}
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-[36px] text-center text-[11px] font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                    {Math.round(liveScale * 100)}%
                  </span>
                  <button
                    type="button"
                    disabled={isCellLocked}
                    onClick={() =>
                      updateCell((p) => ({
                        ...p,
                        scale: Math.min(4, Number((p.scale + 0.15).toFixed(2))),
                      }))
                    }
                    aria-label="Zoom In"
                    {...tipHandlers('Zoom In')}
                    className={`${btnBase} w-7 disabled:cursor-not-allowed disabled:opacity-40 ${btnIdle}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    disabled={isCellLocked}
                    onClick={() => updateCell((p) => ({ ...p, rotation: (p.rotation + 90) % 360 }))}
                    aria-label="Rotate 90°"
                    {...tipHandlers('Rotate 90°')}
                    className={`${btnBase} w-8 disabled:cursor-not-allowed disabled:opacity-40 ${btnIdle}`}
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={isCellLocked}
                    onClick={() => updateCell((p) => ({ ...p, flipX: !p.flipX }))}
                    aria-label="Flip Horizontal"
                    {...tipHandlers('Flip Horizontal')}
                    className={`${btnBase} w-8 disabled:cursor-not-allowed disabled:opacity-40 ${btnIdle}`}
                  >
                    <FlipHorizontal2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={isCellLocked}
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
                    aria-label="Reset Framing"
                    {...tipHandlers('Reset Framing')}
                    className={`${btnBase} w-8 disabled:cursor-not-allowed disabled:opacity-40 ${btnIdle}`}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>

                  {visibleCellIndices.length > 1 && (
                    <button
                      type="button"
                      disabled={isCellLocked}
                      onClick={() => setSwapSource(cellIndex)}
                      aria-label="Swap"
                      {...tipHandlers('Swap')}
                      className={`${btnBase} w-8 disabled:cursor-not-allowed disabled:opacity-40 ${btnIdle}`}
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </>
              )}

              <button
                type="button"
                onClick={handleToggleLock}
                aria-label={isCellLocked ? 'Unlock' : 'Lock'}
                aria-pressed={isCellLocked}
                {...tipHandlers(isCellLocked ? 'Unlock' : 'Lock')}
                className={`${btnBase} w-8 ${isCellLocked ? btnActive : btnIdle}`}
              >
                {isCellLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
              </button>

              <button
                type="button"
                onClick={handleToggleHidden}
                aria-label={isCellHidden ? 'Show' : 'Hide'}
                aria-pressed={isCellHidden}
                {...tipHandlers(isCellHidden ? 'Show' : 'Hide')}
                className={`${btnBase} w-8 ${isCellHidden ? btnActive : btnIdle}`}
              >
                {isCellHidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>

              <button
                type="button"
                disabled={isCellLocked}
                onClick={openDesktopDeleteMenu}
                aria-label="Delete"
                aria-expanded={Boolean(deleteMenuAnchor)}
                {...tipHandlers(isCellLocked ? 'Unlock to delete' : 'Delete')}
                className="flex h-8 shrink-0 cursor-pointer items-center justify-center gap-0.5 rounded-lg border border-red-200 bg-red-50 px-2 text-red-600 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400 dark:hover:bg-red-950/70"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <ChevronDown className="h-3 w-3 opacity-75" />
              </button>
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
            {visibleCellIndices.map((idx) => (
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

            {photo && (
              <button
                type="button"
                onClick={() => setMagicEraserOpen(true)}
                className={mobItem}
              >
                <Eraser className="h-[18px] w-[18px]" strokeWidth={1.8} />
                <span>Eraser</span>
              </button>
            )}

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

            <button
              type="button"
              disabled
              aria-label="Align to Page (text only)"
              className={`${mobItem} cursor-not-allowed opacity-40`}
            >
              <AlignPageIcon />
              <span>Align</span>
            </button>

            {photo && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const wasOpen = Boolean(opacityAnchor)
                    closeAllMenus()
                    if (!wasOpen) setOpacityAnchor({ top: 0, left: 0, mobile: true })
                  }}
                  className={mobItem}
                >
                  <TransparencyIcon />
                  <span>Opacity</span>
                </button>
                <button
                  type="button"
                  disabled={isCellLocked}
                  onClick={() => {
                    closeAllMenus()
                    setShadowsPanelOpen(!shadowsPanelOpen)
                  }}
                  className={`${mobItem} disabled:opacity-40 ${shadowsPanelOpen ? 'text-teal-600 dark:text-teal-400' : ''}`}
                >
                  <ShadowsIcon />
                  <span>Shadow</span>
                </button>
              </>
            )}

            {canEditBg && (
              <button
                type="button"
                onClick={() => {
                  setDeleteMenuAnchor(null)
                  setBgMenuAnchor((prev) =>
                    prev ? null : { top: 0, left: 0, mobile: true },
                  )
                }}
                className={mobItem}
              >
                {collage.backgroundImageSrc ? (
                  <img
                    src={collage.backgroundImageSrc}
                    alt="Background"
                    className="h-[18px] w-[18px] rounded-full border border-slate-300 object-cover dark:border-slate-500"
                  />
                ) : (
                  <span
                    className="h-[18px] w-[18px] rounded-full border border-slate-300 dark:border-slate-500"
                    style={{ backgroundColor: collage.borderColor || '#ffffff' }}
                  />
                )}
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
                {visibleCellIndices.length > 1 && (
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
              </>
            )}

            <button
              type="button"
              onClick={handleToggleLock}
              aria-label={isCellLocked ? 'Unlock' : 'Lock'}
              className={`${mobItem} ${isCellLocked ? 'text-teal-600 dark:text-teal-400' : ''}`}
            >
              {isCellLocked ? (
                <Lock className="h-[18px] w-[18px]" strokeWidth={1.8} />
              ) : (
                <Unlock className="h-[18px] w-[18px]" strokeWidth={1.8} />
              )}
              <span>{isCellLocked ? 'Unlock' : 'Lock'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleHidden}
              aria-label={isCellHidden ? 'Show' : 'Hide'}
              className={`${mobItem} ${isCellHidden ? 'text-teal-600 dark:text-teal-400' : ''}`}
            >
              {isCellHidden ? (
                <EyeOff className="h-[18px] w-[18px]" strokeWidth={1.8} />
              ) : (
                <Eye className="h-[18px] w-[18px]" strokeWidth={1.8} />
              )}
              <span>{isCellHidden ? 'Show' : 'Hide'}</span>
            </button>

            <button
              type="button"
              disabled={isCellLocked}
              onClick={() => {
                setBgMenuAnchor(null)
                setDeleteMenuAnchor((prev) =>
                  prev ? null : { top: 0, right: 0, mobile: true },
                )
              }}
              className={`${mobItem} text-rose-600 disabled:opacity-40 dark:text-rose-400`}
            >
              <Trash2 className="h-[18px] w-[18px]" strokeWidth={1.8} />
              <span>Delete</span>
            </button>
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

      {/* Fotor-style Delete Dropdown Menu (fixed so never clipped by overflow-x-auto) */}
      {deleteMenuAnchor && (
        <div
          ref={deleteMenuRef}
          role="menu"
          style={
            deleteMenuAnchor.mobile
              ? undefined
              : { top: deleteMenuAnchor.top, right: deleteMenuAnchor.right }
          }
          className={`fixed z-50 w-44 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-[#1a1d28] ${
            deleteMenuAnchor.mobile ? 'right-3 bottom-20' : ''
          }`}
        >
          <button
            type="button"
            role="menuitem"
            disabled={!photo}
            onClick={handleDeleteImage}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ImageOff className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
            <span>Delete image</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={handleDeleteElement}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
          >
            <Trash2 className="h-4 w-4 shrink-0" />
            <span>Delete element</span>
          </button>
        </div>
      )}

      {/* Background Color / Image Popover */}
      {bgMenuAnchor && (
        <div
          ref={bgMenuRef}
          style={
            bgMenuAnchor.mobile
              ? undefined
              : { top: bgMenuAnchor.top, left: bgMenuAnchor.left }
          }
          className={`fixed z-50 w-56 rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-[#1a1d28] ${
            bgMenuAnchor.mobile ? 'right-3 bottom-20 left-3 w-auto' : ''
          }`}
        >
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Background
              </span>
              {collage.backgroundImageSrc && (
                <button
                  type="button"
                  onClick={handleRemoveBgImage}
                  className="cursor-pointer text-[11px] font-semibold text-rose-600 hover:underline dark:text-rose-400"
                >
                  Remove image
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {Array.from(
                new Set(
                  resolved.staticTemplate?.backgroundColor
                    ? [resolved.staticTemplate.backgroundColor, ...BG_QUICK_SWATCHES]
                    : BG_QUICK_SWATCHES,
                ),
              )
                .slice(0, 8)
                .map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    title={hex}
                    aria-label={`Set background color ${hex}`}
                    onClick={() => handleBgColorChange(hex, true)}
                    className={`h-6 w-6 cursor-pointer rounded-full border border-slate-300 transition hover:scale-110 dark:border-slate-600 ${
                      !collage.backgroundImageSrc &&
                      collage.borderColor.toLowerCase() === hex.toLowerCase()
                        ? 'ring-2 ring-teal-500 ring-offset-1'
                        : ''
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              <input
                type="color"
                aria-label="Custom background color"
                value={/^#[0-9a-f]{6}$/i.test(collage.borderColor) ? collage.borderColor : '#ffffff'}
                onChange={(e) => handleBgColorChange(e.target.value, false)}
                onBlur={(e) => handleBgColorChange(e.target.value, true)}
                className="h-6 w-7 cursor-pointer rounded border border-slate-300 bg-transparent p-0 dark:border-slate-600"
              />
            </div>

            <button
              type="button"
              onClick={() => bgImageInputRef.current?.click()}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-2 text-xs font-semibold text-teal-700 transition hover:bg-teal-100 dark:border-teal-700/60 dark:bg-teal-500/15 dark:text-teal-300"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span>{collage.backgroundImageSrc ? 'Replace BG Image' : 'Replace with Image'}</span>
            </button>

            {collage.backgroundImageSrc && (
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800/80">
                <button
                  type="button"
                  onClick={() => commitCollage({ ...collage, backgroundImageFit: 'contain' }, true)}
                  className={`flex h-7 cursor-pointer items-center justify-center gap-1 rounded-md text-[11px] font-semibold transition ${
                    (collage.backgroundImageFit ?? 'cover') === 'contain'
                      ? 'bg-teal-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  <Minimize className="h-3 w-3" />
                  <span>Fit</span>
                </button>
                <button
                  type="button"
                  onClick={() => commitCollage({ ...collage, backgroundImageFit: 'cover' }, true)}
                  className={`flex h-7 cursor-pointer items-center justify-center gap-1 rounded-md text-[11px] font-semibold transition ${
                    (collage.backgroundImageFit ?? 'cover') === 'cover'
                      ? 'bg-teal-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  <Maximize className="h-3 w-3" />
                  <span>Fill</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Transparency Popover */}
      {opacityAnchor && photo && (
        <div
          ref={opacityMenuRef}
          style={
            opacityAnchor.mobile
              ? undefined
              : { top: opacityAnchor.top, left: opacityAnchor.left }
          }
          className={`fixed z-50 w-56 rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-[#1a1d28] ${
            opacityAnchor.mobile ? 'right-3 bottom-20 left-3 w-auto' : ''
          }`}
        >
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Transparency
              </span>
              <span className="text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                {activeOpacity}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={activeOpacity}
              aria-label="Photo transparency"
              onChange={(e) => updateCell((p) => ({ ...p, opacity: Number(e.target.value) }), false, true)}
              onMouseUp={(e) =>
                updateCell((p) => ({ ...p, opacity: Number((e.target as HTMLInputElement).value) }), true, false)
              }
              onTouchEnd={(e) =>
                updateCell((p) => ({ ...p, opacity: Number((e.target as HTMLInputElement).value) }), true, false)
              }
              className="w-full cursor-pointer accent-teal-600"
            />
            <div className="grid grid-cols-4 gap-1">
              {[25, 50, 75, 100].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => updateCell((p) => ({ ...p, opacity: val }), true, false)}
                  className={`h-6 cursor-pointer rounded-md border text-[10px] font-semibold tabular-nums transition ${
                    activeOpacity === val
                      ? 'border-teal-500 bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {val}%
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Shadows & Stroke Popover (Fotor-style with Thickness, Color, Rounded Corner, Distance, Angle, Blur, Opacity) */}
      {shadowAnchor && photo && (
        <div
          ref={shadowMenuRef}
          style={
            shadowAnchor.mobile
              ? undefined
              : { top: shadowAnchor.top, left: shadowAnchor.left }
          }
          className={`fixed z-50 w-72 max-h-[75dvh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-[#1a1d28] ${
            shadowAnchor.mobile ? 'right-3 bottom-20 left-3 w-auto' : ''
          }`}
        >
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Shadows
              </span>
              {activeShadow.enabled && (
                <button
                  type="button"
                  onClick={() =>
                    updateCellShadow({ ...DEFAULT_CELL_SHADOW, enabled: false, secondaryColor: undefined }, true, false)
                  }
                  className="cursor-pointer text-[11px] font-semibold text-teal-600 hover:underline dark:text-teal-400"
                >
                  Reset
                </button>
              )}
            </div>

            {/* Presets */}
            <div className="grid grid-cols-3 gap-1.5">
              {SHADOW_PRESETS.map((preset) => {
                const isSelected =
                  (!preset.config.enabled && !activeShadow.enabled) ||
                  (preset.config.enabled &&
                    activeShadow.enabled &&
                    activeShadow.color.toLowerCase() === preset.config.color.toLowerCase() &&
                    (activeShadow.secondaryColor ?? '') === (preset.config.secondaryColor ?? '') &&
                    (activeShadow.strokeWidth ?? 0) === (preset.config.strokeWidth ?? 0))
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      updateCell(
                        (p) => ({
                          ...p,
                          shadow: {
                            ...preset.config,
                            secondaryColor: preset.config.secondaryColor,
                          },
                        }),
                        true,
                        false,
                      )
                    }
                    className={`cursor-pointer rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                      isSelected
                        ? 'border-teal-500 bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {preset.label}
                  </button>
                )
              })}
            </div>

            {/* Shadow Color */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Color
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {SHADOW_COLOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    title={hex}
                    onClick={() =>
                      updateCellShadow({ enabled: true, color: hex, strokeColor: hex }, true, false)
                    }
                    className={`h-5 w-5 cursor-pointer rounded-full border border-slate-300 transition hover:scale-110 dark:border-slate-600 ${
                      activeShadow.enabled && activeShadow.color.toLowerCase() === hex.toLowerCase()
                        ? 'ring-2 ring-teal-500 ring-offset-1'
                        : ''
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
                <label
                  title="Custom shadow color"
                  className="relative h-5 w-6 cursor-pointer overflow-hidden rounded border border-slate-300 dark:border-slate-600"
                  style={{ backgroundColor: activeShadow.color }}
                >
                  <input
                    type="color"
                    aria-label="Custom shadow color"
                    value={/^#[0-9a-f]{6}$/i.test(activeShadow.color) ? activeShadow.color : '#000000'}
                    onChange={(e) => updateCellShadow({ enabled: true, color: e.target.value }, false, true)}
                    onBlur={(e) => updateCellShadow({ enabled: true, color: e.target.value }, true, false)}
                    className="absolute inset-0 cursor-pointer opacity-0"
                  />
                </label>
              </div>
            </div>

            {/* Advanced Settings: Stroke Thickness, Color, Rounded corner */}
            <div className="flex flex-col gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Stroke & Thickness
                </span>
                <label
                  title="Stroke color"
                  className="relative h-5 w-6 cursor-pointer overflow-hidden rounded border border-slate-300 dark:border-slate-600"
                  style={{ backgroundColor: activeShadow.strokeColor || activeShadow.color }}
                >
                  <input
                    type="color"
                    aria-label="Stroke color"
                    value={
                      /^#[0-9a-f]{6}$/i.test(activeShadow.strokeColor || activeShadow.color)
                        ? activeShadow.strokeColor || activeShadow.color
                        : '#ff4d22'
                    }
                    onChange={(e) =>
                      updateCellShadow({ enabled: true, strokeColor: e.target.value }, false, true)
                    }
                    onBlur={(e) =>
                      updateCellShadow({ enabled: true, strokeColor: e.target.value }, true, false)
                    }
                    className="absolute inset-0 cursor-pointer opacity-0"
                  />
                </label>
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-600 dark:text-slate-300">Thickness</span>
                  <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                    {Math.round(activeShadow.strokeWidth ?? 0)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={30}
                  value={Math.round(activeShadow.strokeWidth ?? 0)}
                  aria-label="Shadow stroke thickness"
                  onChange={(e) =>
                    updateCellShadow({ enabled: true, strokeWidth: Number(e.target.value) }, false, true)
                  }
                  onMouseUp={(e) =>
                    updateCellShadow(
                      { enabled: true, strokeWidth: Number((e.target as HTMLInputElement).value) },
                      true,
                      false,
                    )
                  }
                  onTouchEnd={(e) =>
                    updateCellShadow(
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
                  checked={Boolean(activeShadow.roundedCorner)}
                  onChange={(e) =>
                    updateCellShadow({ enabled: true, roundedCorner: e.target.checked }, true, false)
                  }
                  className="h-3.5 w-3.5 cursor-pointer rounded accent-teal-600"
                />
                <span>Rounded corner</span>
              </label>

              {/* Distance, Angle, Blur, Opacity */}
              <div className="flex flex-col gap-2 pt-1">
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-600 dark:text-slate-300">Distance</span>
                    <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                      {Math.round(activeShadow.distance)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={60}
                    value={Math.round(activeShadow.distance)}
                    onChange={(e) =>
                      updateCellShadow({ enabled: true, distance: Number(e.target.value) }, false, true)
                    }
                    onMouseUp={(e) =>
                      updateCellShadow(
                        { enabled: true, distance: Number((e.target as HTMLInputElement).value) },
                        true,
                        false,
                      )
                    }
                    onTouchEnd={(e) =>
                      updateCellShadow(
                        { enabled: true, distance: Number((e.target as HTMLInputElement).value) },
                        true,
                        false,
                      )
                    }
                    className="w-full cursor-pointer accent-teal-600"
                  />
                </div>

                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-600 dark:text-slate-300">Angle</span>
                    <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                      {Math.round(activeShadow.angle)}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={Math.round(activeShadow.angle)}
                    onChange={(e) =>
                      updateCellShadow({ enabled: true, angle: Number(e.target.value) }, false, true)
                    }
                    onMouseUp={(e) =>
                      updateCellShadow(
                        { enabled: true, angle: Number((e.target as HTMLInputElement).value) },
                        true,
                        false,
                      )
                    }
                    onTouchEnd={(e) =>
                      updateCellShadow(
                        { enabled: true, angle: Number((e.target as HTMLInputElement).value) },
                        true,
                        false,
                      )
                    }
                    className="w-full cursor-pointer accent-teal-600"
                  />
                </div>

                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-600 dark:text-slate-300">Blur</span>
                    <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                      {Math.round(activeShadow.blur)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={60}
                    value={Math.round(activeShadow.blur)}
                    onChange={(e) =>
                      updateCellShadow({ enabled: true, blur: Number(e.target.value) }, false, true)
                    }
                    onMouseUp={(e) =>
                      updateCellShadow(
                        { enabled: true, blur: Number((e.target as HTMLInputElement).value) },
                        true,
                        false,
                      )
                    }
                    onTouchEnd={(e) =>
                      updateCellShadow(
                        { enabled: true, blur: Number((e.target as HTMLInputElement).value) },
                        true,
                        false,
                      )
                    }
                    className="w-full cursor-pointer accent-teal-600"
                  />
                </div>

                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-600 dark:text-slate-300">Shadow Opacity</span>
                    <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                      {Math.round(activeShadow.opacity)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(activeShadow.opacity)}
                    onChange={(e) =>
                      updateCellShadow({ enabled: true, opacity: Number(e.target.value) }, false, true)
                    }
                    onMouseUp={(e) =>
                      updateCellShadow(
                        { enabled: true, opacity: Number((e.target as HTMLInputElement).value) },
                        true,
                        false,
                      )
                    }
                    onTouchEnd={(e) =>
                      updateCellShadow(
                        { enabled: true, opacity: Number((e.target as HTMLInputElement).value) },
                        true,
                        false,
                      )
                    }
                    className="w-full cursor-pointer accent-teal-600"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Align to Page Popover (Fotor-style 2-column menu with active alignment disabled) */}
      {alignAnchor && (() => {
        const activeCell = resolved.cells[cellIndex]
        const geom = activeCell
          ? resolveCollageCellGeometry(
              collage,
              activeCell,
              resolved.cells,
              resolved.strokeMode,
              resolved.isStaticTemplate,
            )
          : null
        const tol = 0.4
        const disabledAlign: Record<AlignToPageTarget, boolean> = geom
          ? {
              left: Math.abs(geom.overlayBBox.x - 0) <= tol,
              center: Math.abs(geom.overlayBBox.x - (100 - geom.overlayBBox.width) / 2) <= tol,
              right: Math.abs(geom.overlayBBox.x - (100 - geom.overlayBBox.width)) <= tol,
              top: Math.abs(geom.overlayBBox.y - 0) <= tol,
              middle: Math.abs(geom.overlayBBox.y - (100 - geom.overlayBBox.height) / 2) <= tol,
              bottom: Math.abs(geom.overlayBBox.y - (100 - geom.overlayBBox.height)) <= tol,
            }
          : {
              left: false,
              center: false,
              right: false,
              top: false,
              middle: false,
              bottom: false,
            }

        return (
        <div
          ref={alignMenuRef}
          role="menu"
          style={
            alignAnchor.mobile
              ? undefined
              : { top: alignAnchor.top, left: alignAnchor.left }
          }
          className={`fixed z-50 w-60 rounded-xl border border-slate-200 bg-white p-2.5 shadow-xl dark:border-slate-700 dark:bg-[#1a1d28] ${
            alignAnchor.mobile ? 'right-3 bottom-20 left-3 w-auto' : ''
          }`}
        >
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Align to Page
            </span>
            {hasCellShift && (
              <button
                type="button"
                onClick={handleResetAlign}
                className="cursor-pointer text-[11px] font-semibold text-teal-600 hover:underline dark:text-teal-400"
              >
                Reset
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1">
            {(
              [
                { id: 'left', label: 'Left' },
                { id: 'right', label: 'Right' },
                { id: 'center', label: 'Center' },
                { id: 'middle', label: 'Middle' },
                { id: 'top', label: 'Top' },
                { id: 'bottom', label: 'Bottom' },
              ] as const
            ).map(({ id, label }) => {
              const isDisabled = disabledAlign[id]
              return (
              <button
                key={id}
                type="button"
                role="menuitem"
                disabled={isDisabled}
                onClick={() => handleAlignCell(id)}
                className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${
                  isDisabled
                    ? 'cursor-not-allowed text-slate-400/60 dark:text-slate-500/60'
                    : 'cursor-pointer text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex h-4 w-4 items-center justify-center">
                  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
                    {id === 'left' && (
                      <>
                        <rect x="2" y="2" width="1.6" height="12" rx="0.4" />
                        <rect x="5" y="4" width="8.5" height="3" rx="0.6" />
                        <rect x="5" y="9" width="5.5" height="3" rx="0.6" />
                      </>
                    )}
                    {id === 'right' && (
                      <>
                        <rect x="12.4" y="2" width="1.6" height="12" rx="0.4" />
                        <rect x="2.5" y="4" width="8.5" height="3" rx="0.6" />
                        <rect x="5.5" y="9" width="5.5" height="3" rx="0.6" />
                      </>
                    )}
                    {id === 'center' && (
                      <>
                        <rect x="7.2" y="2" width="1.6" height="12" rx="0.4" />
                        <rect x="3" y="4" width="10" height="3" rx="0.6" />
                        <rect x="4.8" y="9" width="6.4" height="3" rx="0.6" />
                      </>
                    )}
                    {id === 'middle' && (
                      <>
                        <rect x="2" y="7.2" width="12" height="1.6" rx="0.4" />
                        <rect x="4" y="3" width="3" height="10" rx="0.6" />
                        <rect x="9" y="4.8" width="3" height="6.4" rx="0.6" />
                      </>
                    )}
                    {id === 'top' && (
                      <>
                        <rect x="2" y="2" width="12" height="1.6" rx="0.4" />
                        <rect x="4" y="5" width="3" height="8.5" rx="0.6" />
                        <rect x="9" y="5" width="3" height="5.5" rx="0.6" />
                      </>
                    )}
                    {id === 'bottom' && (
                      <>
                        <rect x="2" y="12.4" width="12" height="1.6" rx="0.4" />
                        <rect x="4" y="2.5" width="3" height="8.5" rx="0.6" />
                        <rect x="9" y="5.5" width="3" height="5.5" rx="0.6" />
                      </>
                    )}
                  </svg>
                </span>
                <span>{label}</span>
              </button>
              )
            })}
          </div>
        </div>
        )
      })()}

      {/* Instant Fotor-style Hover Tooltip (never clipped by overflow-x-auto) */}
      {hoverTip && !deleteMenuAnchor && !bgMenuAnchor && !opacityAnchor && !shadowAnchor && !alignAnchor && (
        <div
          role="tooltip"
          style={{
            top: hoverTip.y,
            left: Math.min(window.innerWidth - 90, Math.max(70, hoverTip.x)),
          }}
          className="pointer-events-none fixed z-50 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white shadow-lg dark:bg-slate-800 dark:ring-1 dark:ring-slate-700"
        >
          {hoverTip.label}
        </div>
      )}

      {/* Magic Eraser Modal for selected template / collage photo slot */}
      {magicEraserOpen && photo && (
        <MagicEraserModal
          key={`${cellIndex}-${photo.src.slice(0, 32)}`}
          photoSrc={photo.src}
          photoLabel={`Photo #${cellIndex + 1}`}
          onClose={() => setMagicEraserOpen(false)}
          onApply={(result) => {
            setMagicEraserOpen(false)
            updateCell((p) => ({
              ...p,
              src: result.src,
              naturalWidth: result.width,
              naturalHeight: result.height,
            }))
          }}
        />
      )}
    </>
  )
}
