'use client'

import Link from 'next/link'
import {
  Download,
  FlipHorizontal2,
  FlipVertical2,
  Image as ImageIcon,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Shapes,
  Trash2,
  Type,
  Undo2,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import {
  Canvas as FabricCanvas,
  FabricImage,
  Rect,
  StaticCanvas,
  Textbox,
  type FabricObject,
} from 'fabric'
import { ThemeToggle } from '@/components/ThemeToggle'
import { createFabricShape, ShapeIcon, shapeOptions } from '@/lib/shapes'
import {
  useEditorStore,
  type EditorTab,
  type ShapeObject,
  type ShapeType,
  type StrokeStyle,
  type TextAlign,
  type TextObject,
} from '@/store/editorStore'

type TaggedObject = FabricObject & {
  data?: { kind: 'text' | 'shape' | 'crop'; id?: string }
}

type FilterPreset = 'none' | 'grayscale' | 'sepia' | 'invert' | 'warm' | 'cool'

type ImageAdjustments = {
  brightness: number
  contrast: number
  saturation: number
  blur: number
  opacity: number
  preset: FilterPreset
}

const defaultAdjustments: ImageAdjustments = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  blur: 0,
  opacity: 100,
  preset: 'none',
}

const cropAspectPresets: Array<{ id: string; label: string; ratio: number | null }> = [
  { id: 'free', label: 'Free', ratio: null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '3:2', label: '3:2', ratio: 3 / 2 },
  { id: '9:16', label: '9:16', ratio: 9 / 16 },
  { id: '4:5', label: '4:5', ratio: 4 / 5 },
]

const filterPresets: Array<{ id: FilterPreset; label: string }> = [
  { id: 'none', label: 'Original' },
  { id: 'grayscale', label: 'Grayscale' },
  { id: 'sepia', label: 'Sepia' },
  { id: 'invert', label: 'Invert' },
  { id: 'warm', label: 'Warm' },
  { id: 'cool', label: 'Cool' },
]

const fontFamilies = [
  { label: 'Sans-Serif', value: 'Inter, sans-serif' },
  { label: 'Serif', value: 'Georgia, serif' },
  { label: 'Monospace', value: 'Courier New, monospace' },
  { label: 'Cursive', value: 'Comic Sans MS, cursive' },
  { label: 'Display (Impact)', value: 'Impact, sans-serif' },
  { label: 'Classic (Times)', value: 'Times New Roman, serif' },
  { label: 'Trebuchet', value: 'Trebuchet MS, sans-serif' },
]

const fontSizes = [12, 14, 16, 18, 22, 28, 32, 36, 48, 64, 72, 96]

const colorPalette = [
  '#0f172a',
  '#ffffff',
  '#ef4444',
  '#f97316',
  '#eab308',
  '#10b981',
  '#06b6d4',
  '#3b82f6',
  '#6366f1',
  '#a855f7',
  '#ec4899',
  '#64748b',
]

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Failed to load image'))
    img.src = src
  })
}

function getImageLayout(
  imgWidth: number,
  imgHeight: number,
  stageWidth: number,
  stageHeight: number,
) {
  const padding = 48
  const availW = Math.max(100, stageWidth - padding)
  const availH = Math.max(100, stageHeight - padding)
  const fitScale = Math.min(availW / imgWidth, availH / imgHeight, 1)
  const displayWidth = imgWidth * fitScale
  const displayHeight = imgHeight * fitScale
  const left = (stageWidth - displayWidth) / 2
  const top = (stageHeight - displayHeight) / 2
  return { fitScale, displayWidth, displayHeight, left, top }
}

function buildFilterString(adj: ImageAdjustments): string {
  const parts = [
    `brightness(${adj.brightness}%)`,
    `contrast(${adj.contrast}%)`,
    `saturate(${adj.saturation}%)`,
    `blur(${adj.blur}px)`,
  ]
  if (adj.preset === 'grayscale') parts.push('grayscale(100%)')
  if (adj.preset === 'sepia') parts.push('sepia(100%)')
  if (adj.preset === 'invert') parts.push('invert(100%)')
  if (adj.preset === 'warm') parts.push('sepia(35%) saturate(130%)')
  if (adj.preset === 'cool') parts.push('hue-rotate(18deg) saturate(110%)')
  return parts.join(' ')
}

function hasPendingAdjustments(adj: ImageAdjustments): boolean {
  return (
    adj.brightness !== 100 ||
    adj.contrast !== 100 ||
    adj.saturation !== 100 ||
    adj.blur !== 0 ||
    adj.opacity !== 100 ||
    adj.preset !== 'none'
  )
}

async function renderAdjustedDataUrl(
  src: string,
  width: number,
  height: number,
  adj: ImageAdjustments,
): Promise<string> {
  const imgEl = await loadHtmlImage(src)
  const offscreen = document.createElement('canvas')
  offscreen.width = width
  offscreen.height = height
  const ctx = offscreen.getContext('2d')
  if (!ctx) return src
  ctx.globalAlpha = adj.opacity / 100
  ctx.filter = buildFilterString(adj)
  ctx.drawImage(imgEl, 0, 0, width, height)
  return offscreen.toDataURL('image/png')
}

export function ImageEditor() {
  const image = useEditorStore((s) => s.image)
  const texts = useEditorStore((s) => s.texts)
  const shapes = useEditorStore((s) => s.shapes)
  const selectedId = useEditorStore((s) => s.selectedId)
  const activeTab = useEditorStore((s) => s.activeTab)
  const history = useEditorStore((s) => s.history)
  const future = useEditorStore((s) => s.future)
  const setActiveTab = useEditorStore((s) => s.setActiveTab)
  const setSelectedId = useEditorStore((s) => s.setSelectedId)
  const loadImage = useEditorStore((s) => s.loadImage)
  const commitState = useEditorStore((s) => s.commitState)
  const addText = useEditorStore((s) => s.addText)
  const updateText = useEditorStore((s) => s.updateText)
  const addShape = useEditorStore((s) => s.addShape)
  const updateShape = useEditorStore((s) => s.updateShape)
  const deleteSelected = useEditorStore((s) => s.deleteSelected)
  const undo = useEditorStore((s) => s.undo)
  const redo = useEditorStore((s) => s.redo)

  const [stageSize, setStageSize] = useState({ width: 900, height: 600 })
  const [isCropping, setIsCropping] = useState(false)
  const [cropAspect, setCropAspect] = useState<number | null>(null)
  const [resizeWidth, setResizeWidth] = useState(0)
  const [resizeHeight, setResizeHeight] = useState(0)
  const [lockAspect, setLockAspect] = useState(true)
  const [adjustments, setAdjustments] = useState<ImageAdjustments>(defaultAdjustments)
  const [previewSrc, setPreviewSrc] = useState<string | null>(null)
  const [exportFormat, setExportFormat] = useState<'png' | 'jpeg'>('png')
  const [isExporting, setIsExporting] = useState(false)
  const [isDraggingFile, setIsDraggingFile] = useState(false)

  // Text state
  const [fontFamily, setFontFamily] = useState('Inter, sans-serif')
  const [fontSize, setFontSize] = useState(32)
  const [fontWeight, setFontWeight] = useState<'normal' | 'bold'>('normal')
  const [fontStyle, setFontStyle] = useState<'normal' | 'italic'>('normal')
  const [underline, setUnderline] = useState(false)
  const [textAlign, setTextAlign] = useState<TextAlign>('left')
  const [textColor, setTextColor] = useState('#0f172a')

  // Shape state
  const [selectedShapeType, setSelectedShapeType] = useState<ShapeType>('rectangle')
  const [shapeFill, setShapeFill] = useState('#6366f1')
  const [shapeStroke, setShapeStroke] = useState('#0f172a')
  const [shapeStrokeWidth, setShapeStrokeWidth] = useState(2)
  const [shapeStrokeStyle, setShapeStrokeStyle] = useState<StrokeStyle>('solid')

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasElRef = useRef<HTMLCanvasElement | null>(null)
  const fabricRef = useRef<FabricCanvas | null>(null)
  const cropRectRef = useRef<Rect | null>(null)
  const cropAspectRef = useRef<number | null>(cropAspect)
  const applyingRef = useRef(false)
  const cachedFabricImgRef = useRef<{ src: string; instance: FabricImage } | null>(null)
  const layoutRef = useRef({ fitScale: 1, displayWidth: 0, displayHeight: 0, left: 0, top: 0 })
  const textsRef = useRef<TextObject[]>(texts)
  const shapesRef = useRef<ShapeObject[]>(shapes)
  const selectedIdRef = useRef<string | null>(selectedId)

  useEffect(() => {
    textsRef.current = texts
  }, [texts])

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
    if (image) {
      setResizeWidth(image.width)
      setResizeHeight(image.height)
    }
  }, [image])

  // Generate live preview when adjustments change
  useEffect(() => {
    if (!image || !hasPendingAdjustments(adjustments)) {
      setPreviewSrc(null)
      return
    }
    let cancelled = false
    const timer = window.setTimeout(async () => {
      const nextPreview = await renderAdjustedDataUrl(
        image.src,
        image.width,
        image.height,
        adjustments,
      )
      if (!cancelled) setPreviewSrc(nextPreview)
    }, 60)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [image, adjustments])

  // Keep Fabric canvas sized to fixed container
  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const update = () => {
      const width = container.clientWidth || 900
      const height = container.clientHeight || 600
      setStageSize({ width, height })
      fabricRef.current?.setDimensions({ width, height })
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

      if (kind === 'text') {
        setActiveTab('text')
        const found = textsRef.current.find((t) => t.id === id)
        if (found) {
          setFontFamily(found.fontFamily)
          setFontSize(found.fontSize)
          setFontWeight(found.fontWeight)
          setFontStyle(found.fontStyle)
          setUnderline(found.underline)
          setTextAlign(found.textAlign)
          setTextColor(found.fill)
        }
      } else if (kind === 'shape') {
        setActiveTab('shape')
        const found = shapesRef.current.find((sh) => sh.id === id)
        if (found) {
          setSelectedShapeType(found.type)
          setShapeFill(found.fill)
          setShapeStroke(found.stroke)
          setShapeStrokeWidth(found.strokeWidth)
          setShapeStrokeStyle(found.strokeStyle)
        }
      }
    }

    const handleObjectModified = (target: FabricObject | undefined) => {
      if (applyingRef.current || !target) return
      const tagged = target as TaggedObject
      if (!tagged.data) return
      const { fitScale, left: imgLeft, top: imgTop } = layoutRef.current
      const safeScale = fitScale || 1

      if (tagged.data.kind === 'crop') {
        clampCropRect(tagged)
        return
      }

      const { kind, id } = tagged.data
      if (kind === 'text' && id && tagged instanceof Textbox) {
        const scaleX = tagged.scaleX ?? 1
        const scaleY = tagged.scaleY ?? 1
        const baseFontSize = Number(tagged.fontSize ?? 32)
        const scaledFontSize =
          Math.abs(scaleY - 1) > 0.01 ? Math.max(8, Math.round(baseFontSize * scaleY)) : baseFontSize
        const displayWidth = Math.max(40, (tagged.width ?? 160) * scaleX)
        tagged.set({ scaleX: 1, scaleY: 1, fontSize: scaledFontSize, width: displayWidth })
        const naturalFontSize = Math.max(8, Math.round(scaledFontSize / safeScale))
        setFontSize(naturalFontSize)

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
      }
    }

    const clampCropRect = (target: FabricObject | undefined) => {
      const tagged = target as TaggedObject | undefined
      if (!tagged || tagged.data?.kind !== 'crop') return
      const { left: imgLeft, top: imgTop, displayWidth, displayHeight } = layoutRef.current
      if (!displayWidth || !displayHeight) return

      const maxRight = imgLeft + displayWidth
      const maxBottom = imgTop + displayHeight
      let curW = Math.max(16, (tagged.width ?? 100) * (tagged.scaleX ?? 1))
      let curH = Math.max(16, (tagged.height ?? 100) * (tagged.scaleY ?? 1))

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
      const clampedLeft = Math.min(Math.max(tagged.left ?? imgLeft, imgLeft), maxRight - clampedW)
      const clampedTop = Math.min(Math.max(tagged.top ?? imgTop, imgTop), maxBottom - clampedH)

      tagged.set({
        left: clampedLeft,
        top: clampedTop,
        width: clampedW,
        height: clampedH,
        scaleX: 1,
        scaleY: 1,
      })
    }

    canvas.on('selection:created', syncSelection)
    canvas.on('selection:updated', syncSelection)
    canvas.on('selection:cleared', () => {
      if (!applyingRef.current) setSelectedId(null)
    })
    canvas.on('object:moving', (e) => clampCropRect(e.target))
    canvas.on('object:scaling', (e) => clampCropRect(e.target))
    canvas.on('object:modified', (e) => handleObjectModified(e.target))
    canvas.on('text:editing:exited', (e) => handleObjectModified(e.target))

    return () => {
      canvas.dispose()
      fabricRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Render image, shapes, texts, and crop box without blinking
  useEffect(() => {
    const canvas = fabricRef.current
    if (!canvas) return
    let cancelled = false

    const renderScene = async () => {
      if (!image) {
        applyingRef.current = true
        canvas.clear()
        cropRectRef.current = null
        cachedFabricImgRef.current = null
        canvas.requestRenderAll()
        applyingRef.current = false
        return
      }

      const activeSrc = previewSrc ?? image.src
      let fabricImg: FabricImage

      // Load/clone image BEFORE clearing the canvas so there is zero blank-frame blink
      if (cachedFabricImgRef.current?.src === activeSrc) {
        fabricImg = await cachedFabricImgRef.current.instance.clone()
      } else {
        const loaded = await FabricImage.fromURL(activeSrc)
        if (cancelled) return
        cachedFabricImgRef.current = { src: activeSrc, instance: loaded }
        fabricImg = await loaded.clone()
      }
      if (cancelled) return

      const layout = getImageLayout(image.width, image.height, stageSize.width, stageSize.height)
      layoutRef.current = layout

      applyingRef.current = true
      canvas.clear()
      cropRectRef.current = null

      fabricImg.set({
        left: layout.left,
        top: layout.top,
        scaleX: layout.fitScale,
        scaleY: layout.fitScale,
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
          layout.fitScale,
          layout.left,
          layout.top,
          !isCropping,
        )
        canvas.add(shapeNode)
        if (!isCropping && sh.id === selectedIdRef.current) {
          canvas.setActiveObject(shapeNode)
        }
      })

      texts.forEach((item) => {
        const textNode = new Textbox(item.text, {
          left: layout.left + item.x * layout.fitScale,
          top: layout.top + item.y * layout.fitScale,
          width: Math.max(80, item.width * layout.fitScale),
          angle: item.rotation,
          fontSize: Math.max(8, item.fontSize * layout.fitScale),
          fontFamily: item.fontFamily,
          fontWeight: item.fontWeight,
          fontStyle: item.fontStyle,
          underline: item.underline,
          textAlign: item.textAlign,
          fill: item.fill,
          originX: 'left',
          originY: 'top',
          editable: !isCropping,
          selectable: !isCropping,
          evented: !isCropping,
          objectCaching: false,
          cornerStyle: 'circle',
          cornerSize: 9,
          cornerColor: '#ffffff',
          cornerStrokeColor: '#4f46e5',
          borderColor: '#4f46e5',
          borderScaleFactor: 1.5,
          transparentCorners: false,
          padding: 4,
        }) as TaggedObject
        textNode.data = { kind: 'text', id: item.id }
        canvas.add(textNode)

        if (!isCropping && item.id === selectedIdRef.current) {
          canvas.setActiveObject(textNode)
        }
      })

      if (isCropping) {
        let cropW = Math.max(32, layout.displayWidth * 0.8)
        let cropH = Math.max(32, layout.displayHeight * 0.8)
        if (cropAspect) {
          cropH = cropW / cropAspect
          if (cropH > layout.displayHeight * 0.85) {
            cropH = layout.displayHeight * 0.85
            cropW = cropH * cropAspect
          }
        }
        const cropRect = new Rect({
          left: layout.left + (layout.displayWidth - cropW) / 2,
          top: layout.top + (layout.displayHeight - cropH) / 2,
          width: cropW,
          height: cropH,
          fill: 'rgba(99, 102, 241, 0.14)',
          stroke: '#4f46e5',
          strokeWidth: 2,
          strokeDashArray: [6, 4],
          cornerColor: '#ffffff',
          cornerStrokeColor: '#4f46e5',
          cornerStyle: 'circle',
          cornerSize: 9,
          borderColor: '#4f46e5',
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
      }

      canvas.requestRenderAll()
      applyingRef.current = false
    }

    void renderScene()
    return () => {
      cancelled = true
    }
  }, [image, previewSrc, texts, shapes, stageSize, isCropping, cropAspect])

  // Sync programmatic selection changes without clearing the canvas
  useEffect(() => {
    const canvas = fabricRef.current
    if (!canvas || applyingRef.current || isCropping) return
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
  }, [selectedId, isCropping])

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const active = fabricRef.current?.getActiveObject()
      const editingText = active instanceof Textbox && active.isEditing
      if (editingText) return

      const mod = event.ctrlKey || event.metaKey
      const key = event.key.toLowerCase()

      if ((event.key === 'Delete' || event.key === 'Backspace') && selectedId && !isCropping) {
        event.preventDefault()
        deleteSelected(selectedId)
      } else if (mod && key === 'z') {
        event.preventDefault()
        if (event.shiftKey) redo()
        else undo()
      } else if (mod && key === 'y') {
        event.preventDefault()
        redo()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedId, isCropping, deleteSelected, undo, redo])

  const handleFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/')) return
      const reader = new FileReader()
      reader.onload = async () => {
        const src = typeof reader.result === 'string' ? reader.result : ''
        if (!src) return
        const img = await loadHtmlImage(src)
        setIsCropping(false)
        setAdjustments(defaultAdjustments)
        setPreviewSrc(null)
        loadImage({ src, width: img.naturalWidth, height: img.naturalHeight }, Boolean(image))
      }
      reader.readAsDataURL(file)
    },
    [image, loadImage],
  )

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
    e.target.value = ''
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDraggingFile(false)
    const file = e.dataTransfer.files?.[0]
    if (file) handleFile(file)
  }

  // Image actions
  const applyCrop = async () => {
    if (!image || !cropRectRef.current) return
    const crop = cropRectRef.current
    const { left: imgLeft, top: imgTop, fitScale } = layoutRef.current
    const safeScale = fitScale || 1

    const sx = Math.max(0, Math.round(((crop.left ?? imgLeft) - imgLeft) / safeScale))
    const sy = Math.max(0, Math.round(((crop.top ?? imgTop) - imgTop) / safeScale))
    const sw = Math.max(
      1,
      Math.min(image.width - sx, Math.round(crop.getScaledWidth() / safeScale)),
    )
    const sh = Math.max(
      1,
      Math.min(image.height - sy, Math.round(crop.getScaledHeight() / safeScale)),
    )

    const imgEl = await loadHtmlImage(image.src)
    const offscreen = document.createElement('canvas')
    offscreen.width = sw
    offscreen.height = sh
    const ctx = offscreen.getContext('2d')
    if (!ctx) return
    ctx.drawImage(imgEl, sx, sy, sw, sh, 0, 0, sw, sh)

    setIsCropping(false)
    commitState({
      image: { src: offscreen.toDataURL('image/png'), width: sw, height: sh },
      texts: texts.map((t) => ({ ...t, x: t.x - sx, y: t.y - sy })),
      shapes: shapes.map((shItem) => ({ ...shItem, x: shItem.x - sx, y: shItem.y - sy })),
    })
  }

  const handleWidthInput = (val: number) => {
    const nextW = Math.max(1, val)
    setResizeWidth(nextW)
    if (lockAspect && image && image.width > 0) {
      setResizeHeight(Math.max(1, Math.round((nextW / image.width) * image.height)))
    }
  }

  const handleHeightInput = (val: number) => {
    const nextH = Math.max(1, val)
    setResizeHeight(nextH)
    if (lockAspect && image && image.height > 0) {
      setResizeWidth(Math.max(1, Math.round((nextH / image.height) * image.width)))
    }
  }

  const applyResize = async () => {
    if (!image) return
    const targetW = Math.min(8000, Math.max(1, Math.round(resizeWidth)))
    const targetH = Math.min(8000, Math.max(1, Math.round(resizeHeight)))
    if (targetW === image.width && targetH === image.height) return

    const imgEl = await loadHtmlImage(image.src)
    const offscreen = document.createElement('canvas')
    offscreen.width = targetW
    offscreen.height = targetH
    const ctx = offscreen.getContext('2d')
    if (!ctx) return
    ctx.drawImage(imgEl, 0, 0, targetW, targetH)

    const scaleX = targetW / image.width
    const scaleY = targetH / image.height
    commitState({
      image: { src: offscreen.toDataURL('image/png'), width: targetW, height: targetH },
      texts: texts.map((t) => ({
        ...t,
        x: t.x * scaleX,
        y: t.y * scaleY,
        width: t.width * scaleX,
        fontSize: Math.max(8, Math.round(t.fontSize * scaleY)),
      })),
      shapes: shapes.map((s) => ({
        ...s,
        x: s.x * scaleX,
        y: s.y * scaleY,
        width: Math.max(10, s.width * scaleX),
        height: Math.max(10, s.height * scaleY),
      })),
    })
  }

  const rotateImage = async (degrees: 90 | -90) => {
    if (!image) return
    setIsCropping(false)
    const imgEl = await loadHtmlImage(image.src)
    const nextW = image.height
    const nextH = image.width
    const offscreen = document.createElement('canvas')
    offscreen.width = nextW
    offscreen.height = nextH
    const ctx = offscreen.getContext('2d')
    if (!ctx) return

    ctx.translate(nextW / 2, nextH / 2)
    ctx.rotate((degrees * Math.PI) / 180)
    ctx.drawImage(imgEl, -image.width / 2, -image.height / 2)

    commitState({
      image: { src: offscreen.toDataURL('image/png'), width: nextW, height: nextH },
    })
  }

  const flipImage = async (direction: 'horizontal' | 'vertical') => {
    if (!image) return
    setIsCropping(false)
    const imgEl = await loadHtmlImage(image.src)
    const offscreen = document.createElement('canvas')
    offscreen.width = image.width
    offscreen.height = image.height
    const ctx = offscreen.getContext('2d')
    if (!ctx) return

    ctx.translate(
      direction === 'horizontal' ? image.width : 0,
      direction === 'vertical' ? image.height : 0,
    )
    ctx.scale(direction === 'horizontal' ? -1 : 1, direction === 'vertical' ? -1 : 1)
    ctx.drawImage(imgEl, 0, 0)

    commitState({
      image: { src: offscreen.toDataURL('image/png'), width: image.width, height: image.height },
    })
  }

  const applyAdjustments = async () => {
    if (!image || !hasPendingAdjustments(adjustments)) return
    const nextSrc = await renderAdjustedDataUrl(image.src, image.width, image.height, adjustments)
    setAdjustments(defaultAdjustments)
    setPreviewSrc(null)
    commitState({ image: { src: nextSrc, width: image.width, height: image.height } })
  }

  // Text & Shape actions
  const handleAddText = () => {
    if (!image) return
    setIsCropping(false)
    const nextSize = fontSize || Math.max(18, Math.round(Math.min(image.width, image.height) * 0.06))
    addText({
      id: `text-${Date.now()}`,
      x: Math.max(10, image.width / 2 - 120),
      y: Math.max(10, image.height / 2 - nextSize / 2),
      width: Math.min(image.width * 0.8, 280),
      rotation: 0,
      text: 'Double-click to edit',
      fontSize: nextSize,
      fontFamily,
      fontWeight,
      fontStyle,
      underline,
      textAlign,
      fill: textColor,
    })
  }

  const handleAddShape = (type: ShapeType) => {
    if (!image) return
    setIsCropping(false)
    setSelectedShapeType(type)
    const size = Math.max(60, Math.round(Math.min(image.width, image.height) * 0.22))
    addShape({
      id: `shape-${Date.now()}`,
      type,
      x: Math.max(10, image.width / 2 - size / 2),
      y: Math.max(10, image.height / 2 - size / 2),
      width: size,
      height: type === 'line' ? Math.max(16, Math.round(size * 0.15)) : size,
      rotation: 0,
      fill: shapeFill,
      stroke: shapeStroke,
      strokeWidth: shapeStrokeWidth,
      strokeStyle: shapeStrokeStyle,
    })
  }

  const selectedText = texts.find((t) => t.id === selectedId)
  const selectedShape = shapes.find((s) => s.id === selectedId)

  const handleDownload = async () => {
    if (!image || isExporting) return
    setIsExporting(true)
    try {
      const sourceToExport = previewSrc ?? image.src
      const exportEl = document.createElement('canvas')
      exportEl.width = image.width
      exportEl.height = image.height
      const staticCanvas = new StaticCanvas(exportEl, {
        width: image.width,
        height: image.height,
        backgroundColor: exportFormat === 'jpeg' ? '#ffffff' : undefined,
      })

      const fabricImg = await FabricImage.fromURL(sourceToExport)
      fabricImg.set({ left: 0, top: 0, originX: 'left', originY: 'top' })
      staticCanvas.add(fabricImg)

      shapes.forEach((sh) => {
        staticCanvas.add(createFabricShape(sh, 1, 0, 0, false))
      })

      texts.forEach((item) => {
        const textNode = new Textbox(item.text, {
          left: item.x,
          top: item.y,
          width: item.width,
          angle: item.rotation,
          fontSize: item.fontSize,
          fontFamily: item.fontFamily,
          fontWeight: item.fontWeight,
          fontStyle: item.fontStyle,
          underline: item.underline,
          textAlign: item.textAlign,
          fill: item.fill,
          originX: 'left',
          originY: 'top',
        })
        staticCanvas.add(textNode)
      })

      staticCanvas.renderAll()
      const dataUrl = staticCanvas.toDataURL({
        format: exportFormat,
        quality: 0.92,
        multiplier: 1,
      })
      staticCanvas.dispose()

      const link = document.createElement('a')
      link.href = dataUrl
      link.download = `edited-image.${exportFormat === 'jpeg' ? 'jpg' : 'png'}`
      link.click()
    } finally {
      setIsExporting(false)
    }
  }

  const tabs: Array<{ id: EditorTab; label: string }> = [
    { id: 'image', label: 'Image' },
    { id: 'text', label: 'Text' },
    { id: 'shape', label: 'Shape' },
  ]

  return (
    <main className="flex h-screen flex-col overflow-hidden bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileInput}
        className="hidden"
      />

      {/* Top Header with Common Controls: Upload, Undo/Redo, Rotate, Flip, Theme, Download */}
      <header className="shrink-0 border-b border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex h-14 items-center justify-between gap-2 px-3 sm:h-16 sm:px-6">
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/"
              className="flex items-center gap-2 text-sm font-bold tracking-tight text-slate-900 transition hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs">
                <ImageIcon className="h-4 w-4" />
              </span>
              <span className="hidden sm:inline">Image Editor</span>
            </Link>
            <span className="hidden h-5 w-px bg-slate-200 dark:bg-slate-700 sm:inline-block" />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:px-3"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{image ? 'Replace' : 'Upload'}</span>
            </button>
          </div>

          {/* Desktop Common Actions Bar */}
          <div className="hidden items-center gap-1 rounded-xl border border-slate-200 bg-slate-50/90 p-1 shadow-2xs dark:border-slate-700 dark:bg-slate-800/80 md:flex">
            <button
              type="button"
              title="Undo (Ctrl+Z)"
              disabled={!history.length}
              onClick={() => {
                setIsCropping(false)
                undo()
              }}
              className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-white hover:shadow-2xs disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Undo</span>
            </button>
            <button
              type="button"
              title="Redo (Ctrl+Y)"
              disabled={!future.length}
              onClick={() => {
                setIsCropping(false)
                redo()
              }}
              className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-white hover:shadow-2xs disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Redo2 className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Redo</span>
            </button>
            <span className="mx-0.5 h-4 w-px bg-slate-200 dark:bg-slate-700" />
            <button
              type="button"
              title="Rotate Left 90°"
              disabled={!image}
              onClick={() => rotateImage(-90)}
              className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-white hover:shadow-2xs disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">-90°</span>
            </button>
            <button
              type="button"
              title="Rotate Right 90°"
              disabled={!image}
              onClick={() => rotateImage(90)}
              className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-white hover:shadow-2xs disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">+90°</span>
            </button>
            <span className="mx-0.5 h-4 w-px bg-slate-200 dark:bg-slate-700" />
            <button
              type="button"
              title="Flip Horizontal"
              disabled={!image}
              onClick={() => flipImage('horizontal')}
              className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-white hover:shadow-2xs disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Flip H</span>
            </button>
            <button
              type="button"
              title="Flip Vertical"
              disabled={!image}
              onClick={() => flipImage('vertical')}
              className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-white hover:shadow-2xs disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <FlipVertical2 className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Flip V</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <ThemeToggle />
            <div className="flex items-center overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs dark:border-slate-700 dark:bg-slate-800">
              <select
                value={exportFormat}
                onChange={(e) => setExportFormat(e.target.value as 'png' | 'jpeg')}
                disabled={!image}
                aria-label="Export format"
                className="h-9 cursor-pointer bg-transparent px-2 text-xs font-semibold text-slate-700 focus:outline-none disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 sm:px-2.5"
              >
                <option value="png" className="dark:bg-slate-800">PNG</option>
                <option value="jpeg" className="dark:bg-slate-800">JPG</option>
              </select>
              <button
                type="button"
                disabled={!image || isExporting}
                onClick={handleDownload}
                className="flex h-9 cursor-pointer items-center gap-1.5 bg-indigo-600 px-3 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40 sm:px-3.5"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{isExporting ? 'Exporting...' : 'Download'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Secondary Toolbar */}
        <div className="flex items-center justify-around border-t border-slate-100 bg-slate-50/70 px-2 py-1 dark:border-slate-800 dark:bg-slate-900/80 md:hidden">
          <button
            type="button"
            title="Undo"
            disabled={!history.length}
            onClick={() => {
              setIsCropping(false)
              undo()
            }}
            className="flex h-8 cursor-pointer items-center justify-center rounded-lg px-2.5 text-slate-700 disabled:opacity-40 dark:text-slate-200"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Redo"
            disabled={!future.length}
            onClick={() => {
              setIsCropping(false)
              redo()
            }}
            className="flex h-8 cursor-pointer items-center justify-center rounded-lg px-2.5 text-slate-700 disabled:opacity-40 dark:text-slate-200"
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Rotate Left 90°"
            disabled={!image}
            onClick={() => rotateImage(-90)}
            className="flex h-8 cursor-pointer items-center justify-center rounded-lg px-2.5 text-slate-700 disabled:opacity-40 dark:text-slate-200"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Rotate Right 90°"
            disabled={!image}
            onClick={() => rotateImage(90)}
            className="flex h-8 cursor-pointer items-center justify-center rounded-lg px-2.5 text-slate-700 disabled:opacity-40 dark:text-slate-200"
          >
            <RotateCw className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Flip Horizontal"
            disabled={!image}
            onClick={() => flipImage('horizontal')}
            className="flex h-8 cursor-pointer items-center justify-center rounded-lg px-2.5 text-slate-700 disabled:opacity-40 dark:text-slate-200"
          >
            <FlipHorizontal2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Flip Vertical"
            disabled={!image}
            onClick={() => flipImage('vertical')}
            className="flex h-8 cursor-pointer items-center justify-center rounded-lg px-2.5 text-slate-700 disabled:opacity-40 dark:text-slate-200"
          >
            <FlipVertical2 className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Workspace: Responsive (Bottom Tools on Mobile, Left Vertical Sidebar on Desktop) */}
      <div className="flex flex-1 flex-col-reverse overflow-hidden md:flex-row">
        <aside className="flex h-[42vh] w-full shrink-0 border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 md:h-auto md:w-[340px] md:border-r md:border-t-0">
          {/* Vertical Tab Rail */}
          <nav
            aria-label="Editor tools"
            className="flex w-16 shrink-0 flex-col gap-1.5 border-r border-slate-200 bg-slate-50/80 p-1.5 dark:border-slate-800 dark:bg-slate-950 md:w-[68px]"
          >
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.id !== 'image' && isCropping) setIsCropping(false)
                  setActiveTab(tab.id)
                }}
                className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl py-3 text-[11px] font-semibold transition ${
                  activeTab === tab.id
                    ? 'bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:text-indigo-400 dark:ring-slate-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                }`}
              >
                {tab.id === 'image' ? (
                  <ImageIcon className="h-4 w-4" />
                ) : tab.id === 'text' ? (
                  <Type className="h-4 w-4" />
                ) : (
                  <Shapes className="h-4 w-4" />
                )}
                {tab.label}
              </button>
            ))}
          </nav>

          {/* Active Sidebar Panel */}
          <div className="flex-1 overflow-y-auto p-4">
            {!image ? (
              <div className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                Upload an image to enable Image, Text, and Shape tools.
              </div>
            ) : activeTab === 'image' ? (
              <div className="flex flex-col gap-6">
                {/* 1. Crop with Aspect Ratios */}
                <section className="flex flex-col gap-2.5">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Crop & Aspect Ratio
                  </h2>
                  <div className="grid grid-cols-4 gap-1.5">
                    {cropAspectPresets.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setCropAspect(preset.ratio)
                          if (!isCropping) setIsCropping(true)
                        }}
                        className={`cursor-pointer rounded-lg border py-1.5 text-[11px] font-semibold transition ${
                          cropAspect === preset.ratio
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  {!isCropping ? (
                    <button
                      type="button"
                      onClick={() => setIsCropping(true)}
                      className="w-full cursor-pointer whitespace-nowrap rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                    >
                      Start Crop
                    </button>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={applyCrop}
                        className="cursor-pointer whitespace-nowrap rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                      >
                        Apply Crop
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsCropping(false)}
                        className="cursor-pointer whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </section>

                {/* 2. Resize */}
                <section className="flex flex-col gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Resize
                    </h2>
                    <span className="text-[11px] text-slate-400">
                      {image.width}×{image.height}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col gap-1">
                      <label htmlFor="resize-w" className="text-[11px] text-slate-500">
                        Width
                      </label>
                      <input
                        id="resize-w"
                        type="number"
                        min={1}
                        max={8000}
                        value={resizeWidth}
                        onChange={(e) => handleWidthInput(Number(e.target.value))}
                        className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="resize-h" className="text-[11px] text-slate-500">
                        Height
                      </label>
                      <input
                        id="resize-h"
                        type="number"
                        min={1}
                        max={8000}
                        value={resizeHeight}
                        onChange={(e) => handleHeightInput(Number(e.target.value))}
                        className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { label: '50%', fn: () => handleWidthInput(Math.round(image.width * 0.5)) },
                      { label: '75%', fn: () => handleWidthInput(Math.round(image.width * 0.75)) },
                      { label: '1080p', fn: () => handleWidthInput(1080) },
                      { label: '1920p', fn: () => handleWidthInput(1920) },
                    ].map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={p.fn}
                        className="cursor-pointer whitespace-nowrap rounded-lg border border-slate-200 bg-white py-1.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={lockAspect}
                      onChange={(e) => setLockAspect(e.target.checked)}
                      className="rounded border-slate-300 accent-indigo-600"
                    />
                    Lock aspect ratio
                  </label>
                  <button
                    type="button"
                    onClick={applyResize}
                    className="w-full cursor-pointer whitespace-nowrap rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-700"
                  >
                    Apply Resize
                  </button>
                </section>

                {/* 3. Adjustments & Filters */}
                <section className="flex flex-col gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Adjustments & Filters
                  </h2>

                  <div className="grid grid-cols-3 gap-1.5">
                    {filterPresets.map((fp) => (
                      <button
                        key={fp.id}
                        type="button"
                        onClick={() => setAdjustments((a) => ({ ...a, preset: fp.id }))}
                        className={`cursor-pointer rounded-lg border py-1.5 text-[11px] font-semibold transition ${
                          adjustments.preset === fp.id
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {fp.label}
                      </button>
                    ))}
                  </div>

                  {[
                    {
                      label: 'Brightness',
                      value: adjustments.brightness,
                      min: 20,
                      max: 200,
                      unit: '%',
                      key: 'brightness' as const,
                    },
                    {
                      label: 'Contrast',
                      value: adjustments.contrast,
                      min: 20,
                      max: 200,
                      unit: '%',
                      key: 'contrast' as const,
                    },
                    {
                      label: 'Saturation',
                      value: adjustments.saturation,
                      min: 0,
                      max: 200,
                      unit: '%',
                      key: 'saturation' as const,
                    },
                    {
                      label: 'Blur',
                      value: adjustments.blur,
                      min: 0,
                      max: 16,
                      unit: 'px',
                      key: 'blur' as const,
                    },
                    {
                      label: 'Opacity',
                      value: adjustments.opacity,
                      min: 10,
                      max: 100,
                      unit: '%',
                      key: 'opacity' as const,
                    },
                  ].map((slider) => (
                    <div key={slider.key} className="flex flex-col gap-1">
                      <div className="flex justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300">
                        <span>{slider.label}</span>
                        <span>
                          {slider.value}
                          {slider.unit}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={slider.min}
                        max={slider.max}
                        value={slider.value}
                        onChange={(e) =>
                          setAdjustments((prev) => ({
                            ...prev,
                            [slider.key]: Number(e.target.value),
                          }))
                        }
                        className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-indigo-600 dark:bg-slate-700"
                      />
                    </div>
                  ))}

                  {hasPendingAdjustments(adjustments) && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={applyAdjustments}
                        className="cursor-pointer rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
                      >
                        Apply
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAdjustments(defaultAdjustments)
                          setPreviewSrc(null)
                        }}
                        className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        Reset
                      </button>
                    </div>
                  )}
                </section>
              </div>
            ) : activeTab === 'text' ? (
              <div className="flex flex-col gap-4">
                <button
                  type="button"
                  onClick={handleAddText}
                  className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Text
                </button>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="editor-font-family"
                    className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    Font Family
                  </label>
                  <select
                    id="editor-font-family"
                    value={fontFamily}
                    onChange={(e) => {
                      setFontFamily(e.target.value)
                      if (selectedText) updateText(selectedText.id, { fontFamily: e.target.value })
                    }}
                    className="h-9 w-full cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {fontFamilies.map((f) => (
                      <option key={f.value} value={f.value} style={{ fontFamily: f.value }}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="editor-font-size"
                    className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    Font Size
                  </label>
                  <select
                    id="editor-font-size"
                    value={fontSize}
                    onChange={(e) => {
                      const next = Number(e.target.value)
                      setFontSize(next)
                      if (selectedText) updateText(selectedText.id, { fontSize: next })
                    }}
                    className="h-9 w-full cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {fontSizes.map((s) => (
                      <option key={s} value={s}>
                        {s}px
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Style
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const next = fontWeight === 'bold' ? 'normal' : 'bold'
                        setFontWeight(next)
                        if (selectedText) updateText(selectedText.id, { fontWeight: next })
                      }}
                      className={`h-9 cursor-pointer rounded-lg border text-xs font-bold transition ${
                        fontWeight === 'bold'
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      B
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = fontStyle === 'italic' ? 'normal' : 'italic'
                        setFontStyle(next)
                        if (selectedText) updateText(selectedText.id, { fontStyle: next })
                      }}
                      className={`h-9 cursor-pointer rounded-lg border text-xs italic transition ${
                        fontStyle === 'italic'
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      I
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !underline
                        setUnderline(next)
                        if (selectedText) updateText(selectedText.id, { underline: next })
                      }}
                      className={`h-9 cursor-pointer rounded-lg border text-xs underline transition ${
                        underline
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      U
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Alignment
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['left', 'center', 'right'] as TextAlign[]).map((align) => (
                      <button
                        key={align}
                        type="button"
                        onClick={() => {
                          setTextAlign(align)
                          if (selectedText) updateText(selectedText.id, { textAlign: align })
                        }}
                        className={`h-9 cursor-pointer rounded-lg border text-xs font-semibold capitalize transition ${
                          textAlign === align
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {align}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Text Color
                  </span>
                  <div className="grid grid-cols-6 gap-1.5">
                    {colorPalette.map((color) => (
                      <button
                        key={color}
                        type="button"
                        title={color}
                        onClick={() => {
                          setTextColor(color)
                          if (selectedText) updateText(selectedText.id, { fill: color })
                        }}
                        className={`h-7 w-7 cursor-pointer rounded-full border border-slate-300 transition hover:scale-110 dark:border-slate-600 ${
                          textColor === color ? 'ring-2 ring-indigo-500 ring-offset-1' : ''
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                    <span>Custom</span>
                    <input
                      type="color"
                      value={textColor}
                      onChange={(e) => {
                        setTextColor(e.target.value)
                        if (selectedText) updateText(selectedText.id, { fill: e.target.value })
                      }}
                      className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent"
                    />
                  </div>
                </div>

                {selectedText && (
                  <button
                    type="button"
                    onClick={() => deleteSelected(selectedText.id)}
                    className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Selected Text
                  </button>
                )}
              </div>
            ) : (
              /* Shape Tab */
              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Click Shape to Add
                  </span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {shapeOptions.map((shape) => (
                      <button
                        key={shape.id}
                        type="button"
                        title={shape.label}
                        onClick={() => handleAddShape(shape.id)}
                        className={`flex h-10 cursor-pointer items-center justify-center rounded-lg border transition ${
                          selectedShapeType === shape.id
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400'
                            : 'border-transparent text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        <ShapeIcon type={shape.id} className="h-5 w-5" />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Fill Color
                  </span>
                  <div className="grid grid-cols-6 gap-1.5">
                    {colorPalette.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => {
                          setShapeFill(color)
                          if (selectedShape) updateShape(selectedShape.id, { fill: color })
                        }}
                        className={`h-7 w-7 cursor-pointer rounded-full border border-slate-300 transition hover:scale-110 dark:border-slate-600 ${
                          shapeFill === color ? 'ring-2 ring-indigo-500 ring-offset-1' : ''
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                  <div className="flex items-center justify-between pt-1 text-xs text-slate-600 dark:text-slate-400">
                    <span>Custom Fill</span>
                    <input
                      type="color"
                      value={shapeFill}
                      onChange={(e) => {
                        setShapeFill(e.target.value)
                        if (selectedShape) updateShape(selectedShape.id, { fill: e.target.value })
                      }}
                      className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Border Color
                  </span>
                  <div className="grid grid-cols-6 gap-1.5">
                    {colorPalette.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => {
                          setShapeStroke(color)
                          if (selectedShape) updateShape(selectedShape.id, { stroke: color })
                        }}
                        className={`h-7 w-7 cursor-pointer rounded-full border border-slate-300 transition hover:scale-110 dark:border-slate-600 ${
                          shapeStroke === color ? 'ring-2 ring-indigo-500 ring-offset-1' : ''
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                  <div className="flex items-center justify-between pt-1 text-xs text-slate-600 dark:text-slate-400">
                    <span>Custom Border</span>
                    <input
                      type="color"
                      value={shapeStroke}
                      onChange={(e) => {
                        setShapeStroke(e.target.value)
                        if (selectedShape) updateShape(selectedShape.id, { stroke: e.target.value })
                      }}
                      className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <label
                    htmlFor="shape-border-w"
                    className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    Border Width
                  </label>
                  <select
                    id="shape-border-w"
                    value={shapeStrokeWidth}
                    onChange={(e) => {
                      const w = Number(e.target.value)
                      setShapeStrokeWidth(w)
                      if (selectedShape) updateShape(selectedShape.id, { strokeWidth: w })
                    }}
                    className="h-9 w-full cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {[0, 1, 2, 3, 4, 6, 8, 12, 16, 20].map((w) => (
                      <option key={w} value={w}>
                        {w === 0 ? 'None' : `${w}px`}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Border Style
                  </span>
                  <div className="grid grid-cols-3 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800">
                    {(['solid', 'dashed', 'dotted'] as StrokeStyle[]).map((style) => (
                      <button
                        key={style}
                        type="button"
                        onClick={() => {
                          setShapeStrokeStyle(style)
                          if (selectedShape) updateShape(selectedShape.id, { strokeStyle: style })
                        }}
                        className={`h-8 cursor-pointer rounded text-xs font-bold capitalize transition ${
                          shapeStrokeStyle === style
                            ? 'bg-white text-indigo-600 shadow dark:bg-slate-700 dark:text-indigo-400'
                            : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                        }`}
                      >
                        {style}
                      </button>
                    ))}
                  </div>
                </div>

                {selectedShape && (
                  <button
                    type="button"
                    onClick={() => deleteSelected(selectedShape.id)}
                    className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Selected Shape
                  </button>
                )}
              </div>
            )}
          </div>
        </aside>

        {/* Fixed Plain White (or Dark) Canvas */}
        <div
          ref={containerRef}
          onDragOver={(e) => {
            e.preventDefault()
            setIsDraggingFile(true)
          }}
          onDragLeave={() => setIsDraggingFile(false)}
          onDrop={handleDrop}
          className="relative flex-1 overflow-hidden bg-white dark:bg-slate-950"
        >
          <canvas ref={canvasElRef} className="block h-full w-full" />

          {!image && (
            <div
              className={`absolute inset-0 flex flex-col items-center justify-center p-6 transition ${
                isDraggingFile ? 'bg-indigo-50/70 dark:bg-indigo-950/40' : ''
              }`}
            >
              <div className="flex max-w-sm flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 p-8 text-center dark:border-slate-700 dark:bg-slate-900/80">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Upload an image to start editing
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Drag and drop a PNG, JPG, or WEBP file here, or click below.
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 cursor-pointer rounded-lg bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
                >
                  Choose Image
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
