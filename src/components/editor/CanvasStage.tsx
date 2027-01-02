'use client'

import { Eye, Maximize2, Minus, Plus } from 'lucide-react'
import { BackgroundEditToolbar } from './BackgroundEditToolbar'
import { BackgroundReplaceOverlay } from './BackgroundReplaceOverlay'
import { CellZoomEditOverlay } from './CellZoomEditOverlay'
import {
  buildSvgImageAttrs,
  CollageCanvasOverlay,
  CollageEmptySlotsOverlay,
  CollageLiveCellPreview,
} from './CollageCanvasOverlay'
import { BlurCanvasOverlay } from './BlurCanvasOverlay'
import { CutoutCanvasOverlay } from './CutoutCanvasOverlay'
import { EmptyUploadStage } from './EmptyUploadStage'
import { ImageEditToolbar } from './ImageEditToolbar'
import {
  OverlayElementFloatingPill,
  OverlayElementToolbar,
} from './OverlayElementToolbar'
import { TemplatePhotoReplaceOverlay } from './TemplatePhotoReplaceOverlay'
import { TextToolbar } from './TextToolbar'
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import {
  cache,
  Canvas as FabricCanvas,
  FabricImage,
  FabricText,
  filters,
  Group,
  Point,
  Rect,
  Shadow,
  Textbox,
  util,
  type FabricObject,
} from 'fabric'
import { ensureFontLoaded } from '@/lib/fontLoader'
import { buildCurvedTextPath, getGlitchOffsets } from '@/lib/textEffects'
import {
  computeCenteredCropRegion,
  getCropShapeSvgPath,
  isRectangularCropShape,
} from '@/lib/cropShapes'
import { hasPendingAdjustments } from '@/lib/imageProcessing/adjustments'
import { IMAGE_FILE_ACCEPT, isSupportedImageFile, readFileAsDataUrl } from '@/lib/imageFiles'
import {
  COLLAGE_CELL_DRAG_MIME,
  computeCellCoverDrawMetrics,
  createCollageCellPhoto,
  isCollageCellDeleted,
  isCollageCellLocked,
  renderCollageImage,
  resolveCollageCellGeometry,
  resolveTemplateDefinition,
  swapCollagePhotos,
} from '@/lib/imageProcessing/collage'
import { applyMosaicWithMask, generateMosaicCanvas } from '@/lib/imageProcessing/mosaic'
import { loadHtmlImage } from '@/lib/imageProcessing/transforms'
import {
  createFotorGroupControls,
  createFotorObjectControls,
  createFotorTextboxControls,
} from '@/lib/fabricControls'
import { createFabricShape } from '@/lib/shapes'
import { useEditorStore } from '@/store/editorStore'
import type {
  CollageCellPhoto,
  CropRegion,
  OverlayImageObject,
  ShapeObject,
  TextGraphicObject,
  TextObject,
} from '@/types/editor'

type TaggedObject = FabricObject & {
  data?: {
    kind: 'text' | 'textGraphic' | 'textGroup' | 'shape' | 'overlayImage' | 'crop'
    id?: string
  }
}

type CanvasLayout = {
  scale: number
  displayWidth: number
  displayHeight: number
  left: number
  top: number
  canvasWidth: number
  canvasHeight: number
}

function computeLayout(
  imgWidth: number,
  imgHeight: number,
  viewportW: number,
  viewportH: number,
  zoom: number | 'fit',
): CanvasLayout {
  const padding = viewportW < 640 ? 24 : 64
  const availW = Math.max(120, viewportW - padding)
  const availH = Math.max(120, viewportH - padding)
  const fitScale = Math.min(availW / imgWidth, availH / imgHeight, 1)
  const scale = zoom === 'fit' ? fitScale : zoom
  const displayWidth = imgWidth * scale
  const displayHeight = imgHeight * scale
  const canvasWidth = Math.max(viewportW, Math.ceil(displayWidth + padding))
  const canvasHeight = Math.max(viewportH, Math.ceil(displayHeight + padding))
  const left = (canvasWidth - displayWidth) / 2
  const top = (canvasHeight - displayHeight) / 2
  return { scale, displayWidth, displayHeight, left, top, canvasWidth, canvasHeight }
}

type CanvasStageProps = {
  fabricRef: React.MutableRefObject<FabricCanvas | null>
  previewSrc: string | null
  loadingSampleSrc: string | null
  onUploadClick: () => void
  onDropFile: (file: File) => void
  onSelectSample: (src: string) => void
}

export function CanvasStage({
  fabricRef,
  previewSrc,
  loadingSampleSrc,
  onUploadClick,
  onDropFile,
  onSelectSample,
}: CanvasStageProps) {
  const image = useEditorStore((s) => s.image)
  const collage = useEditorStore((s) => s.collage)
  const activeTab = useEditorStore((s) => s.activeTab)
  const texts = useEditorStore((s) => s.texts)
  const textGraphics = useEditorStore((s) => s.textGraphics)
  const shapes = useEditorStore((s) => s.shapes)
  const rawOverlayImages = useEditorStore((s) => s.overlayImages)
  const overlayImages = useMemo(() => rawOverlayImages ?? [], [rawOverlayImages])
  const templatePhotoEditMode = useEditorStore((s) => s.templatePhotoEditMode)
  const ungroupedGroupIds = useEditorStore((s) => s.ungroupedGroupIds)
  const adjustments = useEditorStore((s) => s.adjustments)
  const filter = useEditorStore((s) => s.filter)
  const frame = useEditorStore((s) => s.frame)
  const selectedId = useEditorStore((s) => s.selectedId)
  const isCropping = useEditorStore((s) => s.isCropping)
  const cropShape = useEditorStore((s) => s.cropShape)
  const cropAspect = useEditorStore((s) => s.cropAspect)
  const cropCornerRadius = useEditorStore((s) => s.cropCornerRadius)
  const cropRegion = useEditorStore((s) => s.cropRegion)
  const cropTargetSize = useEditorStore((s) => s.cropTargetSize)
  const cropResetTick = useEditorStore((s) => s.cropResetTick)
  const zoom = useEditorStore((s) => s.zoom)
  const isComparing = useEditorStore((s) => s.isComparing)
  const isTemplateLoading = useEditorStore((s) => s.isTemplateLoading)

  const isMosaicMode = useEditorStore((s) => s.isMosaicMode)
  const isCutoutMode = useEditorStore((s) => s.isCutoutMode)
  const isBlurMode = useEditorStore((s) => s.isBlurMode)
  const collageLivePreview = useEditorStore((s) => s.collageLivePreview)
  const mosaicPattern = useEditorStore((s) => s.mosaicPattern)
  const mosaicIntensity = useEditorStore((s) => s.mosaicIntensity)
  const mosaicBrushMode = useEditorStore((s) => s.mosaicBrushMode)
  const mosaicBrushSize = useEditorStore((s) => s.mosaicBrushSize)
  const mosaicApplyTick = useEditorStore((s) => s.mosaicApplyTick)
  const mosaicResetTick = useEditorStore((s) => s.mosaicResetTick)

  const setActiveTab = useEditorStore((s) => s.setActiveTab)
  const setSelectedId = useEditorStore((s) => s.setSelectedId)
  const setCropRegion = useEditorStore((s) => s.setCropRegion)
  const setZoom = useEditorStore((s) => s.setZoom)
  const setIsComparing = useEditorStore((s) => s.setIsComparing)
  const setTemplateLoading = useEditorStore((s) => s.setTemplateLoading)
  const setIsMosaicMode = useEditorStore((s) => s.setIsMosaicMode)
  const setMosaicHasStrokes = useEditorStore((s) => s.setMosaicHasStrokes)
  const commitState = useEditorStore((s) => s.commitState)
  const updateText = useEditorStore((s) => s.updateText)
  const updateTextGraphic = useEditorStore((s) => s.updateTextGraphic)
  const updateTextGroup = useEditorStore((s) => s.updateTextGroup)
  const updateShape = useEditorStore((s) => s.updateShape)
  const updateOverlayImage = useEditorStore((s) => s.updateOverlayImage)
  const setTemplatePhotoEditMode = useEditorStore((s) => s.setTemplatePhotoEditMode)
  const selectedCollageCell = useEditorStore((s) => s.selectedCollageCell)
  const selectedBackground = useEditorStore((s) => s.selectedBackground)
  const collageZoomEditCell = useEditorStore((s) => s.collageZoomEditCell)
  const setSelectedCollageCell = useEditorStore((s) => s.setSelectedCollageCell)
  const setSelectedBackground = useEditorStore((s) => s.setSelectedBackground)
  const setCollageZoomEditCell = useEditorStore((s) => s.setCollageZoomEditCell)
  const setCollageLivePreview = useEditorStore((s) => s.setCollageLivePreview)
  const setCollage = useEditorStore((s) => s.setCollage)

  const [viewportSize, setViewportSize] = useState({ width: 360, height: 400 })
  const [isDraggingFile, setIsDraggingFile] = useState(false)
  const [overlaySize, setOverlaySize] = useState({ width: 360, height: 400 })
  const [imageBox, setImageBox] = useState({ left: 0, top: 0, width: 0, height: 0 })
  const [hoveredTemplateCell, setHoveredTemplateCell] = useState<number | null>(null)
  const [dragTargetTemplateCell, setDragTargetTemplateCell] = useState<number | null>(null)
  const [dragTemplateLabel, setDragTemplateLabel] = useState<string>('Drop photo to fit')
  const [templateSwapGhostSrc, setTemplateSwapGhostSrc] = useState<string | null>(null)
  const [mosaicCursor, setMosaicCursor] = useState<{ x: number; y: number; visible: boolean }>({
    x: 0,
    y: 0,
    visible: false,
  })
  const [mosaicApplying, setMosaicApplying] = useState(false)
  const [mosaicError, setMosaicError] = useState<string | null>(null)

  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasElRef = useRef<HTMLCanvasElement | null>(null)
  const mosaicOverlayRef = useRef<HTMLCanvasElement | null>(null)
  const mosaicMaskCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const mosaicPatternCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const mosaicDrawingRef = useRef(false)
  const mosaicApplyingRef = useRef(false)
  const mosaicLastPtRef = useRef<{ x: number; y: number } | null>(null)
  const lastHandledApplyTickRef = useRef(mosaicApplyTick)
  const cropRectRef = useRef<Rect | null>(null)
  const applyingRef = useRef(false)
  const cachedFabricImgRef = useRef<{ src: string; instance: FabricImage } | null>(null)
  const cachedGraphicImgsRef = useRef<Map<string, FabricImage>>(new Map())
  const cachedOverlayImgsRef = useRef<Map<string, FabricImage>>(new Map())
  const pendingInlineEditIdRef = useRef<string | null>(null)
  const templateReplaceInputRef = useRef<HTMLInputElement | null>(null)
  const templateReplaceCellRef = useRef<number>(0)
  const dragTemplateRef = useRef<{ cell: number | null; label: string }>({
    cell: null,
    label: 'Drop photo to fit',
  })
  const templateClickStartRef = useRef<{ x: number; y: number; hadTarget: boolean } | null>(null)
  const templateLastTapRef = useRef<{ cell: number; time: number } | null>(null)
  const templateWrapRef = useRef<HTMLDivElement | null>(null)
  const templateLiveImgElRef = useRef<SVGImageElement | null>(null)
  const templateSwapGhostRef = useRef<HTMLDivElement | null>(null)
  const templateWheelTimerRef = useRef<number | null>(null)
  const templateWheelDraftRef = useRef<{ cellIndex: number; photo: CollageCellPhoto } | null>(null)
  const templateCommitSeqRef = useRef(0)
  const templateDragStateRef = useRef<{
    cellIndex: number
    startClientX: number
    startClientY: number
    startOffsetX: number
    startOffsetY: number
    maxPanX: number
    maxPanY: number
    pixelBBox: { x: number; y: number; width: number; height: number }
    moved: boolean
    isSwapping: boolean
    swapTarget: number | null
    latestPhoto: CollageCellPhoto
    originalCollage: NonNullable<typeof collage>
    cellCount: number
  } | null>(null)
  const hitCanvasRef = useRef<HTMLCanvasElement | null>(null)

  const expandedGroupId = useMemo(() => {
    if (!selectedId) return null
    const t = texts.find((item) => item.id === selectedId)
    if (t?.groupId && !ungroupedGroupIds.includes(t.groupId)) return t.groupId
    const g = textGraphics.find((item) => item.id === selectedId)
    if (g?.groupId && !ungroupedGroupIds.includes(g.groupId)) return g.groupId
    return null
  }, [selectedId, texts, textGraphics, ungroupedGroupIds])
  const layoutRef = useRef<CanvasLayout>({
    scale: 1,
    displayWidth: 0,
    displayHeight: 0,
    left: 0,
    top: 0,
    canvasWidth: 900,
    canvasHeight: 600,
  })

  // Direct refs for 60fps SVG crop mask updates without React re-renders
  const svgScrimPathRef = useRef<SVGPathElement | null>(null)
  const svgOutlinePathRef = useRef<SVGPathElement | null>(null)
  const svgGridGroupRef = useRef<SVGGElement | null>(null)

  const textsRef = useRef<TextObject[]>(texts)
  const textGraphicsRef = useRef<TextGraphicObject[]>(textGraphics)
  const shapesRef = useRef<ShapeObject[]>(shapes)
  const selectedIdRef = useRef<string | null>(selectedId)
  const cropAspectRef = useRef<number | null>(cropAspect)
  const cropShapeRef = useRef(cropShape)
  const cropCornerRadiusRef = useRef(cropCornerRadius)
  const imageRef = useRef(image)
  const lastCommittedCropRef = useRef<string>('')

  useEffect(() => {
    textsRef.current = texts
  }, [texts])

  useEffect(() => {
    textGraphicsRef.current = textGraphics
  }, [textGraphics])

  useEffect(() => {
    shapesRef.current = shapes
  }, [shapes])

  useEffect(() => {
    selectedIdRef.current = selectedId
  }, [selectedId])

  useEffect(() => {
    cropAspectRef.current = cropAspect
  }, [cropAspect])

  useEffect(() => {
    cropShapeRef.current = cropShape
  }, [cropShape])

  useEffect(() => {
    cropCornerRadiusRef.current = cropCornerRadius
  }, [cropCornerRadius])

  useEffect(() => {
    imageRef.current = image
  }, [image])

  const updateSvgCropOverlay = useCallback(
    (rx: number, ry: number, rw: number, rh: number) => {
      const { left: imgLeft, top: imgTop, displayWidth, displayHeight } = layoutRef.current
      if (!displayWidth || !displayHeight) return

      const shape = cropShapeRef.current
      const radius = cropCornerRadiusRef.current
      const shapePath = getCropShapeSvgPath(shape, rx, ry, rw, rh, radius)
      const outerPath = `M ${imgLeft} ${imgTop} H ${imgLeft + displayWidth} V ${imgTop + displayHeight} H ${imgLeft} Z`

      if (svgScrimPathRef.current) {
        svgScrimPathRef.current.setAttribute('d', `${outerPath} ${shapePath}`)
      }
      if (svgOutlinePathRef.current) {
        svgOutlinePathRef.current.setAttribute('d', shapePath)
      }
      if (svgGridGroupRef.current) {
        const showGrid = isRectangularCropShape(shape)
        svgGridGroupRef.current.style.display = showGrid ? 'block' : 'none'
        if (showGrid) {
          const lines = svgGridGroupRef.current.querySelectorAll('line')
          if (lines.length === 4) {
            // Vertical 1/3 & 2/3
            lines[0].setAttribute('x1', String(rx + rw / 3))
            lines[0].setAttribute('y1', String(ry))
            lines[0].setAttribute('x2', String(rx + rw / 3))
            lines[0].setAttribute('y2', String(ry + rh))

            lines[1].setAttribute('x1', String(rx + (rw * 2) / 3))
            lines[1].setAttribute('y1', String(ry))
            lines[1].setAttribute('x2', String(rx + (rw * 2) / 3))
            lines[1].setAttribute('y2', String(ry + rh))

            // Horizontal 1/3 & 2/3
            lines[2].setAttribute('x1', String(rx))
            lines[2].setAttribute('y1', String(ry + rh / 3))
            lines[2].setAttribute('x2', String(rx + rw))
            lines[2].setAttribute('y2', String(ry + rh / 3))

            lines[3].setAttribute('x1', String(rx))
            lines[3].setAttribute('y1', String(ry + (rh * 2) / 3))
            lines[3].setAttribute('x2', String(rx + rw))
            lines[3].setAttribute('y2', String(ry + (rh * 2) / 3))
          }
        }
      }
    },
    [],
  )

  // Observe container viewport size
  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const update = () => {
      setViewportSize({
        width: container.clientWidth || 900,
        height: container.clientHeight || 600,
      })
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(container)
    window.addEventListener('resize', update)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [])

  // Initialize Fabric canvas
  useEffect(() => {
    const el = canvasElRef.current
    const container = containerRef.current
    if (!el) return

    const canvas = new FabricCanvas(el, {
      width: container?.clientWidth || 900,
      height: container?.clientHeight || 600,
      selection: true,
      preserveObjectStacking: true,
      enableRetinaScaling: true,
    })
    fabricRef.current = canvas

    const syncSelection = () => {
      if (applyingRef.current) return
      const active = canvas.getActiveObject() as TaggedObject | undefined
      if (!active?.data?.id) {
        setSelectedId(null)
        return
      }
      const { kind, id } = active.data
      setSelectedId(id)
      setSelectedCollageCell(null)
      if (kind === 'text' || kind === 'textGraphic' || kind === 'textGroup') setActiveTab('text')
      else if (kind === 'shape') setActiveTab('shapes')
    }

    const clampCropMoving = (target: FabricObject | undefined) => {
      const tagged = target as TaggedObject | undefined
      if (!tagged || tagged.data?.kind !== 'crop') return
      const { left: imgLeft, top: imgTop, displayWidth, displayHeight } = layoutRef.current
      if (!displayWidth || !displayHeight) return

      const w = tagged.getScaledWidth()
      const h = tagged.getScaledHeight()
      const maxLeft = imgLeft + Math.max(0, displayWidth - w)
      const maxTop = imgTop + Math.max(0, displayHeight - h)
      const clampedLeft = Math.min(Math.max(tagged.left ?? imgLeft, imgLeft), maxLeft)
      const clampedTop = Math.min(Math.max(tagged.top ?? imgTop, imgTop), maxTop)

      tagged.set({ left: clampedLeft, top: clampedTop })
      updateSvgCropOverlay(clampedLeft, clampedTop, w, h)
    }

    const clampCropScaling = (target: FabricObject | undefined) => {
      const tagged = target as TaggedObject | undefined
      if (!tagged || tagged.data?.kind !== 'crop') return
      const { left: imgLeft, top: imgTop, displayWidth, displayHeight } = layoutRef.current
      if (!displayWidth || !displayHeight) return

      const baseW = tagged.width || 100
      const baseH = tagged.height || 100
      let curW = Math.max(20, baseW * (tagged.scaleX ?? 1))
      let curH = Math.max(20, baseH * (tagged.scaleY ?? 1))

      const ratio = cropAspectRef.current
      if (ratio) {
        curH = curW / ratio
      }

      if (curW > displayWidth) {
        curW = displayWidth
        if (ratio) curH = curW / ratio
      }
      if (curH > displayHeight) {
        curH = displayHeight
        if (ratio) curW = curH * ratio
      }

      const nextScaleX = curW / baseW
      const nextScaleY = curH / baseH
      const left = Math.min(Math.max(tagged.left ?? imgLeft, imgLeft), imgLeft + displayWidth - curW)
      const top = Math.min(Math.max(tagged.top ?? imgTop, imgTop), imgTop + displayHeight - curH)

      tagged.set({ scaleX: nextScaleX, scaleY: nextScaleY, left, top })
      updateSvgCropOverlay(left, top, curW, curH)
    }

    const commitCropBoxToStore = (tagged: FabricObject) => {
      const { left: imgLeft, top: imgTop, displayWidth, displayHeight, scale } = layoutRef.current
      const img = imageRef.current
      if (!img || !displayWidth || !displayHeight) return
      const safeScale = scale || 1

      let curW = Math.max(20, (tagged.width ?? 100) * (tagged.scaleX ?? 1))
      let curH = Math.max(20, (tagged.height ?? 100) * (tagged.scaleY ?? 1))
      const ratio = cropAspectRef.current
      if (ratio) {
        curH = curW / ratio
        if (curH > displayHeight) {
          curH = displayHeight
          curW = curH * ratio
        }
        if (curW > displayWidth) {
          curW = displayWidth
          curH = curW / ratio
        }
      }

      const clampedW = Math.min(curW, displayWidth)
      const clampedH = Math.min(curH, displayHeight)
      const clampedLeft = Math.min(
        Math.max(tagged.left ?? imgLeft, imgLeft),
        imgLeft + displayWidth - clampedW,
      )
      const clampedTop = Math.min(
        Math.max(tagged.top ?? imgTop, imgTop),
        imgTop + displayHeight - clampedH,
      )

      tagged.set({
        left: clampedLeft,
        top: clampedTop,
        width: clampedW,
        height: clampedH,
        scaleX: 1,
        scaleY: 1,
      })
      updateSvgCropOverlay(clampedLeft, clampedTop, clampedW, clampedH)

      const nx = Math.max(0, Math.round((clampedLeft - imgLeft) / safeScale))
      const ny = Math.max(0, Math.round((clampedTop - imgTop) / safeScale))
      const nw = Math.max(1, Math.min(img.width - nx, Math.round(clampedW / safeScale)))
      const nh = Math.max(1, Math.min(img.height - ny, Math.round(clampedH / safeScale)))
      const nextRegion: CropRegion = { x: nx, y: ny, width: nw, height: nh }
      lastCommittedCropRef.current = JSON.stringify(nextRegion)
      setCropRegion(nextRegion)
    }

    const handleObjectModified = (target: FabricObject | undefined) => {
      if (applyingRef.current || !target) return
      const tagged = target as TaggedObject
      if (!tagged.data) return
      const { scale, left: imgLeft, top: imgTop } = layoutRef.current
      const safeScale = scale || 1

      if (tagged.data.kind === 'crop') {
        commitCropBoxToStore(tagged)
        return
      }

      const { kind, id } = tagged.data
      if (kind === 'textGroup' && id && tagged instanceof Group) {
        const textUpdates: Array<{ id: string; updates: Partial<TextObject> }> = []
        const graphicUpdates: Array<{ id: string; updates: Partial<TextGraphicObject> }> = []

        tagged.getObjects().forEach((child) => {
          const cTagged = child as TaggedObject
          const cKind = cTagged.data?.kind
          const cId = cTagged.data?.id
          if (!cId) return

          const matrix = child.calcTransformMatrix()
          const decomposed = util.qrDecompose(matrix)
          const rawW = child.width ?? 0
          const rawH = child.height ?? 0
          const topLeft = util.transformPoint(new Point(-rawW / 2, -rawH / 2), matrix)
          const cScaleX = Math.abs(decomposed.scaleX || 1)
          const cScaleY = Math.abs(decomposed.scaleY || 1)

          if (cKind === 'text' && child instanceof Textbox) {
            const baseFontSize = Number(child.fontSize ?? 32)
            const scaledFontSize =
              Math.abs(cScaleY - 1) > 0.01
                ? Math.max(6, Math.round(baseFontSize * cScaleY))
                : baseFontSize
            const displayWidth = Math.max(8, rawW * cScaleX)

            textUpdates.push({
              id: cId,
              updates: {
                x: (topLeft.x - imgLeft) / safeScale,
                y: (topLeft.y - imgTop) / safeScale,
                width: displayWidth / safeScale,
                rotation: decomposed.angle ?? 0,
                fontSize: Math.max(6, Math.round(scaledFontSize / safeScale)),
              },
            })
          } else if (cKind === 'textGraphic') {
            graphicUpdates.push({
              id: cId,
              updates: {
                x: (topLeft.x - imgLeft) / safeScale,
                y: (topLeft.y - imgTop) / safeScale,
                width: Math.max(8, (rawW * cScaleX) / safeScale),
                height: Math.max(8, (rawH * cScaleY) / safeScale),
                rotation: decomposed.angle ?? 0,
              },
            })
          }
        })

        updateTextGroup(textUpdates, graphicUpdates, true)
      } else if (kind === 'text' && id && tagged instanceof Textbox) {
        const scaleX = tagged.scaleX ?? 1
        const scaleY = tagged.scaleY ?? 1
        const baseFontSize = Number(tagged.fontSize ?? 32)
        const scaledFontSize =
          Math.abs(scaleY - 1) > 0.01 ? Math.max(6, Math.round(baseFontSize * scaleY)) : baseFontSize
        const displayWidth = Math.max(8, (tagged.width ?? 160) * scaleX)
        tagged.set({ scaleX: 1, scaleY: 1, fontSize: scaledFontSize, width: displayWidth })
        const naturalFontSize = Math.max(6, Math.round(scaledFontSize / safeScale))

        updateText(
          id,
          {
            x: ((tagged.left ?? 0) - imgLeft) / safeScale,
            y: ((tagged.top ?? 0) - imgTop) / safeScale,
            width: displayWidth / safeScale,
            rotation: tagged.angle ?? 0,
            text: tagged.text ?? '',
            fontSize: naturalFontSize,
          },
          true,
        )
      } else if (kind === 'text' && id && tagged instanceof FabricText) {
        updateText(
          id,
          {
            x: ((tagged.left ?? 0) - imgLeft) / safeScale,
            y: ((tagged.top ?? 0) - imgTop) / safeScale,
            rotation: tagged.angle ?? 0,
          },
          true,
        )
      } else if (kind === 'textGraphic' && id) {
        updateTextGraphic(
          id,
          {
            x: ((tagged.left ?? 0) - imgLeft) / safeScale,
            y: ((tagged.top ?? 0) - imgTop) / safeScale,
            width: Math.max(8, tagged.getScaledWidth() / safeScale),
            height: Math.max(8, tagged.getScaledHeight() / safeScale),
            rotation: tagged.angle ?? 0,
          },
          true,
        )
      } else if (kind === 'shape' && id) {
        updateShape(
          id,
          {
            x: ((tagged.left ?? 0) - imgLeft) / safeScale,
            y: ((tagged.top ?? 0) - imgTop) / safeScale,
            width: Math.max(10, tagged.getScaledWidth() / safeScale),
            height: Math.max(10, tagged.getScaledHeight() / safeScale),
            rotation: tagged.angle ?? 0,
          },
          true,
        )
      } else if (kind === 'overlayImage' && id) {
        updateOverlayImage(
          id,
          {
            x: ((tagged.left ?? 0) - imgLeft) / safeScale,
            y: ((tagged.top ?? 0) - imgTop) / safeScale,
            width: Math.max(16, tagged.getScaledWidth() / safeScale),
            height: Math.max(16, tagged.getScaledHeight() / safeScale),
            rotation: tagged.angle ?? 0,
          },
          true,
        )
      }
    }

    canvas.on('selection:created', syncSelection)
    canvas.on('selection:updated', syncSelection)
    canvas.on('selection:cleared', () => {
      if (!applyingRef.current) setSelectedId(null)
    })
    canvas.on('object:moving', (e) => clampCropMoving(e.target))
    canvas.on('object:scaling', (e) => clampCropScaling(e.target))
    canvas.on('object:modified', (e) => handleObjectModified(e.target))
    canvas.on('text:editing:exited', (e) => handleObjectModified(e.target))
    canvas.on('mouse:dblclick', (e) => {
      if (applyingRef.current) return
      const target = e.target as TaggedObject | undefined
      if (target?.data?.kind !== 'textGroup') return
      const subTargets = (e.subTargets ?? []) as TaggedObject[]
      const hitText = [...subTargets]
        .reverse()
        .find((obj) => obj.data?.kind === 'text' && obj.data?.id)
      if (hitText?.data?.id) {
        pendingInlineEditIdRef.current = hitText.data.id
        setSelectedId(hitText.data.id)
      }
    })

    return () => {
      canvas.dispose()
      fabricRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Render scene (image, shapes, texts, crop box) without blinking
  useEffect(() => {
    const canvas = fabricRef.current
    if (!canvas) return
    let cancelled = false

    const renderScene = async () => {
      if (!image) {
        applyingRef.current = true
        canvas.clear()
        canvas.setDimensions({ width: viewportSize.width, height: viewportSize.height })
        setOverlaySize({ width: viewportSize.width, height: viewportSize.height })
        setImageBox({ left: 0, top: 0, width: 0, height: 0 })
        cropRectRef.current = null
        cachedFabricImgRef.current = null
        canvas.requestRenderAll()
        applyingRef.current = false
        return
      }

      const activeSrc = isComparing ? image.src : previewSrc ?? image.src
      let fabricImg: FabricImage

      if (cachedFabricImgRef.current?.src === activeSrc) {
        fabricImg = await cachedFabricImgRef.current.instance.clone()
      } else {
        const loaded = await FabricImage.fromURL(activeSrc)
        if (cancelled) return
        cachedFabricImgRef.current = { src: activeSrc, instance: loaded }
        fabricImg = await loaded.clone()
      }
      if (cancelled) return

      // Preload any uncached SVG text graphic templates before mutating canvas
      const graphicClones: Array<{ item: TextGraphicObject; node: FabricImage }> = []
      for (const item of textGraphics) {
        let baseImg = cachedGraphicImgsRef.current.get(item.src)
        if (!baseImg) {
          baseImg = await FabricImage.fromURL(item.src)
          if (cancelled) return
          if (cachedGraphicImgsRef.current.size > 60) {
            const oldestKey = cachedGraphicImgsRef.current.keys().next().value
            if (oldestKey) cachedGraphicImgsRef.current.delete(oldestKey)
          }
          cachedGraphicImgsRef.current.set(item.src, baseImg)
        }
        const node = await baseImg.clone()
        if (cancelled) return
        graphicClones.push({ item, node })
      }

      // Preload any uncached overlay images before mutating canvas
      const overlayClones: Array<{ item: OverlayImageObject; node: FabricImage }> = []
      for (const item of overlayImages) {
        let baseImg = cachedOverlayImgsRef.current.get(item.src)
        if (!baseImg) {
          baseImg = await FabricImage.fromURL(item.src)
          if (cancelled) return
          if (cachedOverlayImgsRef.current.size > 40) {
            const oldestKey = cachedOverlayImgsRef.current.keys().next().value
            if (oldestKey) cachedOverlayImgsRef.current.delete(oldestKey)
          }
          cachedOverlayImgsRef.current.set(item.src, baseImg)
        }
        const node = await baseImg.clone()
        if (cancelled) return
        overlayClones.push({ item, node })
      }

      const layout = computeLayout(
        image.width,
        image.height,
        viewportSize.width,
        viewportSize.height,
        zoom,
      )
      layoutRef.current = layout
      setOverlaySize({ width: layout.canvasWidth, height: layout.canvasHeight })
      setImageBox({
        left: layout.left,
        top: layout.top,
        width: layout.displayWidth,
        height: layout.displayHeight,
      })

      applyingRef.current = true
      canvas.setDimensions({ width: layout.canvasWidth, height: layout.canvasHeight })
      canvas.clear()
      cropRectRef.current = null

      const srcImgW = fabricImg.width || image.width
      const srcImgH = fabricImg.height || image.height

      fabricImg.set({
        left: layout.left,
        top: layout.top,
        scaleX: layout.displayWidth / srcImgW,
        scaleY: layout.displayHeight / srcImgH,
        selectable: false,
        evented: false,
        hasControls: false,
        hasBorders: false,
        objectCaching: false,
        originX: 'left',
        originY: 'top',
      })
      canvas.add(fabricImg)

      shapes.forEach((sh) => {
        const shapeNode = createFabricShape(
          sh,
          layout.scale,
          layout.left,
          layout.top,
          !isCropping && !isMosaicMode && !isCutoutMode && !isBlurMode,
        )
        canvas.add(shapeNode)
        if (!isCropping && !isMosaicMode && !isCutoutMode && !isBlurMode && sh.id === selectedIdRef.current) {
          canvas.setActiveObject(shapeNode)
        }
      })

      const canInteract = !isCropping && !isMosaicMode && !isCutoutMode && !isBlurMode

      overlayClones.forEach(({ item, node }) => {
        const srcW = node.width || item.width || 200
        const srcH = node.height || item.height || 200
        node.set({
          left: layout.left + item.x * layout.scale,
          top: layout.top + item.y * layout.scale,
          scaleX: (item.width * layout.scale) / srcW,
          scaleY: (item.height * layout.scale) / srcH,
          angle: item.rotation,
          opacity: item.hidden ? 0 : (item.opacity ?? 100) / 100,
          flipX: Boolean(item.flipX),
          flipY: Boolean(item.flipY),
          originX: 'left',
          originY: 'top',
          selectable: canInteract,
          evented: canInteract,
          lockMovementX: Boolean(item.locked),
          lockMovementY: Boolean(item.locked),
          lockScalingX: Boolean(item.locked),
          lockScalingY: Boolean(item.locked),
          lockRotation: Boolean(item.locked),
          hasControls: !item.locked,
          objectCaching: false,
          cornerStyle: 'circle',
          cornerSize: 9,
          cornerColor: '#ffffff',
          cornerStrokeColor: '#0d9488',
          borderColor: '#0d9488',
          borderScaleFactor: 1.5,
          transparentCorners: false,
          padding: 4,
          controls: createFotorObjectControls(),
        })
        ;(node as TaggedObject).data = { kind: 'overlayImage', id: item.id }
        canvas.add(node)
        if (canInteract && item.id === selectedIdRef.current) {
          canvas.setActiveObject(node)
        }
      })
      const ungroupedSet = new Set(ungroupedGroupIds)
      const activeGroupIds = new Set<string>()
      const groupMembersCount = new Map<string, number>()

      texts.forEach((t) => {
        if (t.groupId) groupMembersCount.set(t.groupId, (groupMembersCount.get(t.groupId) ?? 0) + 1)
      })
      textGraphics.forEach((g) => {
        if (g.groupId) groupMembersCount.set(g.groupId, (groupMembersCount.get(g.groupId) ?? 0) + 1)
      })

      groupMembersCount.forEach((count, gid) => {
        if (count < 2 || ungroupedSet.has(gid)) return
        if (expandedGroupId !== gid) {
          activeGroupIds.add(gid)
        }
      })

      const configureGraphicNode = (item: TextGraphicObject, node: FabricImage, grouped: boolean) => {
        const srcW = node.width || item.width || 320
        const srcH = node.height || item.height || 220
        node.set({
          left: layout.left + item.x * layout.scale,
          top: layout.top + item.y * layout.scale,
          scaleX: (item.width * layout.scale) / srcW,
          scaleY: (item.height * layout.scale) / srcH,
          angle: item.rotation,
          opacity: item.hidden ? 0 : (item.opacity ?? 100) / 100,
          shadow: item.shadow?.enabled
            ? new Shadow({
                color: item.shadow.color,
                blur: item.shadow.blur * layout.scale,
                offsetX: item.shadow.offsetX * layout.scale,
                offsetY: item.shadow.offsetY * layout.scale,
                nonScaling: true,
              })
            : undefined,
          originX: 'left',
          originY: 'top',
          selectable: !grouped && canInteract,
          evented: grouped ? true : canInteract,
          lockMovementX: Boolean(item.locked),
          lockMovementY: Boolean(item.locked),
          lockScalingX: Boolean(item.locked),
          lockScalingY: Boolean(item.locked),
          lockRotation: Boolean(item.locked),
          hasControls: !grouped && !item.locked,
          perPixelTargetFind: !grouped,
          objectCaching: false,
          cornerStyle: 'circle',
          cornerSize: 9,
          cornerColor: '#ffffff',
          cornerStrokeColor: '#0d9488',
          borderColor: '#0d9488',
          borderScaleFactor: 1.5,
          transparentCorners: false,
          padding: 4,
          controls: createFotorObjectControls(),
        })
        if (!item.baseSvgMarkup && item.tintColor) {
          node.filters = [
            new filters.BlendColor({
              color: item.tintColor,
              mode: 'tint',
              alpha: 0.85,
            }),
          ]
          node.applyFilters()
        }
        ;(node as TaggedObject).data = { kind: 'textGraphic', id: item.id }
      }

      const configureTextNode = (item: TextObject, grouped: boolean) => {
        const isCurved = Math.abs(item.effectCurve ?? 0) >= 1
        const commonOpts = {
          left: layout.left + item.x * layout.scale,
          top: layout.top + item.y * layout.scale,
          angle: item.rotation,
          fontSize: Math.max(6, item.fontSize * layout.scale),
          fontFamily: item.fontFamily,
          fontWeight: item.fontWeight,
          fontStyle: item.fontStyle,
          underline: item.underline,
          textAlign: item.textAlign,
          fill: item.fill,
          stroke: item.stroke,
          strokeWidth: item.stroke ? (item.strokeWidth ?? 1) * layout.scale : 0,
          paintFirst: item.paintFirst ?? 'fill',
          charSpacing: item.charSpacing ?? 0,
          lineHeight: item.lineHeight ?? 1.16,
          textBackgroundColor: item.textBackgroundColor || undefined,
          opacity: item.hidden ? 0 : (item.opacity ?? 100) / 100,
          shadow: item.shadow?.enabled
            ? new Shadow({
                color: item.shadow.color,
                blur: item.shadow.blur * layout.scale,
                offsetX: item.shadow.offsetX * layout.scale,
                offsetY: item.shadow.offsetY * layout.scale,
                nonScaling: true,
              })
            : undefined,
          originX: 'left' as const,
          originY: 'top' as const,
          selectable: !grouped && canInteract,
          evented: grouped ? true : canInteract,
          lockMovementX: Boolean(item.locked),
          lockMovementY: Boolean(item.locked),
          lockScalingX: Boolean(item.locked),
          lockScalingY: Boolean(item.locked),
          lockRotation: Boolean(item.locked),
          hasControls: !grouped && !item.locked,
          objectCaching: false,
          cornerStyle: 'circle' as const,
          cornerSize: 9,
          cornerColor: '#ffffff',
          cornerStrokeColor: '#0d9488',
          borderColor: '#0d9488',
          borderScaleFactor: 1.5,
          transparentCorners: false,
          padding: 4,
          controls: createFotorTextboxControls(),
        }

        const textNode = (
          isCurved
            ? new FabricText(item.text.replace(/\n/g, ' '), {
                ...commonOpts,
                path: buildCurvedTextPath(
                  Math.max(40, item.width * layout.scale),
                  item.effectCurve ?? 0,
                ),
                pathSide: 'left',
              })
            : new Textbox(item.text, {
                ...commonOpts,
                width: Math.max(8, item.width * layout.scale),
                editable: !grouped && canInteract && !item.locked,
              })
        ) as (Textbox | FabricText) & TaggedObject
        textNode.data = { kind: 'text', id: item.id }
        return textNode
      }

      const addGlitchGhostsIfNeeded = (item: TextObject) => {
        if (item.textEffect !== 'glitch' || item.hidden) return
        const { c1, c2 } = getGlitchOffsets(item, layout.scale)
        const isCurved = Math.abs(item.effectCurve ?? 0) >= 1
        for (const layer of [c1, c2]) {
          const ghostOpts = {
            left: layout.left + item.x * layout.scale + layer.x,
            top: layout.top + item.y * layout.scale + layer.y,
            angle: item.rotation,
            fontSize: Math.max(6, item.fontSize * layout.scale),
            fontFamily: item.fontFamily,
            fontWeight: item.fontWeight,
            fontStyle: item.fontStyle,
            underline: item.underline,
            textAlign: item.textAlign,
            fill: layer.color,
            charSpacing: item.charSpacing ?? 0,
            lineHeight: item.lineHeight ?? 1.16,
            opacity: ((item.opacity ?? 100) / 100) * 0.9,
            originX: 'left' as const,
            originY: 'top' as const,
            selectable: false,
            evented: false,
            hasControls: false,
            hasBorders: false,
            objectCaching: false,
          }
          const ghost = isCurved
            ? new FabricText(item.text.replace(/\n/g, ' '), {
                ...ghostOpts,
                path: buildCurvedTextPath(
                  Math.max(40, item.width * layout.scale),
                  item.effectCurve ?? 0,
                ),
                pathSide: 'left',
              })
            : new Textbox(item.text, {
                ...ghostOpts,
                width: Math.max(8, item.width * layout.scale),
              })
          canvas.add(ghost)
        }
      }

      const createdTextNodes: Array<{ item: TextObject; node: Textbox | FabricText }> = []
      const createdGroups: Group[] = []
      let inlineEditTarget: Textbox | null = null

      // Render ungrouped graphics first
      graphicClones.forEach(({ item, node }) => {
        if (item.groupId && activeGroupIds.has(item.groupId)) return
        configureGraphicNode(item, node, false)
        canvas.add(node)
        if (canInteract && item.id === selectedIdRef.current) {
          canvas.setActiveObject(node)
        }
      })

      // Render ungrouped texts
      texts.forEach((item) => {
        if (item.groupId && activeGroupIds.has(item.groupId)) return
        addGlitchGhostsIfNeeded(item)
        const textNode = configureTextNode(item, false)
        canvas.add(textNode)
        createdTextNodes.push({ item, node: textNode })

        if (canInteract && item.id === selectedIdRef.current) {
          canvas.setActiveObject(textNode)
          if (pendingInlineEditIdRef.current === item.id && textNode instanceof Textbox) {
            inlineEditTarget = textNode
            pendingInlineEditIdRef.current = null
          }
        }
      })

      // Render active template groups (graphic below texts inside each group)
      activeGroupIds.forEach((gid) => {
        const members: FabricObject[] = []
        graphicClones.forEach(({ item, node }) => {
          if (item.groupId !== gid) return
          configureGraphicNode(item, node, true)
          members.push(node)
        })
        texts.forEach((item) => {
          if (item.groupId !== gid) return
          const textNode = configureTextNode(item, true)
          members.push(textNode)
          createdTextNodes.push({ item, node: textNode })
        })
        if (members.length === 0) return

        const groupLocked =
          texts.some((t) => t.groupId === gid && t.locked) ||
          textGraphics.some((g) => g.groupId === gid && g.locked)

        const groupNode = new Group(members, {
          subTargetCheck: true,
          interactive: false,
          originX: 'left',
          originY: 'top',
          selectable: canInteract,
          evented: canInteract,
          lockMovementX: groupLocked,
          lockMovementY: groupLocked,
          lockScalingX: groupLocked,
          lockScalingY: groupLocked,
          lockRotation: groupLocked,
          hasControls: !groupLocked,
          objectCaching: false,
          cornerStyle: 'circle',
          cornerSize: 9,
          cornerColor: '#ffffff',
          cornerStrokeColor: '#0d9488',
          borderColor: '#0d9488',
          borderScaleFactor: 1.5,
          transparentCorners: false,
          padding: 4,
        }) as Group & TaggedObject
        groupNode.controls = createFotorGroupControls()
        groupNode.data = { kind: 'textGroup', id: gid }
        canvas.add(groupNode)
        createdGroups.push(groupNode)
        if (canInteract && gid === selectedIdRef.current) {
          canvas.setActiveObject(groupNode)
        }
      })

      if (isCropping) {
        let cropLeft: number
        let cropTop: number
        let cropW: number
        let cropH: number

        if (cropRegion) {
          cropW = Math.min(layout.displayWidth, Math.max(20, cropRegion.width * layout.scale))
          cropH = Math.min(layout.displayHeight, Math.max(20, cropRegion.height * layout.scale))
          if (cropAspect) {
            cropH = cropW / cropAspect
            if (cropH > layout.displayHeight) {
              cropH = layout.displayHeight
              cropW = cropH * cropAspect
            }
            if (cropW > layout.displayWidth) {
              cropW = layout.displayWidth
              cropH = cropW / cropAspect
            }
          }
          cropLeft = Math.min(
            Math.max(layout.left + cropRegion.x * layout.scale, layout.left),
            layout.left + layout.displayWidth - cropW,
          )
          cropTop = Math.min(
            Math.max(layout.top + cropRegion.y * layout.scale, layout.top),
            layout.top + layout.displayHeight - cropH,
          )

          const syncedRegion: CropRegion = {
            x: Math.round((cropLeft - layout.left) / layout.scale),
            y: Math.round((cropTop - layout.top) / layout.scale),
            width: Math.max(1, Math.min(image.width, Math.round(cropW / layout.scale))),
            height: Math.max(1, Math.min(image.height, Math.round(cropH / layout.scale))),
          }
          const syncedKey = JSON.stringify(syncedRegion)
          if (syncedKey !== lastCommittedCropRef.current) {
            lastCommittedCropRef.current = syncedKey
            setCropRegion(syncedRegion)
          }
        } else {
          const initialRegion = computeCenteredCropRegion(
            image.width,
            image.height,
            cropAspect,
            cropTargetSize,
          )
          cropW = Math.min(layout.displayWidth, Math.max(20, initialRegion.width * layout.scale))
          cropH = Math.min(layout.displayHeight, Math.max(20, initialRegion.height * layout.scale))
          if (cropAspect) {
            cropH = cropW / cropAspect
            if (cropH > layout.displayHeight) {
              cropH = layout.displayHeight
              cropW = cropH * cropAspect
            }
            if (cropW > layout.displayWidth) {
              cropW = layout.displayWidth
              cropH = cropW / cropAspect
            }
          }
          cropLeft = layout.left + (layout.displayWidth - cropW) / 2
          cropTop = layout.top + (layout.displayHeight - cropH) / 2

          lastCommittedCropRef.current = JSON.stringify(initialRegion)
          setCropRegion(initialRegion)
        }

        const cropRect = new Rect({
          left: cropLeft,
          top: cropTop,
          width: cropW,
          height: cropH,
          fill: 'rgba(255, 255, 255, 0.001)',
          stroke: isRectangularCropShape(cropShape) ? 'transparent' : 'rgba(255,255,255,0.45)',
          strokeWidth: 1,
          strokeDashArray: [4, 4],
          cornerColor: '#ffffff',
          cornerStrokeColor: '#0d9488',
          cornerStyle: 'circle',
          cornerSize: 10,
          borderColor: 'rgba(13, 148, 136, 0.85)',
          transparentCorners: false,
          lockRotation: true,
          lockUniScaling: Boolean(cropAspect),
          hasRotatingPoint: false,
          originX: 'left',
          originY: 'top',
        }) as TaggedObject & Rect

        cropRect.setControlVisible('mtr', false)
        if (cropAspect) {
          cropRect.setControlVisible('ml', false)
          cropRect.setControlVisible('mr', false)
          cropRect.setControlVisible('mt', false)
          cropRect.setControlVisible('mb', false)
        }
        cropRect.data = { kind: 'crop' }
        cropRectRef.current = cropRect
        canvas.add(cropRect)
        canvas.setActiveObject(cropRect)
        updateSvgCropOverlay(cropLeft, cropTop, cropW, cropH)
      }

      canvas.requestRenderAll()
      applyingRef.current = false

      if (inlineEditTarget) {
        const targetToEdit = inlineEditTarget as Textbox
        targetToEdit.enterEditing()
        targetToEdit.selectAll()
        canvas.requestRenderAll()
      }

      if (createdTextNodes.length > 0) {
        const loadedAny = await Promise.all(
          createdTextNodes.map(({ item }) =>
            ensureFontLoaded(item.fontFamily, item.fontWeight, item.fontStyle),
          ),
        )
        if (!cancelled && loadedAny.some(Boolean)) {
          cache.clearFontCache()
          createdTextNodes.forEach(({ node }) => {
            node.initDimensions()
            node.setCoords()
          })
          createdGroups.forEach((group) => {
            group.triggerLayout()
            group.setCoords()
          })
          canvas.requestRenderAll()
        }
      }
      if (!cancelled && isTemplateLoading) setTemplateLoading(false)
    }

    void renderScene()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    image,
    previewSrc,
    isComparing,
    isTemplateLoading,
    texts,
    textGraphics,
    shapes,
    overlayImages,
    ungroupedGroupIds,
    expandedGroupId,
    viewportSize,
    zoom,
    isCropping,
    isMosaicMode,
    isCutoutMode,
    isBlurMode,
    cropShape,
    cropAspect,
    cropCornerRadius,
    cropResetTick,
  ])

  const redrawMosaicOverlay = useCallback(() => {
    const overlay = mosaicOverlayRef.current
    const mask = mosaicMaskCanvasRef.current
    const patternCanvas = mosaicPatternCanvasRef.current
    if (!overlay) return
    if (mask && (overlay.width !== mask.width || overlay.height !== mask.height)) {
      overlay.width = mask.width
      overlay.height = mask.height
    }
    const ctx = overlay.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, overlay.width, overlay.height)
    if (!mask || !patternCanvas) return
    ctx.save()
    ctx.drawImage(patternCanvas, 0, 0, overlay.width, overlay.height)
    ctx.globalCompositeOperation = 'destination-in'
    ctx.drawImage(mask, 0, 0, overlay.width, overlay.height)
    ctx.restore()
  }, [])

  // Reset mosaic mask when exiting mosaic mode or resetting
  useEffect(() => {
    if (!isMosaicMode || !image) {
      mosaicMaskCanvasRef.current = null
      mosaicPatternCanvasRef.current = null
      mosaicDrawingRef.current = false
      mosaicApplyingRef.current = false
      mosaicLastPtRef.current = null
      setMosaicApplying(false)
      setMosaicCursor((prev) => (prev.visible ? { ...prev, visible: false } : prev))
      redrawMosaicOverlay()
      return
    }
    const maxSide = 1100
    const scale = Math.min(1, maxSide / Math.max(image.width, image.height, 1))
    const w = Math.max(1, Math.round(image.width * scale))
    const h = Math.max(1, Math.round(image.height * scale))
    if (
      !mosaicMaskCanvasRef.current ||
      mosaicMaskCanvasRef.current.width !== w ||
      mosaicMaskCanvasRef.current.height !== h
    ) {
      const mask = document.createElement('canvas')
      mask.width = w
      mask.height = h
      mosaicMaskCanvasRef.current = mask
    } else {
      const mCtx = mosaicMaskCanvasRef.current.getContext('2d')
      mCtx?.clearRect(0, 0, w, h)
    }
    if (mosaicOverlayRef.current) {
      mosaicOverlayRef.current.width = w
      mosaicOverlayRef.current.height = h
    }
    redrawMosaicOverlay()
  }, [isMosaicMode, mosaicResetTick, image, redrawMosaicOverlay])

  // Regenerate mosaic preview pattern canvas when pattern, intensity, or image changes
  useEffect(() => {
    if (!isMosaicMode || !image) return
    let cancelled = false
    const activeSrc = previewSrc ?? image.src
    void loadHtmlImage(activeSrc).then((imgEl) => {
      if (cancelled) return
      const maxSide = 1100
      const scale = Math.min(1, maxSide / Math.max(image.width, image.height, 1))
      const w = Math.max(1, Math.round(image.width * scale))
      const h = Math.max(1, Math.round(image.height * scale))
      mosaicPatternCanvasRef.current = generateMosaicCanvas(
        imgEl,
        w,
        h,
        mosaicPattern,
        mosaicIntensity,
      )
      redrawMosaicOverlay()
    })
    return () => {
      cancelled = true
    }
  }, [isMosaicMode, image, previewSrc, mosaicPattern, mosaicIntensity, redrawMosaicOverlay])

  // Apply mosaic mask to full-resolution image when Apply button is triggered
  useEffect(() => {
    if (mosaicApplyTick === lastHandledApplyTickRef.current) return
    lastHandledApplyTickRef.current = mosaicApplyTick

    const state = useEditorStore.getState()
    const curImage = state.image
    const mask = mosaicMaskCanvasRef.current
    if (!state.isMosaicMode || !curImage || !mask || mosaicApplyingRef.current) return

    mosaicApplyingRef.current = true
    setMosaicApplying(true)
    setMosaicError(null)
    void applyMosaicWithMask(
      curImage.src,
      curImage.width,
      curImage.height,
      mask,
      state.mosaicPattern,
      state.mosaicIntensity,
    )
      .then((nextImage) => {
        commitState({ image: nextImage })
        setIsMosaicMode(false)
      })
      .catch(() => {
        setMosaicError('Could not apply mosaic. Try again or use a smaller image.')
      })
      .finally(() => {
        mosaicApplyingRef.current = false
        setMosaicApplying(false)
      })
  }, [mosaicApplyTick, commitState, setIsMosaicMode])

  const paintMosaicStroke = (
    fromPt: { x: number; y: number },
    toPt: { x: number; y: number },
    displayWidth: number,
  ) => {
    const mask = mosaicMaskCanvasRef.current
    if (!mask) return
    const ctx = mask.getContext('2d')
    if (!ctx) return

    const diameter = Math.max(2, mosaicBrushSize * (mask.width / Math.max(1, displayWidth)))
    ctx.save()
    ctx.globalCompositeOperation = mosaicBrushMode === 'add' ? 'source-over' : 'destination-out'
    ctx.strokeStyle = '#ffffff'
    ctx.fillStyle = '#ffffff'
    ctx.lineWidth = diameter
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(fromPt.x, fromPt.y)
    ctx.lineTo(toPt.x, toPt.y)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(toPt.x, toPt.y, diameter / 2, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    redrawMosaicOverlay()
  }

  const getMosaicMaskPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const overlay = mosaicOverlayRef.current
    const mask = mosaicMaskCanvasRef.current
    if (!overlay || !mask) return null
    const rect = overlay.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * mask.width
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * mask.height
    return {
      x,
      y,
      localX: e.clientX - rect.left,
      localY: e.clientY - rect.top,
      rectWidth: rect.width,
    }
  }

  const handleMosaicPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isMosaicMode || mosaicApplying) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const pt = getMosaicMaskPoint(e)
    if (!pt) return
    mosaicDrawingRef.current = true
    mosaicLastPtRef.current = { x: pt.x, y: pt.y }
    paintMosaicStroke({ x: pt.x, y: pt.y }, { x: pt.x, y: pt.y }, pt.rectWidth)
    if (mosaicBrushMode === 'add') {
      setMosaicHasStrokes(true)
    }
  }

  const handleMosaicPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isMosaicMode) return
    const pt = getMosaicMaskPoint(e)
    if (!pt) return
    setMosaicCursor({ x: pt.localX, y: pt.localY, visible: true })
    if (!mosaicDrawingRef.current) return
    const prev = mosaicLastPtRef.current ?? { x: pt.x, y: pt.y }
    paintMosaicStroke(prev, { x: pt.x, y: pt.y }, pt.rectWidth)
    mosaicLastPtRef.current = { x: pt.x, y: pt.y }
    if (mosaicBrushMode === 'add') {
      setMosaicHasStrokes(true)
    }
  }

  const handleMosaicPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!mosaicDrawingRef.current) return
    mosaicDrawingRef.current = false
    mosaicLastPtRef.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    if (mosaicBrushMode === 'erase' && mosaicMaskCanvasRef.current) {
      const mask = mosaicMaskCanvasRef.current
      const ctx = mask.getContext('2d', { willReadFrequently: true })
      if (ctx) {
        const pixels = ctx.getImageData(0, 0, mask.width, mask.height).data
        let hasAny = false
        for (let i = 3; i < pixels.length; i += 16) {
          if (pixels[i] > 0) {
            hasAny = true
            break
          }
        }
        setMosaicHasStrokes(hasAny)
      }
    }
  }

  // Sync external cropRegion changes (from numeric W/H inputs in CropPanel)
  useEffect(() => {
    if (!isCropping || !cropRegion || !cropRectRef.current || !fabricRef.current) return
    const key = JSON.stringify(cropRegion)
    if (key === lastCommittedCropRef.current) return
    lastCommittedCropRef.current = key

    const layout = layoutRef.current
    const cropW = Math.min(layout.displayWidth, Math.max(20, cropRegion.width * layout.scale))
    const cropH = Math.min(layout.displayHeight, Math.max(20, cropRegion.height * layout.scale))
    const cropLeft = Math.min(
      Math.max(layout.left + cropRegion.x * layout.scale, layout.left),
      layout.left + layout.displayWidth - cropW,
    )
    const cropTop = Math.min(
      Math.max(layout.top + cropRegion.y * layout.scale, layout.top),
      layout.top + layout.displayHeight - cropH,
    )

    applyingRef.current = true
    cropRectRef.current.set({
      left: cropLeft,
      top: cropTop,
      width: cropW,
      height: cropH,
      scaleX: 1,
      scaleY: 1,
    })
    updateSvgCropOverlay(cropLeft, cropTop, cropW, cropH)
    fabricRef.current.requestRenderAll()
    applyingRef.current = false
  }, [cropRegion, isCropping, updateSvgCropOverlay])

  // Sync programmatic selection changes
  useEffect(() => {
    const canvas = fabricRef.current
    if (!canvas || applyingRef.current || isCropping || isMosaicMode || isCutoutMode || isBlurMode) return
    const current = canvas.getActiveObject() as TaggedObject | undefined
    if (current?.data?.id === selectedId) return

    applyingRef.current = true
    if (!selectedId) {
      canvas.discardActiveObject()
    } else {
      const target = canvas
        .getObjects()
        .find((obj) => (obj as TaggedObject).data?.id === selectedId)
      if (target) canvas.setActiveObject(target)
    }
    canvas.requestRenderAll()
    applyingRef.current = false
  }, [selectedId, isCropping, isMosaicMode, isCutoutMode, isBlurMode])

  const isTemplateQuickReplaceActive = Boolean(
    image &&
      activeTab !== 'collage' &&
      collage?.activeStaticTemplateId &&
      !templatePhotoEditMode &&
      !isCropping &&
      !isMosaicMode &&
      !isCutoutMode &&
      !isBlurMode &&
      imageBox.width > 0,
  )

  const hitTestTemplateCell = useCallback(
    (clientX: number, clientY: number): number | null => {
      if (!collage || !collage.activeStaticTemplateId) return null
      const el = canvasElRef.current
      if (!el || imageBox.width <= 0 || imageBox.height <= 0) return null
      const rect = el.getBoundingClientRect()
      const px = ((clientX - rect.left - imageBox.left) / imageBox.width) * collage.width
      const py = ((clientY - rect.top - imageBox.top) / imageBox.height) * collage.height
      if (px < 0 || py < 0 || px > collage.width || py > collage.height) return null

      const resolved = resolveTemplateDefinition(collage)
      if (!resolved.isStaticTemplate || resolved.cells.length === 0) return null
      if (!hitCanvasRef.current) {
        hitCanvasRef.current = document.createElement('canvas')
      }
      const ctx = hitCanvasRef.current.getContext('2d')
      if (!ctx) return null

      const deletedSet = new Set(collage.deletedCells ?? [])
      const ordered = resolved.cells
        .map((cell, index) => ({
          cell,
          index,
          geom: resolveCollageCellGeometry(
            collage,
            cell,
            resolved.cells,
            resolved.strokeMode,
            true,
          ),
        }))
        .filter(({ index }) => !deletedSet.has(index))
        .sort((a, b) => (b.cell.zIndex ?? 0) - (a.cell.zIndex ?? 0) || b.index - a.index)

      for (const item of ordered) {
        if (ctx.isPointInPath(item.geom.pixelPath2D, px, py)) {
          return item.index
        }
      }
      return null
    },
    [collage, imageBox],
  )

  const openTemplateCellReplacePicker = useCallback(
    (cellIndex: number) => {
      templateReplaceCellRef.current = cellIndex
      setSelectedCollageCell(cellIndex)
      templateReplaceInputRef.current?.click()
    },
    [setSelectedCollageCell],
  )

  const commitTemplateCollage = useCallback(
    (nextCollage: NonNullable<typeof collage>, recordHistory = true) => {
      const seq = ++templateCommitSeqRef.current
      void renderCollageImage(nextCollage).then((rendered) => {
        if (seq !== templateCommitSeqRef.current) return
        setCollage(nextCollage, rendered, recordHistory)
        requestAnimationFrame(() => {
          if (seq === templateCommitSeqRef.current) {
            setCollageLivePreview(null)
          }
        })
      })
    },
    [setCollage, setCollageLivePreview],
  )

  const applyTemplateLiveAttrs = useCallback(
    (pixelBBox: { x: number; y: number; width: number; height: number }, photo: CollageCellPhoto) => {
      const el = templateLiveImgElRef.current
      if (!el) return
      const attrs = buildSvgImageAttrs(pixelBBox, photo)
      el.setAttribute('x', String(attrs.x))
      el.setAttribute('y', String(attrs.y))
      el.setAttribute('width', String(attrs.width))
      el.setAttribute('height', String(attrs.height))
      el.setAttribute('transform', attrs.transform)
    },
    [],
  )

  // Direct non-passive wheel zoom on Template photo slots (no need to click Adjust first)
  useEffect(() => {
    const wrap = templateWrapRef.current
    if (!wrap || !isTemplateQuickReplaceActive || !collage) return
    const onWheel = (e: globalThis.WheelEvent) => {
      const hitCell = hitTestTemplateCell(e.clientX, e.clientY)
      if (hitCell === null || isCollageCellLocked(collage, hitCell)) return
      const basePhoto =
        templateWheelDraftRef.current?.cellIndex === hitCell
          ? templateWheelDraftRef.current.photo
          : collage.photos[hitCell]
      if (!basePhoto) return

      e.preventDefault()
      e.stopPropagation()

      const factor = Math.exp(-e.deltaY * 0.0022)
      const minScale = basePhoto.fitMode === 'contain' ? 0.5 : 1
      const nextScale = Math.max(minScale, Math.min(4, Number((basePhoto.scale * factor).toFixed(3))))
      if (nextScale === basePhoto.scale) return

      const nextPhoto: CollageCellPhoto = { ...basePhoto, scale: nextScale }
      const isNewSession = templateWheelDraftRef.current?.cellIndex !== hitCell
      templateWheelDraftRef.current = { cellIndex: hitCell, photo: nextPhoto }

      if (isNewSession) {
        setSelectedCollageCell(hitCell)
        setCollageLivePreview({ cellIndex: hitCell, photo: nextPhoto })
      } else {
        const resolved = resolveTemplateDefinition(collage)
        const cell = resolved.cells[hitCell]
        if (cell) {
          const geom = resolveCollageCellGeometry(
            collage,
            cell,
            resolved.cells,
            resolved.strokeMode,
            true,
          )
          applyTemplateLiveAttrs(geom.pixelBBox, nextPhoto)
        }
      }

      if (templateWheelTimerRef.current !== null) {
        window.clearTimeout(templateWheelTimerRef.current)
      }
      templateWheelTimerRef.current = window.setTimeout(() => {
        templateWheelTimerRef.current = null
        const draft = templateWheelDraftRef.current
        templateWheelDraftRef.current = null
        if (!draft) return
        commitTemplateCollage(
          {
            ...collage,
            photos: {
              ...collage.photos,
              [draft.cellIndex]: draft.photo,
            },
          },
          true,
        )
      }, 140)
    }

    wrap.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      wrap.removeEventListener('wheel', onWheel)
      if (templateWheelTimerRef.current !== null) {
        window.clearTimeout(templateWheelTimerRef.current)
        templateWheelTimerRef.current = null
      }
    }
  }, [
    applyTemplateLiveAttrs,
    collage,
    commitTemplateCollage,
    hitTestTemplateCell,
    isTemplateQuickReplaceActive,
    setCollageLivePreview,
    setSelectedCollageCell,
  ])

  const applyTemplateCellFiles = useCallback(
    async (files: FileList | File[], startCellIndex: number) => {
      if (!collage) return
      const validFiles = Array.from(files).filter(isSupportedImageFile)
      if (validFiles.length === 0) return
      const resolved = resolveTemplateDefinition(collage)
      const total = resolved.cells.length
      if (total === 0) return

      const loaded = await Promise.all(
        validFiles.map(async (file): Promise<CollageCellPhoto | null> => {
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
      if (valid.length === 0) return

      const latestCollage = useEditorStore.getState().collage ?? collage
      const latestResolved = resolveTemplateDefinition(latestCollage)
      const latestTotal = latestResolved.cells.length
      if (latestTotal === 0) return

      const nextPhotos = { ...latestCollage.photos }
      const deletedSet = new Set(latestCollage.deletedCells ?? [])
      const visibleOrder: number[] = []
      for (let i = 0; i < latestTotal; i++) {
        const idx = (startCellIndex + i) % latestTotal
        if (!deletedSet.has(idx)) visibleOrder.push(idx)
      }
      if (visibleOrder.length === 0) return
      valid.forEach((p, idx) => {
        nextPhotos[visibleOrder[idx % visibleOrder.length]] = p
      })
      const nextCollage = { ...latestCollage, photos: nextPhotos }
      const rendered = await renderCollageImage(nextCollage)
      setSelectedCollageCell(startCellIndex)
      setCollage(nextCollage, rendered, true)
    },
    [collage, setCollage, setSelectedCollageCell],
  )

  const handleTemplateReplaceInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const rawFiles = e.target.files ? Array.from(e.target.files) : []
    e.target.value = ''
    if (rawFiles.length > 0) {
      void applyTemplateCellFiles(rawFiles, templateReplaceCellRef.current)
    }
  }

  const handleCanvasDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    if (!isDraggingFile) setIsDraggingFile(true)
    if (isTemplateQuickReplaceActive && collage) {
      const hitCell = hitTestTemplateCell(e.clientX, e.clientY)
      const isSwap = Array.from(e.dataTransfer.types).includes(COLLAGE_CELL_DRAG_MIME)
      const nextLabel =
        hitCell !== null
          ? isSwap
            ? collage.photos[hitCell]
              ? `Drop to swap #${hitCell + 1}`
              : `Move to #${hitCell + 1}`
            : 'Drop photo to fit'
          : 'Drop photo to fit'
      if (dragTemplateRef.current.cell !== hitCell || dragTemplateRef.current.label !== nextLabel) {
        dragTemplateRef.current = { cell: hitCell, label: nextLabel }
        setDragTargetTemplateCell(hitCell)
        setDragTemplateLabel(nextLabel)
      }
    } else if (dragTemplateRef.current.cell !== null) {
      dragTemplateRef.current = { cell: null, label: 'Drop photo to fit' }
      setDragTargetTemplateCell(null)
    }
  }

  const handleCanvasDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
    setIsDraggingFile(false)
    dragTemplateRef.current = { cell: null, label: 'Drop photo to fit' }
    setDragTargetTemplateCell(null)
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDraggingFile(false)
    dragTemplateRef.current = { cell: null, label: 'Drop photo to fit' }
    setDragTargetTemplateCell(null)
    if ((activeTab === 'collage' || (activeTab === 'templates' && templatePhotoEditMode)) && collage) return

    if (isTemplateQuickReplaceActive && collage) {
      const hitCell = hitTestTemplateCell(e.clientX, e.clientY)
      const draggedCellRaw = e.dataTransfer.getData(COLLAGE_CELL_DRAG_MIME)
      if (draggedCellRaw !== '' && hitCell !== null) {
        const sourceIndex = Number(draggedCellRaw)
        if (Number.isInteger(sourceIndex) && sourceIndex >= 0 && sourceIndex !== hitCell) {
          const nextPhotos = swapCollagePhotos(collage.photos, sourceIndex, hitCell)
          const nextCollage = { ...collage, photos: nextPhotos }
          void renderCollageImage(nextCollage).then((rendered) => {
            setSelectedCollageCell(hitCell)
            setCollage(nextCollage, rendered, true)
          })
        }
        return
      }
      if (e.dataTransfer.files?.length && hitCell !== null) {
        void applyTemplateCellFiles(e.dataTransfer.files, hitCell)
        return
      }
    }

    const file = e.dataTransfer.files?.[0]
    if (!file) return
    onDropFile(file)
  }

  const hasChanges = hasPendingAdjustments(adjustments, filter, frame)
  const isTextSelected = Boolean(
    texts.some((t) => t.id === selectedId || t.groupId === selectedId) ||
      textGraphics.some((g) => g.id === selectedId || g.groupId === selectedId),
  )
  const showTextToolbar = Boolean(
    image &&
      !isCropping &&
      !isMosaicMode &&
      !isCutoutMode &&
      !isBlurMode &&
      collageZoomEditCell === null &&
      (isTextSelected || (activeTab === 'text' && selectedCollageCell === null)),
  )
  const selectedOverlay = useMemo(
    () => overlayImages.find((item) => item.id === selectedId) ?? null,
    [overlayImages, selectedId],
  )
  const showOverlayElementToolbar = Boolean(
    image &&
      !showTextToolbar &&
      !isCropping &&
      !isMosaicMode &&
      !isCutoutMode &&
      !isBlurMode &&
      collageZoomEditCell === null &&
      selectedOverlay,
  )
  const showImageEditToolbar = Boolean(
    image &&
      !showTextToolbar &&
      !showOverlayElementToolbar &&
      !isCropping &&
      !isMosaicMode &&
      !isCutoutMode &&
      !isBlurMode &&
      collageZoomEditCell === null &&
      collage &&
      selectedCollageCell !== null &&
      !isCollageCellDeleted(collage, selectedCollageCell) &&
      (activeTab === 'collage' ||
        activeTab === 'templates' ||
        activeTab === 'adjust' ||
        activeTab === 'filters' ||
        activeTab === 'frames' ||
        Boolean(collage.activeStaticTemplateId)),
  )
  const showBackgroundToolbar = Boolean(
    image &&
      !showTextToolbar &&
      !showOverlayElementToolbar &&
      !showImageEditToolbar &&
      !isCropping &&
      !isMosaicMode &&
      !isCutoutMode &&
      !isBlurMode &&
      collageZoomEditCell === null &&
      collage &&
      selectedBackground,
  )
  const displayZoomPct =
    zoom === 'fit'
      ? Math.round(layoutRef.current.scale * 100)
      : Math.round(zoom * 100)

  const stepZoom = (delta: number) => {
    const current = zoom === 'fit' ? layoutRef.current.scale : zoom
    const next = Math.min(3, Math.max(0.15, Number((current + delta).toFixed(2))))
    setZoom(next)
  }

  return (
    <div className="relative flex min-h-0 min-w-0 w-full max-w-full flex-1 flex-col overflow-hidden bg-slate-100 dark:bg-[#0b0d12]">
      <input
        ref={templateReplaceInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        onChange={handleTemplateReplaceInputChange}
        className="hidden"
      />
      {showTextToolbar && <TextToolbar />}
      {showOverlayElementToolbar && <OverlayElementToolbar />}
      {showImageEditToolbar && <ImageEditToolbar />}
      {showBackgroundToolbar && <BackgroundEditToolbar />}
      <div
        ref={containerRef}
        onDragOver={handleCanvasDragOver}
        onDragLeave={handleCanvasDragLeave}
        onDrop={handleDrop}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget && selectedBackground) {
            setSelectedBackground(false)
          }
        }}
        className="relative min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain"
      >
      <div
        className={image ? 'relative mx-auto' : 'hidden'}
        style={{ width: overlaySize.width, height: overlaySize.height }}
      >
        {isTemplateLoading && image && imageBox.width > 0 && (
          <div
            role="status"
            aria-live="polite"
            aria-label="Applying template"
            className="absolute z-40 flex items-center justify-center rounded-sm bg-slate-950/35 backdrop-blur-[2px]"
            style={{
              left: imageBox.left,
              top: imageBox.top,
              width: imageBox.width,
              height: imageBox.height,
            }}
          >
            <div className="flex items-center gap-2 rounded-full border border-white/30 bg-slate-950/75 px-4 py-2 text-sm font-semibold text-white shadow-lg">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              Applying template…
            </div>
          </div>
        )}
        {image && imageBox.width > 0 && (
          <div
            aria-hidden="true"
            style={{
              left: imageBox.left,
              top: imageBox.top,
              width: imageBox.width,
              height: imageBox.height,
              backgroundImage:
                'linear-gradient(45deg, rgba(148,163,184,0.22) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.22) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.22) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.22) 75%)',
              backgroundSize: '16px 16px',
              backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0',
            }}
            className="pointer-events-none absolute bg-white dark:bg-slate-900"
          />
        )}
        <div
          ref={templateWrapRef}
          className="relative"
          onPointerDown={(e) => {
            if (!collage || isCropping || isMosaicMode || isCutoutMode || isBlurMode || collageZoomEditCell !== null) {
              templateClickStartRef.current = null
              return
            }
            const canvas = fabricRef.current
            const hasTarget = Boolean(canvas?.findTarget(e.nativeEvent).target)
            if (!isTemplateQuickReplaceActive) {
              templateClickStartRef.current = null
              if (!hasTarget) {
                const el = canvasElRef.current
                if (el && imageBox.width > 0 && imageBox.height > 0) {
                  const rect = el.getBoundingClientRect()
                  const lx = e.clientX - rect.left
                  const ly = e.clientY - rect.top
                  const insideImage =
                    lx >= imageBox.left &&
                    lx <= imageBox.left + imageBox.width &&
                    ly >= imageBox.top &&
                    ly <= imageBox.top + imageBox.height
                  if (insideImage && collage) {
                    const px = ((lx - imageBox.left) / imageBox.width) * collage.width
                    const py = ((ly - imageBox.top) / imageBox.height) * collage.height
                    const resolved = resolveTemplateDefinition(collage)
                    if (!hitCanvasRef.current) {
                      hitCanvasRef.current = document.createElement('canvas')
                    }
                    const hCtx = hitCanvasRef.current.getContext('2d')
                    if (hCtx && resolved.cells.length > 0) {
                      const deletedSet = new Set(collage.deletedCells ?? [])
                      const ordered = resolved.cells
                        .map((cell, index) => ({
                          cell,
                          index,
                          geom: resolveCollageCellGeometry(
                            collage,
                            cell,
                            resolved.cells,
                            resolved.strokeMode,
                            resolved.isStaticTemplate,
                          ),
                        }))
                        .filter(({ index }) => !deletedSet.has(index))
                        .sort((a, b) => (a.cell.zIndex ?? 0) - (b.cell.zIndex ?? 0) || a.index - b.index)
                      let hitCell: number | null = null
                      for (let i = ordered.length - 1; i >= 0; i--) {
                        if (hCtx.isPointInPath(ordered[i].geom.pixelPath2D, px, py)) {
                          hitCell = ordered[i].index
                          break
                        }
                      }
                      if (hitCell !== null && collage.photos[hitCell]) {
                        setSelectedId(null)
                        setSelectedCollageCell(hitCell)
                        return
                      }
                    }
                  }
                  setSelectedBackground(insideImage)
                }
              }
              return
            }
            templateClickStartRef.current = { x: e.clientX, y: e.clientY, hadTarget: hasTarget }
            if (hasTarget) return

            // Flush any pending wheel zoom before starting drag
            let baseCollage = collage
            if (templateWheelTimerRef.current !== null && templateWheelDraftRef.current) {
              window.clearTimeout(templateWheelTimerRef.current)
              templateWheelTimerRef.current = null
              const draft = templateWheelDraftRef.current
              templateWheelDraftRef.current = null
              baseCollage = {
                ...collage,
                photos: { ...collage.photos, [draft.cellIndex]: draft.photo },
              }
            }

            const hitCell = hitTestTemplateCell(e.clientX, e.clientY)
            if (hitCell === null) {
              const el = canvasElRef.current
              if (el && imageBox.width > 0 && imageBox.height > 0) {
                const rect = el.getBoundingClientRect()
                const lx = e.clientX - rect.left
                const ly = e.clientY - rect.top
                const insideImage =
                  lx >= imageBox.left &&
                  lx <= imageBox.left + imageBox.width &&
                  ly >= imageBox.top &&
                  ly <= imageBox.top + imageBox.height
                if (canvas?.getActiveObject()) {
                  canvas.discardActiveObject()
                  canvas.requestRenderAll()
                }
                setSelectedBackground(insideImage)
              }
              return
            }
            const photo = baseCollage.photos[hitCell]
            if (canvas?.getActiveObject()) {
              canvas.discardActiveObject()
              canvas.requestRenderAll()
            }
            setSelectedId(null)
            setSelectedCollageCell(hitCell)
            if (!photo || isCollageCellLocked(baseCollage, hitCell)) return

            const resolved = resolveTemplateDefinition(baseCollage)
            const cell = resolved.cells[hitCell]
            if (!cell) return
            const geom = resolveCollageCellGeometry(
              baseCollage,
              cell,
              resolved.cells,
              resolved.strokeMode,
              true,
            )
            const { maxPanX, maxPanY } = computeCellCoverDrawMetrics(geom.pixelBBox, photo)
            e.currentTarget.setPointerCapture(e.pointerId)
            templateDragStateRef.current = {
              cellIndex: hitCell,
              startClientX: e.clientX,
              startClientY: e.clientY,
              startOffsetX: photo.offsetX,
              startOffsetY: photo.offsetY,
              maxPanX,
              maxPanY,
              pixelBBox: geom.pixelBBox,
              moved: false,
              isSwapping: false,
              swapTarget: null,
              latestPhoto: photo,
              originalCollage: baseCollage,
              cellCount: resolved.cells.length,
            }
          }}
          onPointerMove={(e) => {
            const drag = templateDragStateRef.current
            if (drag) {
              const originPhoto = drag.originalCollage.photos[drag.cellIndex]
              if (!originPhoto) return
              const dxScreen = e.clientX - drag.startClientX
              const dyScreen = e.clientY - drag.startClientY
              if (!drag.moved && Math.hypot(dxScreen, dyScreen) <= 4) return
              const justStarted = !drag.moved
              drag.moved = true

              const canSwap = drag.cellCount > 1
              const hoveredIdx = canSwap ? hitTestTemplateCell(e.clientX, e.clientY) : drag.cellIndex

              // Cross-cell drag-and-drop swap directly on Template canvas
              if (canSwap && hoveredIdx !== null && hoveredIdx !== drag.cellIndex) {
                if (!drag.isSwapping) {
                  drag.isSwapping = true
                  setCollageLivePreview(null)
                  setTemplateSwapGhostSrc(originPhoto.src)
                }
                if (drag.swapTarget !== hoveredIdx) {
                  drag.swapTarget = hoveredIdx
                  const label = drag.originalCollage.photos[hoveredIdx]
                    ? `Swap with #${hoveredIdx + 1}`
                    : `Move to #${hoveredIdx + 1}`
                  setDragTargetTemplateCell(hoveredIdx)
                  setDragTemplateLabel(label)
                }
                const el = canvasElRef.current
                const ghost = templateSwapGhostRef.current
                if (el && ghost) {
                  const rect = el.getBoundingClientRect()
                  ghost.style.transform = `translate3d(${e.clientX - rect.left}px, ${e.clientY - rect.top}px, 0) translate(-50%, -50%)`
                }
                return
              }

              if (drag.isSwapping) {
                if (drag.swapTarget !== null) {
                  drag.swapTarget = null
                  setDragTargetTemplateCell(null)
                }
                if (hoveredIdx === drag.cellIndex) {
                  drag.isSwapping = false
                  setTemplateSwapGhostSrc(null)
                  setCollageLivePreview({ cellIndex: drag.cellIndex, photo: drag.latestPhoto })
                } else {
                  const el = canvasElRef.current
                  const ghost = templateSwapGhostRef.current
                  if (el && ghost) {
                    const rect = el.getBoundingClientRect()
                    ghost.style.transform = `translate3d(${e.clientX - rect.left}px, ${e.clientY - rect.top}px, 0) translate(-50%, -50%)`
                  }
                  return
                }
              }

              // Within slot: live 60/120 FPS SVG pan
              if (drag.maxPanX <= 0 && drag.maxPanY <= 0) return
              const safeScale = imageBox.width / Math.max(1, drag.originalCollage.width)
              const dxCanvas = dxScreen / (safeScale || 1)
              const dyCanvas = dyScreen / (safeScale || 1)
              const nextOffsetX =
                drag.maxPanX > 0
                  ? Math.max(-1, Math.min(1, drag.startOffsetX + dxCanvas / drag.maxPanX))
                  : 0
              const nextOffsetY =
                drag.maxPanY > 0
                  ? Math.max(-1, Math.min(1, drag.startOffsetY + dyCanvas / drag.maxPanY))
                  : 0
              const nextPhoto: CollageCellPhoto = {
                ...originPhoto,
                offsetX: nextOffsetX,
                offsetY: nextOffsetY,
              }
              drag.latestPhoto = nextPhoto
              if (justStarted || !templateLiveImgElRef.current) {
                setCollageLivePreview({ cellIndex: drag.cellIndex, photo: nextPhoto })
              } else {
                applyTemplateLiveAttrs(drag.pixelBBox, nextPhoto)
              }
              return
            }

            if (!isTemplateQuickReplaceActive) {
              if (hoveredTemplateCell !== null) setHoveredTemplateCell(null)
              return
            }
            const canvas = fabricRef.current
            const hasTarget = Boolean(canvas?.findTarget(e.nativeEvent).target)
            if (hasTarget) {
              if (hoveredTemplateCell !== null) setHoveredTemplateCell(null)
              return
            }
            const hit = hitTestTemplateCell(e.clientX, e.clientY)
            if (hit !== hoveredTemplateCell) setHoveredTemplateCell(hit)
          }}
          onPointerUp={(e) => {
            const drag = templateDragStateRef.current
            if (!drag) return
            templateDragStateRef.current = null
            setTemplateSwapGhostSrc(null)
            setDragTargetTemplateCell(null)
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId)
            }

            if (drag.isSwapping) {
              setCollageLivePreview(null)
              const targetIdx = drag.swapTarget
              if (targetIdx !== null && targetIdx !== drag.cellIndex) {
                const nextPhotos = swapCollagePhotos(
                  drag.originalCollage.photos,
                  drag.cellIndex,
                  targetIdx,
                )
                setSelectedCollageCell(targetIdx)
                commitTemplateCollage({ ...drag.originalCollage, photos: nextPhotos }, true)
              }
              return
            }

            if (drag.moved) {
              if (drag.maxPanX > 0 || drag.maxPanY > 0) {
                commitTemplateCollage(
                  {
                    ...drag.originalCollage,
                    photos: {
                      ...drag.originalCollage.photos,
                      [drag.cellIndex]: drag.latestPhoto,
                    },
                  },
                  true,
                )
              } else {
                setCollageLivePreview(null)
              }
              return
            }
          }}
          onPointerCancel={(e) => {
            const drag = templateDragStateRef.current
            if (!drag) return
            templateDragStateRef.current = null
            setTemplateSwapGhostSrc(null)
            setDragTargetTemplateCell(null)
            setCollageLivePreview(null)
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId)
            }
          }}
          onPointerLeave={() => {
            if (hoveredTemplateCell !== null && !templateDragStateRef.current) {
              setHoveredTemplateCell(null)
            }
          }}
          onDoubleClick={(e) => {
            if (!isTemplateQuickReplaceActive || !collage) return
            const canvas = fabricRef.current
            if (canvas?.findTarget(e.nativeEvent).target) return
            const hit = hitTestTemplateCell(e.clientX, e.clientY)
            if (hit !== null && collage.photos[hit] && !isCollageCellLocked(collage, hit)) {
              setCollageZoomEditCell(hit)
            }
          }}
          onClick={(e) => {
            const start = templateClickStartRef.current
            templateClickStartRef.current = null
            if (!isTemplateQuickReplaceActive || !start || start.hadTarget) return
            if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 5) return
            const canvas = fabricRef.current
            if (canvas?.findTarget(e.nativeEvent).target) return
            const hit = hitTestTemplateCell(e.clientX, e.clientY)
            if (hit !== null) {
              setSelectedId(null)
              setSelectedCollageCell(hit)
              if (collage && isCollageCellLocked(collage, hit)) return
              if (!collage?.photos[hit]) {
                openTemplateCellReplacePicker(hit)
                return
              }
              const now = Date.now()
              const prev = templateLastTapRef.current
              if (prev && prev.cell === hit && now - prev.time < 320 && collage?.photos[hit]) {
                templateLastTapRef.current = null
                setCollageZoomEditCell(hit)
              } else {
                templateLastTapRef.current = { cell: hit, time: now }
              }
            }
          }}
          style={{
            cursor:
              isTemplateQuickReplaceActive && hoveredTemplateCell !== null ? 'grab' : undefined,
          }}
        >
          <canvas ref={canvasElRef} className="block" />
        </div>

        {showOverlayElementToolbar && selectedOverlay && image && imageBox.width > 0 && (
          <OverlayElementFloatingPill
            item={selectedOverlay}
            imageBox={imageBox}
            imageNaturalWidth={image.width}
          />
        )}

        {showBackgroundToolbar && imageBox.width > 0 && (
          <BackgroundReplaceOverlay imageBox={imageBox} />
        )}

        {isTemplateQuickReplaceActive && collage && (
          <TemplatePhotoReplaceOverlay
            collage={collage}
            imageBox={imageBox}
            hoveredCell={hoveredTemplateCell}
            selectedCell={selectedCollageCell}
            dragTargetCell={dragTargetTemplateCell}
            dragLabel={dragTemplateLabel}
            hideActions={Boolean(collageLivePreview || templateSwapGhostSrc)}
            onReplaceCell={openTemplateCellReplacePicker}
          />
        )}

        {isTemplateQuickReplaceActive && collage && collageLivePreview && (
          <CollageLiveCellPreview
            collage={collage}
            imageBox={imageBox}
            preview={collageLivePreview}
            liveImageRef={templateLiveImgElRef}
          />
        )}

        {templateSwapGhostSrc && (
          <div
            ref={templateSwapGhostRef}
            style={{ left: 0, top: 0, transform: 'translate3d(-9999px, -9999px, 0)' }}
            className="pointer-events-none absolute z-40 h-14 w-14 overflow-hidden rounded-xl border-2 border-teal-500 bg-white shadow-xl ring-4 ring-teal-500/20 will-change-transform"
          >
            <img
              src={templateSwapGhostSrc}
              alt="Moving photo"
              className="h-full w-full object-cover opacity-95"
            />
          </div>
        )}

        {image &&
          (activeTab === 'collage' || (activeTab === 'templates' && templatePhotoEditMode)) &&
          collage &&
          !isCropping &&
          !isMosaicMode &&
          !isCutoutMode &&
          !isBlurMode &&
          collageZoomEditCell === null &&
          imageBox.width > 0 && (
            <CollageCanvasOverlay
              imageBox={imageBox}
              scale={imageBox.width / Math.max(1, image.width)}
              isTemplatePhotoEdit={activeTab === 'templates' && templatePhotoEditMode}
              onDoneTemplatePhotoEdit={() => setTemplatePhotoEditMode(false)}
            />
          )}

        {image &&
          collage &&
          !collage.activeStaticTemplateId &&
          activeTab !== 'collage' &&
          !(activeTab === 'templates' && templatePhotoEditMode) &&
          !isCropping &&
          !isMosaicMode &&
          !isCutoutMode &&
          !isBlurMode &&
          collageZoomEditCell === null &&
          imageBox.width > 0 && <CollageEmptySlotsOverlay imageBox={imageBox} />}

        {image && collage && collageZoomEditCell !== null && imageBox.width > 0 && (
          <CellZoomEditOverlay key={collageZoomEditCell} imageBox={imageBox} />
        )}

        {image && isCutoutMode && imageBox.width > 0 && (
          <CutoutCanvasOverlay imageBox={imageBox} previewSrc={previewSrc} />
        )}

        {image && isBlurMode && imageBox.width > 0 && (
          <BlurCanvasOverlay imageBox={imageBox} previewSrc={previewSrc} />
        )}

        {image && isCropping && (
          <svg
            width={overlaySize.width}
            height={overlaySize.height}
            className="pointer-events-none absolute inset-0"
          >
            <path
              ref={svgScrimPathRef}
              fill="rgba(0, 0, 0, 0.58)"
              fillRule="evenodd"
            />
            <g ref={svgGridGroupRef} stroke="rgba(255, 255, 255, 0.4)" strokeWidth="1">
              <line />
              <line />
              <line />
              <line />
            </g>
            <path
              ref={svgOutlinePathRef}
              fill="none"
              stroke="#ffffff"
              strokeWidth="2"
            />
          </svg>
        )}

        {image && isMosaicMode && imageBox.width > 0 && (
          <div
            style={{
              left: imageBox.left,
              top: imageBox.top,
              width: imageBox.width,
              height: imageBox.height,
            }}
            className="absolute z-20 overflow-hidden"
          >
            <canvas
              ref={mosaicOverlayRef}
              onPointerDown={handleMosaicPointerDown}
              onPointerMove={handleMosaicPointerMove}
              onPointerUp={handleMosaicPointerUp}
              onPointerCancel={handleMosaicPointerUp}
              onPointerLeave={() => {
                setMosaicCursor((prev) => (prev.visible ? { ...prev, visible: false } : prev))
              }}
              style={{ width: imageBox.width, height: imageBox.height }}
              className="block touch-none cursor-none"
            />
            {mosaicCursor.visible && (
              <div
                style={{
                  left: mosaicCursor.x,
                  top: mosaicCursor.y,
                  width: mosaicBrushSize,
                  height: mosaicBrushSize,
                }}
                className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-sm ${
                  mosaicBrushMode === 'add'
                    ? 'border-white ring-1 ring-teal-600'
                    : 'border-rose-400 ring-1 ring-slate-900/60'
                }`}
              />
            )}
          </div>
        )}
      </div>

      {image && isMosaicMode && (
        <div className="pointer-events-none sticky bottom-12 left-0 right-0 z-10 flex justify-center px-3 sm:bottom-14 sm:px-4">
          <div className="rounded-full border border-teal-200 bg-white/95 px-3 py-1 text-center text-[11px] font-medium text-slate-700 shadow-sm backdrop-blur-md dark:border-teal-500/40 dark:bg-slate-900/95 dark:text-slate-200">
            {mosaicApplying
              ? 'Applying mosaic...'
              : mosaicBrushMode === 'add'
                ? 'Drag on the image to paint mosaic, then click Apply'
                : 'Drag on the image to erase mosaic'}
          </div>
        </div>
      )}

      {mosaicError && (
        <div role="alert" className="pointer-events-auto absolute bottom-16 left-1/2 z-30 -translate-x-1/2 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800 shadow dark:bg-rose-950 dark:text-rose-100">
          {mosaicError}
          <button type="button" className="ml-2 font-semibold underline" onClick={() => setMosaicError(null)}>Dismiss</button>
        </div>
      )}

      {/* Bottom Floating Workspace Controls: Image Specs, Compare, Zoom */}
      {image && (
        <div
          className={`pointer-events-none sticky left-0 right-0 z-10 flex items-center justify-end px-2 sm:bottom-3 sm:justify-between sm:px-4 ${
            showImageEditToolbar || showBackgroundToolbar || showOverlayElementToolbar
              ? 'bottom-16'
              : 'bottom-2'
          }`}
        >
          <div className="pointer-events-auto hidden items-center gap-2 rounded-lg border border-slate-200/90 bg-white/90 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-300 sm:flex">
            <span className="tabular-nums">
              {image.width} × {image.height} px
            </span>
          </div>

          <div className="pointer-events-auto ml-auto flex items-center gap-1 rounded-full border border-slate-200/90 bg-white/95 px-1.5 py-0.5 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 sm:gap-1.5 sm:rounded-lg sm:p-1">
            {hasChanges && (
              <>
                <button
                  type="button"
                  onMouseDown={() => setIsComparing(true)}
                  onMouseUp={() => setIsComparing(false)}
                  onMouseLeave={() => setIsComparing(false)}
                  onTouchStart={() => setIsComparing(true)}
                  onTouchEnd={() => setIsComparing(false)}
                  title="Hold to compare original"
                  className={`flex h-6 cursor-pointer items-center gap-1 rounded-full px-2 text-[11px] font-semibold transition sm:h-7 sm:gap-1.5 sm:rounded-md ${
                    isComparing
                      ? 'bg-teal-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Original</span>
                </button>
                <span className="h-3.5 w-px bg-slate-200 dark:bg-slate-700 sm:h-4" />
              </>
            )}

            <button
              type="button"
              onClick={() => stepZoom(-0.15)}
              title="Zoom out"
              aria-label="Zoom out"
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 sm:h-7 sm:w-7 sm:rounded-md"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom('fit')}
              title="Fit to screen"
              className="flex h-6 min-w-[38px] cursor-pointer items-center justify-center rounded-full px-1 text-[11px] font-semibold tabular-nums text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 sm:h-7 sm:min-w-[46px] sm:rounded-md sm:px-1.5"
            >
              {zoom === 'fit' ? `Fit` : `${displayZoomPct}%`}
            </button>
            <button
              type="button"
              onClick={() => stepZoom(0.15)}
              title="Zoom in"
              aria-label="Zoom in"
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 sm:h-7 sm:w-7 sm:rounded-md"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(zoom === 'fit' ? 1 : 'fit')}
              title={zoom === 'fit' ? 'View 100%' : 'Fit to screen'}
              aria-label="Toggle fit zoom"
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 sm:h-7 sm:w-7 sm:rounded-md"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Empty State Upload Dropzone */}
      {!image && (
        <EmptyUploadStage
          activeTab={activeTab}
          isDraggingFile={isDraggingFile}
          loadingSampleSrc={loadingSampleSrc}
          onUploadClick={onUploadClick}
          onSelectSample={onSelectSample}
        />
      )}
      </div>
    </div>
  )
}
