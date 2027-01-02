'use client'

import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Bold,
  Copy,
  Crop,
  FlaskConical,
  FlipHorizontal2,
  Frame,
  ImageOff,
  ImagePlus,
  Italic,
  Layers,
  LayoutGrid,
  LayoutTemplate,
  Maximize,
  Minus,
  Minimize,
  Move,
  Plus,
  RotateCcw,
  RotateCw,
  Search,
  Shapes,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react'
import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import {
  materializeTemplateElements,
  materializeTemplateTexts,
  STATIC_COLLAGE_TEMPLATES,
  type StaticCollageTemplate,
} from '@/lib/collageTemplates'
import {
  createBlankCanvasImage,
  IMAGE_FILE_ACCEPT,
  isSupportedImageFile,
  readFileAsDataUrl,
  SUPPORTED_FORMATS_LABEL,
} from '@/lib/imageFiles'
import {
  COLLAGE_CELL_DRAG_MIME,
  createCollageCellPhoto,
  deleteCollageCellElement,
  deleteCollageCellImage,
  extractTemplateDefaultPhotos,
  getVisibleCollageCellIndices,
  isCollageCellDeleted,
  renderCollageImage,
  setAllPhotosFitMode,
  swapCollagePhotos,
} from '@/lib/imageProcessing/collage'
import { loadHtmlImage } from '@/lib/imageProcessing/transforms'
import { FONT_FAMILIES } from '@/lib/textTemplates'
import { useEditorStore } from '@/store/editorStore'
import { DEFAULT_ADJUSTMENTS, DEFAULT_FILTER, DEFAULT_FRAME } from '@/types/editor'
import type {
  CollageCellPhoto,
  CollageState,
  EditorSnapshot,
  EditorTab,
  OverlayImageObject,
} from '@/types/editor'
import { RangeSlider } from '../ui/RangeSlider'
import { ConfirmDiscardModal } from '../ui/ConfirmDiscardModal'

export type MobileTemplatesDrawerTab = 'browse' | 'edit' | 'tools'

type TemplatesPanelProps = {
  mobileSection?: MobileTemplatesDrawerTab
  onSectionChange?: (section: 'browse' | 'edit') => void
}

const EMPTY_OVERLAYS: OverlayImageObject[] = []

const TEMPLATE_BG_SWATCHES = [
  '#fdf2f5',
  '#ffffff',
  '#0f172a',
  '#fef3c7',
  '#ecfdf5',
  '#eff6ff',
  '#f3e8ff',
]

const QUICK_TOOL_LINKS: Array<{ id: EditorTab; label: string; Icon: typeof Crop }> = [
  { id: 'crop', label: 'Crop', Icon: Crop },
  { id: 'filters', label: 'Effects', Icon: FlaskConical },
  { id: 'frames', label: 'Frames', Icon: Frame },
  { id: 'text', label: 'Text', Icon: Type },
  { id: 'shapes', label: 'Shapes', Icon: Shapes },
  { id: 'collage', label: 'Collage', Icon: LayoutGrid },
]

function TemplateMiniPreview({ tpl }: { tpl: StaticCollageTemplate }) {
  const mainTitle = tpl.texts[0]
  const thumbSrc = tpl.previewImageSrc ?? tpl.backgroundImageSrc
  return (
    <div
      className="relative h-full w-full overflow-hidden rounded-md"
      style={{ backgroundColor: tpl.backgroundColor }}
    >
      {thumbSrc && (
        <img
          src={thumbSrc}
          alt={tpl.label}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      )}
      {tpl.overlayImageSrc && (
        <img
          src={tpl.overlayImageSrc}
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
      )}
      {!tpl.previewImageSrc && mainTitle && (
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
  onSectionChange,
}: TemplatesPanelProps) {
  const image = useEditorStore((s) => s.image)
  const collage = useEditorStore((s) => s.collage)
  const selectedCollageCell = useEditorStore((s) => s.selectedCollageCell)
  const texts = useEditorStore((s) => s.texts)
  const textGraphics = useEditorStore((s) => s.textGraphics)
  const shapes = useEditorStore((s) => s.shapes)
  const textDraft = useEditorStore((s) => s.textDraft)
  const overlayImages = useEditorStore((s) => s.overlayImages) ?? EMPTY_OVERLAYS
  const selectedId = useEditorStore((s) => s.selectedId)
  const templatePhotoEditMode = useEditorStore((s) => s.templatePhotoEditMode)

  const loadImage = useEditorStore((s) => s.loadImage)
  const commitState = useEditorStore((s) => s.commitState)
  const pushHistorySnapshot = useEditorStore((s) => s.pushHistorySnapshot)
  const setCollage = useEditorStore((s) => s.setCollage)
  const setActiveTab = useEditorStore((s) => s.setActiveTab)
  const setSelectedId = useEditorStore((s) => s.setSelectedId)
  const setSelectedCollageCell = useEditorStore((s) => s.setSelectedCollageCell)
  const setCollageZoomEditCell = useEditorStore((s) => s.setCollageZoomEditCell)
  const setCollageLivePreview = useEditorStore((s) => s.setCollageLivePreview)
  const collageLivePreview = useEditorStore((s) => s.collageLivePreview)
  const setTemplateLoading = useEditorStore((s) => s.setTemplateLoading)
  const setTemplatePhotoEditMode = useEditorStore((s) => s.setTemplatePhotoEditMode)
  const addText = useEditorStore((s) => s.addText)
  const updateText = useEditorStore((s) => s.updateText)
  const addOverlayImage = useEditorStore((s) => s.addOverlayImage)
  const updateOverlayImage = useEditorStore((s) => s.updateOverlayImage)
  const moveOverlayImageLayer = useEditorStore((s) => s.moveOverlayImageLayer)
  const deleteSelected = useEditorStore((s) => s.deleteSelected)

  const [searchQuery, setSearchQuery] = useState('')
  const [loadingId, setLoadingId] = useState<string | null>(null)
  const [panelError, setPanelError] = useState<string | null>(null)
  const [showRemoveTemplateConfirm, setShowRemoveTemplateConfirm] = useState(false)
  const [canvasBackgroundColor, setCanvasBackgroundColor] = useState('#ffffff')
  const [swapSourceCell, setSwapSourceCell] = useState<number | null>(null)
  const [draggingCell, setDraggingCell] = useState<number | null>(null)
  const [dragOverCell, setDragOverCell] = useState<number | null>(null)
  const [pendingTemplateSwitch, setPendingTemplateSwitch] = useState<StaticCollageTemplate | null>(null)

  const singleFileInputRef = useRef<HTMLInputElement | null>(null)
  const multiFileInputRef = useRef<HTMLInputElement | null>(null)
  const ownTemplateInputRef = useRef<HTMLInputElement | null>(null)
  const backgroundImageInputRef = useRef<HTMLInputElement | null>(null)
  const overlayImageInputRef = useRef<HTMLInputElement | null>(null)
  const bgImageInputRef = useRef<HTMLInputElement | null>(null)
  const targetCellRef = useRef<number>(0)
  const sliderSnapshotRef = useRef<EditorSnapshot | null>(null)
  const renderSeqRef = useRef(0)
  const bgRafRef = useRef<number | null>(null)
  const pendingBgRef = useRef<CollageState | null>(null)
  const pendingZoomRef = useRef<{ cellIndex: number; photo: CollageCellPhoto } | null>(null)

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return STATIC_COLLAGE_TEMPLATES.filter((tpl) => {
      if (!q) return true
      return (
        tpl.label.toLowerCase().includes(q) ||
        tpl.subtitle.toLowerCase().includes(q) ||
        tpl.category.toLowerCase().includes(q)
      )
    })
  }, [searchQuery])

  const activeStaticTpl = collage?.activeStaticTemplateId
    ? (STATIC_COLLAGE_TEMPLATES.find((t) => t.id === collage.activeStaticTemplateId) ?? null)
    : null

  const selectedOverlay = overlayImages.find((item) => item.id === selectedId) ?? null

  const applyTemplateNow = async (tpl: StaticCollageTemplate) => {
    if (loadingId) return
    setLoadingId(tpl.id)
    setPanelError(null)
    setTemplateLoading(true)
    setTemplatePhotoEditMode(false)
    try {
      const photos = await extractTemplateDefaultPhotos(tpl)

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
      const nextElements = materializeTemplateElements(tpl)
      setSelectedCollageCell(0)
      commitState({
        collage: nextCollage,
        image: rendered,
        texts: nextTexts,
        textGraphics: [],
        shapes: [],
        overlayImages: nextElements,
        ungroupedGroupIds: [],
        adjustments: { ...DEFAULT_ADJUSTMENTS },
        filter: { ...DEFAULT_FILTER },
        frame: { ...DEFAULT_FRAME },
      })
      onSectionChange?.('edit')
    } catch {
      setPanelError(`Could not load “${tpl.label}”. Please try again.`)
      setTemplateLoading(false)
    } finally {
      setLoadingId(null)
    }
  }

  const handleApplyTemplate = async (tpl: StaticCollageTemplate) => {
    if (collage?.activeStaticTemplateId === tpl.id) return
    const hasExistingEdits =
      Boolean(collage) || texts.length > 0 || overlayImages.length > 0
    if (hasExistingEdits) {
      setPendingTemplateSwitch(tpl)
      return
    }
    await applyTemplateNow(tpl)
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
      loadImage(
        {
          src,
          width: Math.max(1, img.naturalWidth || 800),
          height: Math.max(1, img.naturalHeight || 800),
        },
        Boolean(image),
      )
      onSectionChange?.('browse')
    } catch {
      setPanelError('Could not open this template image. Try PNG, JPG, SVG, WEBP, or GIF.')
    }
  }

  const handleAddTemplateText = () => {
    const baseImage = image ?? createBlankCanvasImage(1080, 1080, '#ffffff')
    if (!image) commitState({ image: baseImage })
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

  const handleDuplicateText = (text: (typeof texts)[number]) => {
    if (!image) return
    const maxX = Math.max(0, image.width - text.width)
    const maxY = Math.max(0, image.height - text.fontSize)
    addText({
      ...text,
      id: `text-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      groupId: undefined,
      groupLabel: undefined,
      x: Math.min(maxX, Math.max(0, text.x + 24)),
      y: Math.min(maxY, Math.max(0, text.y + 24)),
      shadow: { ...text.shadow },
    })
  }

  const handleReplaceCanvasBackground = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!isSupportedImageFile(file)) {
      setPanelError(`Unsupported file. Please choose ${SUPPORTED_FORMATS_LABEL}.`)
      return
    }
    try {
      const src = await readFileAsDataUrl(file)
      if (!src) throw new Error('Empty image')
      const loaded = await loadHtmlImage(src)
      const nextImage = {
        src,
        width: Math.max(1, loaded.naturalWidth || 800),
        height: Math.max(1, loaded.naturalHeight || 800),
      }
      const scaleX = nextImage.width / Math.max(1, image?.width ?? nextImage.width)
      const scaleY = nextImage.height / Math.max(1, image?.height ?? nextImage.height)
      commitState({
        image: nextImage,
        texts: texts.map((item) => ({
          ...item,
          x: item.x * scaleX,
          y: item.y * scaleY,
          width: item.width * scaleX,
          fontSize: Math.max(8, Math.round(item.fontSize * scaleY)),
        })),
        textGraphics: textGraphics.map((item) => ({
          ...item,
          x: item.x * scaleX,
          y: item.y * scaleY,
          width: Math.max(20, item.width * scaleX),
          height: Math.max(20, item.height * scaleY),
        })),
        shapes: shapes.map((item) => ({
          ...item,
          x: item.x * scaleX,
          y: item.y * scaleY,
          width: Math.max(10, item.width * scaleX),
          height: Math.max(10, item.height * scaleY),
        })),
        overlayImages: overlayImages.map((item) => ({
          ...item,
          x: item.x * scaleX,
          y: item.y * scaleY,
          width: Math.max(16, item.width * scaleX),
          height: Math.max(16, item.height * scaleY),
        })),
      })
      setCanvasBackgroundColor('#ffffff')
      setPanelError(null)
    } catch {
      setPanelError('Could not replace the background image. Try another image.')
    }
  }

  const handleSetCanvasBackgroundColor = () => {
    if (!image) return
    commitState({
      image: createBlankCanvasImage(image.width, image.height, canvasBackgroundColor),
    })
  }

  const handleAddOverlayFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const rawFiles = e.target.files ? Array.from(e.target.files) : []
    e.target.value = ''
    if (rawFiles.length === 0) return

    const validFiles = rawFiles.filter(isSupportedImageFile)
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

  const handleReplaceFiles = async (files: FileList | File[], startIdx: number, replaceAll = false) => {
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
          return createCollageCellPhoto(src, img.naturalWidth, img.naturalHeight, 'cover')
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

    const latestCollage = useEditorStore.getState().collage ?? collage
    const nextPhotos = { ...latestCollage.photos }
    const total = activeStaticTpl.cells.length
    const visibleIndices = getVisibleCollageCellIndices(latestCollage, total)
    if (visibleIndices.length === 0) return
    if (replaceAll) {
      valid.forEach((p, idx) => {
        if (idx < visibleIndices.length) nextPhotos[visibleIndices[idx]] = p
      })
    } else {
      const startPos = Math.max(0, visibleIndices.indexOf(startIdx))
      valid.forEach((p, idx) => {
        nextPhotos[visibleIndices[(startPos + idx) % visibleIndices.length]] = p
      })
    }

    const nextCollage = { ...latestCollage, photos: nextPhotos }
    const rendered = await renderCollageImage(nextCollage)
    setSelectedCollageCell(startIdx)
    setCollage(nextCollage, rendered, true)
  }

  const updateTemplateBgColor = (hex: string, recordHistory = true, preview = false) => {
    if (!collage) return
    const nextCollage: CollageState = {
      ...collage,
      borderColor: hex,
      backgroundImageSrc: undefined,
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
    const seq = ++renderSeqRef.current
    void renderCollageImage(nextCollage).then((rendered) => {
      if (seq !== renderSeqRef.current) return
      setCollage(nextCollage, rendered, recordHistory)
    })
  }

  const handleTemplateBgImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!collage || !file || !isSupportedImageFile(file)) return
    try {
      const src = await readFileAsDataUrl(file)
      if (!src) return
      const nextCollage: CollageState = {
        ...collage,
        backgroundImageSrc: src,
        backgroundImageFit: 'contain',
      }
      const seq = ++renderSeqRef.current
      void renderCollageImage(nextCollage).then((rendered) => {
        if (seq !== renderSeqRef.current) return
        setCollage(nextCollage, rendered, true)
      })
    } catch {
      setPanelError('Could not load background image. Try another file format.')
    }
  }

  const handleRemoveTemplateBgImage = () => {
    if (!collage || !collage.backgroundImageSrc) return
    const nextCollage: CollageState = { ...collage, backgroundImageSrc: undefined }
    const seq = ++renderSeqRef.current
    void renderCollageImage(nextCollage).then((rendered) => {
      if (seq !== renderSeqRef.current) return
      setCollage(nextCollage, rendered, true)
    })
  }

  const handleDeleteTemplateCellImage = (cellIndex: number) => {
    if (!collage || !collage.photos[cellIndex]) return
    const nextCollage = deleteCollageCellImage(collage, cellIndex)
    const seq = ++renderSeqRef.current
    void renderCollageImage(nextCollage).then((rendered) => {
      if (seq !== renderSeqRef.current) return
      setCollage(nextCollage, rendered, true)
    })
  }

  const handleDeleteTemplateCellElement = (cellIndex: number) => {
    if (!collage) return
    const nextCollage = deleteCollageCellElement(collage, cellIndex)
    setSelectedCollageCell(null)
    const seq = ++renderSeqRef.current
    void renderCollageImage(nextCollage).then((rendered) => {
      if (seq !== renderSeqRef.current) return
      setCollage(nextCollage, rendered, true)
    })
  }

  const updateTemplateCellPhoto = (
    cellIndex: number,
    updater: (prev: CollageCellPhoto) => CollageCellPhoto,
    recordHistory = true,
  ) => {
    if (!collage || !collage.photos[cellIndex]) return
    const nextCollage = {
      ...collage,
      photos: {
        ...collage.photos,
        [cellIndex]: updater(collage.photos[cellIndex]),
      },
    }
    const seq = ++renderSeqRef.current
    void renderCollageImage(nextCollage).then((rendered) => {
      if (seq !== renderSeqRef.current) return
      setCollage(nextCollage, rendered, recordHistory)
      requestAnimationFrame(() => {
        if (seq === renderSeqRef.current) setCollageLivePreview(null)
      })
    })
  }

  const endZoomSlider = () => {
    const draft = pendingZoomRef.current
    pendingZoomRef.current = null
    if (draft && collage) {
      const nextCollage = {
        ...collage,
        photos: {
          ...collage.photos,
          [draft.cellIndex]: draft.photo,
        },
      }
      if (sliderSnapshotRef.current) {
        pushHistorySnapshot(sliderSnapshotRef.current)
        sliderSnapshotRef.current = null
      }
      const seq = ++renderSeqRef.current
      void renderCollageImage(nextCollage).then((rendered) => {
        if (seq !== renderSeqRef.current) return
        setCollage(nextCollage, rendered, false)
        requestAnimationFrame(() => {
          if (seq === renderSeqRef.current) setCollageLivePreview(null)
        })
      })
      return
    }
    endSliderSnapshot()
  }

  const handleTemplateSlotClick = (idx: number) => {
    if (!collage) return
    if (swapSourceCell !== null) {
      if (swapSourceCell !== idx) {
        const nextPhotos = swapCollagePhotos(collage.photos, swapSourceCell, idx)
        const nextCollage = { ...collage, photos: nextPhotos }
        void renderCollageImage(nextCollage).then((rendered) => {
          setSelectedCollageCell(idx)
          setCollage(nextCollage, rendered, true)
        })
      }
      setSwapSourceCell(null)
      return
    }
    setSelectedCollageCell(idx)
    if (!collage.photos[idx]) {
      targetCellRef.current = idx
      singleFileInputRef.current?.click()
    }
  }

  const handleTemplateSlotDragStart = (e: DragEvent<HTMLButtonElement>, idx: number) => {
    if (!templatePhotoEditMode || !collage?.photos[idx]) {
      e.preventDefault()
      return
    }
    setDraggingCell(idx)
    setSwapSourceCell(null)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData(COLLAGE_CELL_DRAG_MIME, String(idx))
  }

  const handleTemplateSlotDragOver = (e: DragEvent<HTMLButtonElement>, idx: number) => {
    e.preventDefault()
    e.stopPropagation()
    const isInternal = Array.from(e.dataTransfer.types).includes(COLLAGE_CELL_DRAG_MIME)
    e.dataTransfer.dropEffect = isInternal ? 'move' : 'copy'
    if (dragOverCell !== idx) setDragOverCell(idx)
  }

  const handleTemplateSlotDrop = (e: DragEvent<HTMLButtonElement>, targetIdx: number) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOverCell(null)
    const sourceRaw = e.dataTransfer.getData(COLLAGE_CELL_DRAG_MIME)
    setDraggingCell(null)

    if (sourceRaw !== '' && collage) {
      const sourceIdx = Number(sourceRaw)
      if (Number.isInteger(sourceIdx) && sourceIdx >= 0 && sourceIdx !== targetIdx) {
        const nextPhotos = swapCollagePhotos(collage.photos, sourceIdx, targetIdx)
        const nextCollage = { ...collage, photos: nextPhotos }
        void renderCollageImage(nextCollage).then((rendered) => {
          setSelectedCollageCell(targetIdx)
          setCollage(nextCollage, rendered, true)
        })
      }
      return
    }

    if (e.dataTransfer.files?.length) {
      void handleReplaceFiles(e.dataTransfer.files, targetIdx, false)
    }
  }

  const visibleTemplateCells =
    activeStaticTpl && collage
      ? getVisibleCollageCellIndices(collage, activeStaticTpl.cells.length)
      : []
  const activeTemplateCell =
    activeStaticTpl &&
    collage &&
    selectedCollageCell !== null &&
    selectedCollageCell < activeStaticTpl.cells.length &&
    !isCollageCellDeleted(collage, selectedCollageCell)
      ? selectedCollageCell
      : visibleTemplateCells.length > 0
        ? visibleTemplateCells[0]
        : null
  const activeTemplatePhoto =
    collage && activeTemplateCell !== null ? (collage.photos[activeTemplateCell] ?? null) : null
  const hasAnyTemplateContain = collage
    ? Object.values(collage.photos).some((p) => p.fitMode === 'contain')
    : false

  const startSliderSnapshot = () => {
    const s = useEditorStore.getState()
    sliderSnapshotRef.current = {
      image: s.image,
      collage: s.collage,
      texts: s.texts,
      textGraphics: s.textGraphics,
      shapes: s.shapes,
      overlayImages: s.overlayImages ?? [],
      ungroupedGroupIds: s.ungroupedGroupIds,
      adjustments: { ...s.adjustments },
      filter: { ...s.filter },
      frame: { ...s.frame },
    }
  }
  const endSliderSnapshot = () => {
    if (sliderSnapshotRef.current) {
      pushHistorySnapshot(sliderSnapshotRef.current)
      sliderSnapshotRef.current = null
    }
  }

  const hasEditableContent = Boolean(activeStaticTpl && collage) || texts.length > 0 || Boolean(image)

  const removeAppliedTemplate = () => {
    setShowRemoveTemplateConfirm(false)
    setTemplatePhotoEditMode(false)
    setSwapSourceCell(null)
    setSelectedCollageCell(null)
    setCollageZoomEditCell(null)
    setSelectedId(null)
    setActiveTab('templates')
    commitState({
      image: null,
      collage: null,
      texts: [],
      textGraphics: [],
      shapes: [],
      overlayImages: [],
      ungroupedGroupIds: [],
      adjustments: { ...DEFAULT_ADJUSTMENTS },
      filter: { ...DEFAULT_FILTER },
      frame: { ...DEFAULT_FRAME },
    })
    onSectionChange?.('edit')
  }

  return (
    <div className="flex flex-col gap-3.5">
      <input
        ref={singleFileInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          const rawFiles = e.target.files ? Array.from(e.target.files) : []
          e.target.value = ''
          if (rawFiles.length > 0) {
            void handleReplaceFiles(rawFiles, targetCellRef.current, false)
          }
        }}
        className="hidden"
      />
      <input
        ref={multiFileInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        multiple
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          const rawFiles = e.target.files ? Array.from(e.target.files) : []
          e.target.value = ''
          if (rawFiles.length > 0) {
            void handleReplaceFiles(rawFiles, 0, true)
          }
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
        ref={backgroundImageInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        onChange={(e) => void handleReplaceCanvasBackground(e)}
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
      <input
        ref={bgImageInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        onChange={(e) => void handleTemplateBgImageUpload(e)}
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

      {/* BROWSE SECTION: Upload Own Template, Search, Categories, Curated Grid */}
      <div
        className={`${
          !image && mobileSection !== 'browse'
            ? 'hidden'
            : mobileSection === 'browse'
              ? 'flex'
              : 'hidden md:flex'
        } flex-col gap-3`}
      >
        <div className="hidden md:flex md:flex-col md:items-stretch md:gap-2.5">
          <button
            type="button"
            onClick={() => ownTemplateInputRef.current?.click()}
            className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-2.5 py-2 text-[11px] font-semibold text-white shadow-xs transition hover:bg-teal-700"
          >
            <Upload className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Upload Template</span>
          </button>

          {/* Search Templates */}
          <div className="relative min-w-0 flex-1">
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
        </div>

        <div className="hidden items-center justify-between md:flex">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Templates ({filteredTemplates.length})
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
          <div className="columns-2 gap-2.5 space-y-2.5">
            {filteredTemplates.map((tpl) => {
              const isActive = collage?.activeStaticTemplateId === tpl.id
              const isLoading = loadingId === tpl.id
              return (
                <button
                  key={tpl.id}
                  type="button"
                  disabled={Boolean(loadingId)}
                  aria-label={tpl.label}
                  title={tpl.label}
                  onClick={() => void handleApplyTemplate(tpl)}
                  className={`group relative block w-full break-inside-avoid cursor-pointer overflow-hidden rounded-lg border transition ${
                    isActive
                      ? 'border-teal-500 ring-2 ring-teal-500/40'
                      : 'border-slate-200 bg-white hover:border-teal-400 hover:shadow-md dark:border-slate-700 dark:bg-slate-800/80'
                  }`}
                >
                  <div
                    className="relative w-full overflow-hidden"
                    style={{ aspectRatio: String(tpl.aspectRatio) }}
                  >
                    <TemplateMiniPreview tpl={tpl} />
                    {isLoading && (
                      <span className="absolute inset-0 flex items-center justify-center bg-slate-950/45 text-white">
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      </span>
                    )}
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
          <div className="flex min-h-52 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-8 text-center dark:border-slate-700 dark:bg-slate-900/40">
            <LayoutTemplate className="h-7 w-7 text-teal-600 dark:text-teal-400" />
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">New blank template</h3>
            <p className="max-w-xs text-xs text-slate-500 dark:text-slate-400">
              Start with an empty canvas, then upload a photo or choose a template.
            </p>
            <button
              type="button"
              onClick={() => ownTemplateInputRef.current?.click()}
              className="mt-1 flex cursor-pointer items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-700"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload Photo
            </button>
            <button
              type="button"
              onClick={handleAddTemplateText}
              className="mt-1 flex cursor-pointer items-center gap-1.5 rounded-lg border border-teal-200 bg-white px-3 py-2 text-xs font-semibold text-teal-700 transition hover:bg-teal-50 dark:border-teal-700/50 dark:bg-slate-800 dark:text-teal-300"
            >
              <Type className="h-3.5 w-3.5" />
              Start Text-Only
            </button>
            <button
              type="button"
              onClick={() => onSectionChange?.('browse')}
              className="cursor-pointer text-xs font-semibold text-teal-700 hover:underline dark:text-teal-300"
            >
              Browse Templates
            </button>
          </div>
        )}

        {activeStaticTpl && collage && (
          <div className="flex flex-col gap-2.5 rounded-xl border border-teal-200/80 bg-teal-50/50 p-2.5 dark:border-teal-500/30 dark:bg-teal-950/20">
            <div className="flex items-center justify-between gap-1.5">
              <span className="truncate text-[11px] font-bold text-teal-800 dark:text-teal-300">
                {activeStaticTpl.label} Photos
              </span>
              <div className="flex shrink-0 items-center gap-1">
                {Object.keys(collage.photos).length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextMode = hasAnyTemplateContain ? 'cover' : 'contain'
                      const nextPhotos = setAllPhotosFitMode(collage.photos, nextMode)
                      const nextCollage = { ...collage, photos: nextPhotos }
                      void renderCollageImage(nextCollage).then((rendered) => {
                        setCollage(nextCollage, rendered, true)
                      })
                    }}
                    title={
                      hasAnyTemplateContain
                        ? 'Fill every shape edge-to-edge (cover)'
                        : 'Fit entire photo inside every shape (contain)'
                    }
                    className="cursor-pointer rounded-md border border-teal-200 bg-white px-1.5 py-1 text-[10px] font-semibold text-teal-700 transition hover:bg-teal-50 dark:border-teal-700/50 dark:bg-slate-800 dark:text-teal-300"
                  >
                    {hasAnyTemplateContain ? 'Fill All' : 'Fit All'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowRemoveTemplateConfirm(true)}
                  aria-label="Remove template from canvas"
                  title="Remove template from canvas"
                  className="flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-rose-200 bg-white px-1.5 py-1 text-[10px] font-semibold text-rose-700 transition hover:bg-rose-50 dark:border-rose-800/60 dark:bg-slate-800 dark:text-rose-300 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-3 w-3" />
                  Remove
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextMode = !templatePhotoEditMode
                    if (!nextMode) setSwapSourceCell(null)
                    setTemplatePhotoEditMode(nextMode)
                  }}
                  aria-pressed={templatePhotoEditMode}
                  title={templatePhotoEditMode ? 'Lock photo movement' : 'Unlock photo and slot movement'}
                  className={`flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold shadow-2xs transition ${
                    templatePhotoEditMode
                      ? 'bg-teal-600 text-white hover:bg-teal-700'
                      : 'bg-white text-teal-700 ring-1 ring-teal-200 hover:bg-teal-50 dark:bg-slate-800 dark:text-teal-300 dark:ring-teal-700/50'
                  }`}
                >
                  <Move className="h-3 w-3" />
                  <span>{templatePhotoEditMode ? 'Lock Movement' : 'Unlock & Move'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-1.5 rounded-lg border border-teal-200/70 bg-white/80 p-2 dark:border-teal-500/20 dark:bg-slate-900/50">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Background
                </span>
                {collage.backgroundImageSrc ? (
                  <button
                    type="button"
                    onClick={handleRemoveTemplateBgImage}
                    className="cursor-pointer text-[10px] font-semibold text-rose-600 hover:underline dark:text-rose-400"
                  >
                    Remove image
                  </button>
                ) : (
                  collage.borderColor.toLowerCase() !== activeStaticTpl.backgroundColor.toLowerCase() && (
                    <button
                      type="button"
                      onClick={() => updateTemplateBgColor(activeStaticTpl.backgroundColor, true, false)}
                      className="cursor-pointer text-[10px] font-semibold text-teal-600 hover:underline dark:text-teal-400"
                    >
                      Reset
                    </button>
                  )
                )}
              </div>
              <div className="flex items-center justify-between gap-1">
                <div className="flex flex-wrap items-center gap-1">
                  {Array.from(new Set([activeStaticTpl.backgroundColor, ...TEMPLATE_BG_SWATCHES])).slice(0, 7).map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      title={hex}
                      aria-label={`Set template background color ${hex}`}
                      onClick={() => updateTemplateBgColor(hex, true, false)}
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
                  aria-label="Custom template background color"
                  onChange={(e) => updateTemplateBgColor(e.target.value, false, true)}
                  onBlur={(e) => updateTemplateBgColor(e.target.value, true, false)}
                  className="h-6 w-7 shrink-0 cursor-pointer rounded border border-slate-300 bg-transparent p-0 dark:border-slate-600"
                />
              </div>
              <div className="flex items-center gap-1.5 pt-0.5">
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

            {swapSourceCell !== null ? (
              <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300">
                <span>Tap a slot to swap with #{swapSourceCell + 1}</span>
                <button
                  type="button"
                  onClick={() => setSwapSourceCell(null)}
                  className="cursor-pointer text-[10px] font-bold underline"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <p className="-mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                Drag slots to swap • Drop file to fit • Adjust & zoom below
              </p>
            )}

            <div className="grid grid-cols-5 gap-1.5">
              {visibleTemplateCells.map((idx) => {
                const photo = collage.photos[idx]
                const isSelected = activeTemplateCell === idx
                const isSwapOrigin = swapSourceCell === idx
                const isDragging = draggingCell === idx
                const isDropTarget = dragOverCell === idx && draggingCell !== idx
                return (
                  <button
                    key={idx}
                    type="button"
                    draggable={templatePhotoEditMode && Boolean(photo)}
                    onDragStart={(e) => handleTemplateSlotDragStart(e, idx)}
                    onDragEnd={() => {
                      setDraggingCell(null)
                      setDragOverCell(null)
                    }}
                    onDragOver={(e) => handleTemplateSlotDragOver(e, idx)}
                    onDragLeave={() => setDragOverCell((prev) => (prev === idx ? null : prev))}
                    onDrop={(e) => handleTemplateSlotDrop(e, idx)}
                    onClick={() => handleTemplateSlotClick(idx)}
                    title={
                      photo
                        ? `Slot ${idx + 1} — drag to swap or drop a file to replace`
                        : `Slot ${idx + 1} — click or drop a photo`
                    }
                    className={`group relative aspect-square cursor-pointer overflow-hidden rounded-md border transition ${
                      isDropTarget
                        ? 'scale-105 border-teal-500 ring-2 ring-teal-500'
                        : isDragging
                          ? 'border-teal-400 opacity-50'
                          : isSwapOrigin
                            ? 'border-amber-500 ring-2 ring-amber-400/70'
                            : isSelected
                              ? 'border-teal-500 ring-2 ring-teal-500/40'
                              : 'border-slate-200 bg-white hover:border-teal-500 dark:border-slate-700 dark:bg-slate-800'
                    }`}
                  >
                    {photo ? (
                      <img
                        src={photo.src}
                        alt={`Slot ${idx + 1}`}
                        draggable={false}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Upload className="m-auto h-3.5 w-3.5 text-slate-400" />
                    )}
                    <span className="pointer-events-none absolute bottom-0.5 left-0.5 rounded bg-slate-950/65 px-1 text-[8px] font-bold text-white">
                      {idx + 1}
                    </span>
                  </button>
                )
              })}
            </div>

            {activeTemplateCell !== null && (
              <div className="flex flex-col gap-2 border-t border-teal-200/70 pt-2 dark:border-teal-500/20">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                    Slot {activeTemplateCell + 1}
                  </span>
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        targetCellRef.current = activeTemplateCell
                        singleFileInputRef.current?.click()
                      }}
                      className="flex h-6 cursor-pointer items-center gap-1 rounded border border-slate-200 bg-white px-2 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <Upload className="h-3 w-3" />
                      <span>{activeTemplatePhoto ? 'Replace' : 'Upload'}</span>
                    </button>
                    {activeTemplatePhoto && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            updateTemplateCellPhoto(
                              activeTemplateCell,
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
                            activeTemplatePhoto.fitMode === 'contain'
                              ? 'Fill shape (cover)'
                              : 'Fit full photo (contain)'
                          }
                          className="flex h-6 cursor-pointer items-center gap-1 rounded border border-slate-200 bg-white px-1.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          {activeTemplatePhoto.fitMode === 'contain' ? (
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
                            updateTemplateCellPhoto(
                              activeTemplateCell,
                              (p) => ({ ...p, rotation: (p.rotation + 90) % 360 }),
                              true,
                            )
                          }
                          title="Rotate 90°"
                          aria-label="Rotate template photo 90 degrees"
                          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <RotateCw className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateTemplateCellPhoto(
                              activeTemplateCell,
                              (p) => ({ ...p, flipX: !p.flipX }),
                              true,
                            )
                          }
                          title="Flip horizontal"
                          aria-label="Flip template photo horizontal"
                          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <FlipHorizontal2 className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateTemplateCellPhoto(
                              activeTemplateCell,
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
                          aria-label="Reset template photo"
                          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <RotateCcw className="h-3 w-3" />
                        </button>
                        {templatePhotoEditMode && visibleTemplateCells.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setSwapSourceCell((prev) =>
                                prev === activeTemplateCell ? null : activeTemplateCell,
                              )
                            }
                            title="Swap with another slot (or drag to swap)"
                            aria-label="Swap template photo"
                            className={`flex h-6 w-6 cursor-pointer items-center justify-center rounded border transition ${
                              swapSourceCell === activeTemplateCell
                                ? 'border-amber-500 bg-amber-50 text-amber-600'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                            }`}
                          >
                            <ArrowLeftRight className="h-3 w-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteTemplateCellImage(activeTemplateCell)}
                          title="Delete image (keep frame)"
                          aria-label="Delete template slot image"
                          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        >
                          <ImageOff className="h-3 w-3" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteTemplateCellElement(activeTemplateCell)}
                      title="Delete element"
                      aria-label="Delete template slot element"
                      className="flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                {activeTemplatePhoto && (
                  <RangeSlider
                    id="template-cell-zoom"
                    label="Photo Zoom"
                    min={activeTemplatePhoto.fitMode === 'contain' ? 50 : 100}
                    max={400}
                    value={Math.round(
                      (collageLivePreview?.cellIndex === activeTemplateCell
                        ? collageLivePreview.photo.scale
                        : activeTemplatePhoto.scale) * 100,
                    )}
                    defaultValue={100}
                    unit="%"
                    onInteractionStart={startSliderSnapshot}
                    onInteractionEnd={endZoomSlider}
                    onChange={(val) => {
                      const nextPhoto: CollageCellPhoto = {
                        ...activeTemplatePhoto,
                        scale: val / 100,
                      }
                      pendingZoomRef.current = {
                        cellIndex: activeTemplateCell,
                        photo: nextPhoto,
                      }
                      setCollageLivePreview({
                        cellIndex: activeTemplateCell,
                        photo: nextPhoto,
                      })
                    }}
                    onReset={() => {
                      pendingZoomRef.current = null
                      setCollageLivePreview(null)
                      updateTemplateCellPhoto(
                        activeTemplateCell,
                        (p) => ({ ...p, scale: 1, offsetX: 0, offsetY: 0 }),
                        true,
                      )
                    }}
                  />
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => multiFileInputRef.current?.click()}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-teal-700"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span>Replace All Photos</span>
            </button>
            <button
              type="button"
              onClick={() => overlayImageInputRef.current?.click()}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-teal-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-teal-700 transition hover:bg-teal-50 dark:border-teal-800 dark:bg-slate-900 dark:text-teal-300 dark:hover:bg-teal-950/40"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span>Add Image</span>
            </button>
          </div>
        )}

        {image && !collage && !activeStaticTpl && (
          <section className="flex flex-col gap-2 rounded-xl border border-slate-200/90 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-900/50">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                Canvas Background
              </span>
              <button
                type="button"
                onClick={() => backgroundImageInputRef.current?.click()}
                className="cursor-pointer rounded-md border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Replace Image
              </button>
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="template-canvas-bg-color" className="flex-1 text-[10px] text-slate-500 dark:text-slate-400">
                Set a solid background color
              </label>
              <input
                id="template-canvas-bg-color"
                type="color"
                value={canvasBackgroundColor}
                aria-label="Canvas background color"
                onChange={(e) => setCanvasBackgroundColor(e.target.value)}
                className="h-7 w-8 cursor-pointer rounded border border-slate-300 bg-transparent p-0 dark:border-slate-600"
              />
              <button
                type="button"
                onClick={handleSetCanvasBackgroundColor}
                className="cursor-pointer rounded-md bg-teal-600 px-2 py-1.5 text-[10px] font-semibold text-white transition hover:bg-teal-700"
              >
                Set Color
              </button>
            </div>
          </section>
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
                          title="Duplicate text"
                          aria-label={`Duplicate text ${idx + 1}`}
                          onClick={(e) => {
                            e.stopPropagation()
                            handleDuplicateText(t)
                          }}
                          className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-500 hover:bg-teal-50 hover:text-teal-700 dark:text-slate-400 dark:hover:bg-teal-950/50 dark:hover:text-teal-300"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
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
          <div className="grid grid-cols-3 gap-1.5">
            {QUICK_TOOL_LINKS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className="flex touch-manipulation cursor-pointer items-center justify-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-2 text-[11px] font-semibold text-slate-700 transition hover:border-teal-400 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-500 dark:hover:text-teal-300"
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-[11px] text-slate-400">
            Select a template or upload an image to apply Filters, Adjust, Crop, Frames, Text, and Shapes.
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

      <ConfirmDiscardModal
        open={Boolean(pendingTemplateSwitch)}
        title="Discard current edits?"
        message={
          pendingTemplateSwitch
            ? `Switching to “${pendingTemplateSwitch.label}” will discard your current edits. Are you sure you want to continue?`
            : ''
        }
        confirmLabel="Discard & Switch"
        cancelLabel="Cancel"
        onCancel={() => setPendingTemplateSwitch(null)}
        onConfirm={() => {
          const target = pendingTemplateSwitch
          setPendingTemplateSwitch(null)
          if (target) void applyTemplateNow(target)
        }}
      />
      <ConfirmDiscardModal
        open={showRemoveTemplateConfirm}
        title="Remove template from canvas?"
        message="This clears the current template and its edits from the canvas. You can undo this action."
        confirmLabel="Remove template"
        cancelLabel="Keep template"
        onCancel={() => setShowRemoveTemplateConfirm(false)}
        onConfirm={removeAppliedTemplate}
      />
    </div>
  )
}
