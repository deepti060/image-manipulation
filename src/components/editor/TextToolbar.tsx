'use client'

import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Group as GroupIcon,
  ImagePlus,
  Italic,
  Layers,
  Lock,
  Minus,
  Palette,
  PenLine,
  Plus,
  RotateCw,
  Search,
  Sparkles,
  Trash2,
  Underline,
  Ungroup,
  Unlock,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { ensureFontLoaded } from '@/lib/fontLoader'
import { findStaticCollageTemplate } from '@/lib/collageTemplates'
import { IMAGE_FILE_ACCEPT, isSupportedImageFile, readFileAsDataUrl } from '@/lib/imageFiles'
import { renderCollageImage } from '@/lib/imageProcessing/collage'
import { recolorSvgMarkup } from '@/lib/svgTextTemplateParser'
import { FONT_FAMILIES } from '@/lib/textTemplates'
import { useEditorStore } from '@/store/editorStore'
import type {
  CollageState,
  EditorSnapshot,
  GraphicColorSlot,
  TextAlign,
  TextGraphicObject,
  TextObject,
  TextShadowConfig,
} from '@/types/editor'
import { ColorPickerGrid } from './ui/ColorPickerGrid'
import { RangeSlider } from './ui/RangeSlider'

const TEMPLATE_BG_SWATCHES = [
  '#fdf2f5',
  '#ffffff',
  '#0f172a',
  '#fef3c7',
  '#ecfdf5',
  '#eff6ff',
  '#f3e8ff',
]

type PopoverKey =
  | 'font'
  | 'size'
  | 'color'
  | 'graphicColor'
  | 'align'
  | 'transform'
  | 'shadow'
  | 'edit'
  | 'layers'
  | 'bg'
  | 'alignPage'
  | 'lineHeight'
  | 'letterSpacing'
  | 'highlight'
  | 'transparency'
  | null

const HIGHLIGHT_SWATCHES = ['#fef08a', '#fbcfe8', '#bbf7d0', '#bae6fd', '#ddd6fe', '#fed7aa', '#0f172a', '#ffffff']

function parseHighlightColor(raw?: string): { hex: string; opacity: number } {
  if (!raw) return { hex: '#fef08a', opacity: 100 }
  if (/^#[0-9a-f]{6}$/i.test(raw)) return { hex: raw, opacity: 100 }
  const match = raw.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i)
  if (!match) return { hex: '#fef08a', opacity: 100 }
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')
  const hex = `#${toHex(Number(match[1]))}${toHex(Number(match[2]))}${toHex(Number(match[3]))}`
  const alpha = match[4] !== undefined ? Number(match[4]) : 1
  return { hex, opacity: Math.round(Math.max(0, Math.min(1, alpha)) * 100) }
}

function buildHighlightColor(hex: string, opacityPct: number): string {
  const clean = hex.replace('#', '')
  if (!/^[0-9a-f]{6}$/i.test(clean)) return hex
  const a = Math.max(0, Math.min(100, opacityPct)) / 100
  if (a >= 0.995) return `#${clean}`
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(2))})`
}

function toggleTextCase(text: string): string {
  if (!text) return text
  const isUpper = text === text.toUpperCase() && text !== text.toLowerCase()
  const isLower = text === text.toLowerCase() && text !== text.toUpperCase()
  if (isUpper) return text.toLowerCase()
  if (isLower) return text.replace(/\b\w/g, (ch) => ch.toUpperCase())
  return text.toUpperCase()
}

type AlignPageTarget = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom'

function estimateTextBlockHeight(t: TextObject): number {
  const lines = Math.max(1, (t.text || ' ').split('\n').length)
  return lines * t.fontSize * 1.25
}

function computeSelectionBounds(
  selectedText: TextObject | null,
  selectedGraphic: TextGraphicObject | null,
  groupTexts: TextObject[],
  groupGraphics: TextGraphicObject[],
): { x: number; y: number; width: number; height: number } | null {
  if (selectedText) {
    return {
      x: selectedText.x,
      y: selectedText.y,
      width: selectedText.width,
      height: estimateTextBlockHeight(selectedText),
    }
  }
  if (selectedGraphic) {
    return {
      x: selectedGraphic.x,
      y: selectedGraphic.y,
      width: selectedGraphic.width,
      height: selectedGraphic.height,
    }
  }
  if (groupTexts.length === 0 && groupGraphics.length === 0) return null
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  groupTexts.forEach((t) => {
    minX = Math.min(minX, t.x)
    minY = Math.min(minY, t.y)
    maxX = Math.max(maxX, t.x + t.width)
    maxY = Math.max(maxY, t.y + estimateTextBlockHeight(t))
  })
  groupGraphics.forEach((g) => {
    minX = Math.min(minX, g.x)
    minY = Math.min(minY, g.y)
    maxX = Math.max(maxX, g.x + g.width)
    maxY = Math.max(maxY, g.y + g.height)
  })
  if (!Number.isFinite(minX)) return null
  return { x: minX, y: minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) }
}

const SIZE_PRESETS = [14, 24, 36, 48, 72, 96, 124]

function computeGroupBoundsCenter(
  groupTexts: TextObject[],
  groupGraphics: TextGraphicObject[],
): { cx: number; cy: number } {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  groupTexts.forEach((t) => {
    const h = t.fontSize * 1.2
    minX = Math.min(minX, t.x)
    minY = Math.min(minY, t.y)
    maxX = Math.max(maxX, t.x + t.width)
    maxY = Math.max(maxY, t.y + h)
  })
  groupGraphics.forEach((g) => {
    minX = Math.min(minX, g.x)
    minY = Math.min(minY, g.y)
    maxX = Math.max(maxX, g.x + g.width)
    maxY = Math.max(maxY, g.y + g.height)
  })

  if (!Number.isFinite(minX)) return { cx: 0, cy: 0 }
  return { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 }
}

function rotatePointAround(
  px: number,
  py: number,
  cx: number,
  cy: number,
  deltaDeg: number,
): { x: number; y: number } {
  const rad = (deltaDeg * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const dx = px - cx
  const dy = py - cy
  return {
    x: cx + dx * cos - dy * sin,
    y: cy + dx * sin + dy * cos,
  }
}

export function TextToolbar() {
  const image = useEditorStore((s) => s.image)
  const collage = useEditorStore((s) => s.collage)
  const texts = useEditorStore((s) => s.texts)
  const textGraphics = useEditorStore((s) => s.textGraphics)
  const shapes = useEditorStore((s) => s.shapes)
  const ungroupedGroupIds = useEditorStore((s) => s.ungroupedGroupIds)
  const adjustments = useEditorStore((s) => s.adjustments)
  const filter = useEditorStore((s) => s.filter)
  const frame = useEditorStore((s) => s.frame)
  const selectedId = useEditorStore((s) => s.selectedId)
  const textDraft = useEditorStore((s) => s.textDraft)

  const setCollage = useEditorStore((s) => s.setCollage)
  const setSelectedId = useEditorStore((s) => s.setSelectedId)
  const setTextDraft = useEditorStore((s) => s.setTextDraft)
  const updateText = useEditorStore((s) => s.updateText)
  const updateTextGraphic = useEditorStore((s) => s.updateTextGraphic)
  const updateTextGroup = useEditorStore((s) => s.updateTextGroup)
  const ungroupTemplate = useEditorStore((s) => s.ungroupTemplate)
  const regroupTemplate = useEditorStore((s) => s.regroupTemplate)
  const deleteSelected = useEditorStore((s) => s.deleteSelected)
  const pushHistorySnapshot = useEditorStore((s) => s.pushHistorySnapshot)
  const textEffectsPanelOpen = useEditorStore((s) => s.textEffectsPanelOpen)
  const setTextEffectsPanelOpen = useEditorStore((s) => s.setTextEffectsPanelOpen)

  const [openPopover, setOpenPopover] = useState<PopoverKey>(null)
  const [hoverTip, setHoverTip] = useState<{ label: string; x: number; y: number } | null>(null)
  const [fontSearch, setFontSearch] = useState('')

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
  const [graphicSlotState, setGraphicSlotState] = useState<{ forId: string | null; slot: number | 'all' }>({
    forId: null,
    slot: 0,
  })
  const [colorTextState, setColorTextState] = useState<{ forId: string | null; textId: string | 'all' }>({
    forId: null,
    textId: 'all',
  })
  const toolbarRef = useRef<HTMLDivElement | null>(null)
  const bgImageInputRef = useRef<HTMLInputElement | null>(null)
  const dragSnapshotRef = useRef<EditorSnapshot | null>(null)
  const bgRenderSeqRef = useRef(0)
  const bgRafRef = useRef<number | null>(null)
  const pendingBgRef = useRef<CollageState | null>(null)

  useEffect(() => {
    return () => {
      if (bgRafRef.current !== null) {
        cancelAnimationFrame(bgRafRef.current)
        bgRafRef.current = null
      }
    }
  }, [])

  const activeStaticTpl = collage?.activeStaticTemplateId
    ? findStaticCollageTemplate(collage.activeStaticTemplateId)
    : undefined
  const canEditCollageBg = Boolean(collage)

  const handleTemplateBgChange = (hex: string, commit = false) => {
    if (!collage) return
    const nextCollage: CollageState = { ...collage, borderColor: hex, backgroundImageSrc: undefined }
    if (!commit) {
      pendingBgRef.current = nextCollage
      if (bgRafRef.current !== null) return
      bgRafRef.current = requestAnimationFrame(() => {
        bgRafRef.current = null
        const latest = pendingBgRef.current
        if (!latest) return
        const seq = ++bgRenderSeqRef.current
        void renderCollageImage(latest, { preview: true }).then((rendered) => {
          if (seq !== bgRenderSeqRef.current) return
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
    const seq = ++bgRenderSeqRef.current
    void renderCollageImage(nextCollage).then((rendered) => {
      if (seq !== bgRenderSeqRef.current) return
      setCollage(nextCollage, rendered, true)
    })
  }

  const handleTemplateBgImageFile = async (e: ChangeEvent<HTMLInputElement>) => {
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
      const seq = ++bgRenderSeqRef.current
      void renderCollageImage(nextCollage).then((rendered) => {
        if (seq !== bgRenderSeqRef.current) return
        setCollage(nextCollage, rendered, true)
      })
    } catch {
      // Ignore unreadable image
    }
  }

  const handleRemoveTemplateBgImage = () => {
    if (!collage || !collage.backgroundImageSrc) return
    const nextCollage: CollageState = { ...collage, backgroundImageSrc: undefined }
    const seq = ++bgRenderSeqRef.current
    void renderCollageImage(nextCollage).then((rendered) => {
      if (seq !== bgRenderSeqRef.current) return
      setCollage(nextCollage, rendered, true)
    })
  }

  const selectedGraphicSlot = graphicSlotState.forId === selectedId ? graphicSlotState.slot : 0
  const selectedColorTextId = colorTextState.forId === selectedId ? colorTextState.textId : 'all'
  const setSelectedGraphicSlot = (slot: number | 'all') =>
    setGraphicSlotState({ forId: selectedId, slot })
  const setSelectedColorTextId = (textId: string | 'all') =>
    setColorTextState({ forId: selectedId, textId })

  const selectedText = texts.find((t) => t.id === selectedId) ?? null
  const selectedGraphic = textGraphics.find((g) => g.id === selectedId) ?? null

  const groupTexts = useMemo(
    () => (selectedId && !selectedText && !selectedGraphic ? texts.filter((t) => t.groupId === selectedId) : []),
    [texts, selectedId, selectedText, selectedGraphic],
  )
  const groupGraphics = useMemo(
    () =>
      selectedId && !selectedText && !selectedGraphic
        ? textGraphics.filter((g) => g.groupId === selectedId)
        : [],
    [textGraphics, selectedId, selectedText, selectedGraphic],
  )
  const isGroupSelected = groupTexts.length + groupGraphics.length > 0
  const isGraphicOnly = Boolean(selectedGraphic && !selectedText)
  const activeGraphic: TextGraphicObject | null =
    selectedGraphic ?? (isGroupSelected ? (groupGraphics[0] ?? null) : null)
  const hasTextControl = isGroupSelected ? groupTexts.length > 0 : !isGraphicOnly
  const hasSelection = Boolean(selectedText || selectedGraphic || isGroupSelected)
  const totalLayers = texts.length + textGraphics.length

  const memberGroupId = selectedText?.groupId ?? selectedGraphic?.groupId ?? null
  const memberGroupCount = memberGroupId
    ? texts.filter((t) => t.groupId === memberGroupId).length +
      textGraphics.filter((g) => g.groupId === memberGroupId).length
    : 0
  const canRegroup = Boolean(
    memberGroupId && memberGroupCount >= 2 && ungroupedGroupIds.includes(memberGroupId),
  )
  const canBackToGroup = Boolean(
    memberGroupId && memberGroupCount >= 2 && !ungroupedGroupIds.includes(memberGroupId),
  )

  const activePopover =
    (openPopover === 'edit' && !selectedText && !(isGroupSelected && groupTexts.length > 0)) ||
    (openPopover === 'graphicColor' && !activeGraphic)
      ? null
      : openPopover

  useEffect(() => {
    if (!activePopover) return
    const onPointerDown = (e: PointerEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        if (dragSnapshotRef.current) {
          pushHistorySnapshot(dragSnapshotRef.current)
          dragSnapshotRef.current = null
        }
        setOpenPopover(null)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (dragSnapshotRef.current) {
          pushHistorySnapshot(dragSnapshotRef.current)
          dragSnapshotRef.current = null
        }
        setOpenPopover(null)
      }
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [activePopover, pushHistorySnapshot])

  const startDragSnapshot = () => {
    if (!hasSelection) return
    dragSnapshotRef.current = {
      image,
      collage,
      texts,
      textGraphics,
      shapes,
      ungroupedGroupIds,
      adjustments: { ...adjustments },
      filter: { ...filter },
      frame: { ...frame },
    }
  }

  const endDragSnapshot = () => {
    if (dragSnapshotRef.current) {
      pushHistorySnapshot(dragSnapshotRef.current)
      dragSnapshotRef.current = null
    }
  }

  const primaryText = selectedText ?? (isGroupSelected ? (groupTexts[0] ?? null) : null)
  const fontFamily = primaryText?.fontFamily ?? textDraft.fontFamily
  const activeFontLabel =
    FONT_FAMILIES.find((f) => f.value === fontFamily)?.label ??
    fontFamily.split(',')[0].replace(/['"]/g, '')
  const filteredFonts = useMemo(() => {
    const q = fontSearch.trim().toLowerCase()
    if (!q) return FONT_FAMILIES
    return FONT_FAMILIES.filter(
      (f) => f.label.toLowerCase().includes(q) || f.category.toLowerCase().includes(q),
    )
  }, [fontSearch])
  const fontSize = primaryText?.fontSize ?? textDraft.fontSize
  const fontWeight = primaryText?.fontWeight ?? textDraft.fontWeight
  const fontStyle = primaryText?.fontStyle ?? textDraft.fontStyle
  const underline = primaryText?.underline ?? textDraft.underline
  const textAlign = primaryText?.textAlign ?? textDraft.textAlign

  const colorTargetText =
    isGroupSelected && selectedColorTextId !== 'all'
      ? (groupTexts.find((t) => t.id === selectedColorTextId) ?? primaryText)
      : primaryText
  const color = colorTargetText?.fill ?? textDraft.fill

  const opacity = primaryText?.opacity ?? activeGraphic?.opacity ?? textDraft.opacity
  const rotation = Math.round(
    primaryText?.rotation ?? activeGraphic?.rotation ?? textDraft.rotation,
  )
  const shadow = primaryText?.shadow ?? activeGraphic?.shadow ?? textDraft.shadow

  const graphicSlots = activeGraphic?.colorSlots ?? []
  const safeSlotIdx =
    selectedGraphicSlot === 'all'
      ? 'all'
      : Math.min(Math.max(0, selectedGraphicSlot), Math.max(0, graphicSlots.length - 1))
  const graphicColorPreview =
    activeGraphic?.baseSvgMarkup && graphicSlots.length > 0
      ? safeSlotIdx === 'all'
        ? graphicSlots[0].current
        : (graphicSlots[safeSlotIdx]?.current ?? graphicSlots[0].current)
      : (activeGraphic?.tintColor ?? '#0d9488')

  const togglePopover = (key: Exclude<PopoverKey, null>) => {
    setOpenPopover((prev) => (prev === key ? null : key))
  }

  const applyTextProps = (updates: Partial<TextObject>, record = true) => {
    if (selectedText) {
      updateText(selectedText.id, updates, record)
    } else if (isGroupSelected && groupTexts.length > 0) {
      updateTextGroup(
        groupTexts.map((t) => ({ id: t.id, updates })),
        [],
        record,
      )
    }
  }

  const applyGroupFontSize = (nextSize: number, record = true) => {
    const clamped = Math.min(160, Math.max(6, Math.round(nextSize)))
    setTextDraft({ fontSize: clamped })
    if (selectedText) {
      updateText(selectedText.id, { fontSize: clamped }, record)
      return
    }
    if (isGroupSelected && groupTexts.length > 0) {
      const base = Math.max(6, primaryText?.fontSize ?? 36)
      const ratio = clamped / base
      updateTextGroup(
        groupTexts.map((t) => ({
          id: t.id,
          updates: { fontSize: Math.min(160, Math.max(6, Math.round(t.fontSize * ratio))) },
        })),
        [],
        record,
      )
    }
  }

  const applyTextColor = (nextHex: string) => {
    setTextDraft({ fill: nextHex })
    if (selectedText) {
      updateText(selectedText.id, { fill: nextHex })
    } else if (isGroupSelected && groupTexts.length > 0) {
      if (selectedColorTextId !== 'all') {
        const target = groupTexts.find((t) => t.id === selectedColorTextId)
        if (target) {
          updateText(target.id, { fill: nextHex })
          return
        }
      }
      updateTextGroup(
        groupTexts.map((t) => ({ id: t.id, updates: { fill: nextHex } })),
        [],
        true,
      )
    }
  }

  const applyGraphicColor = (nextHex: string, record = true) => {
    if (!activeGraphic) return
    if (activeGraphic.baseSvgMarkup && activeGraphic.colorSlots && activeGraphic.colorSlots.length > 0) {
      const nextSlots: GraphicColorSlot[] = activeGraphic.colorSlots.map((slot, idx) =>
        safeSlotIdx === 'all' || idx === safeSlotIdx ? { ...slot, current: nextHex } : slot,
      )
      const nextSrc = recolorSvgMarkup(activeGraphic.baseSvgMarkup, nextSlots)
      updateTextGraphic(activeGraphic.id, { colorSlots: nextSlots, src: nextSrc }, record)
    } else {
      updateTextGraphic(activeGraphic.id, { tintColor: nextHex }, record)
    }
  }

  const updateActiveOpacity = (val: number, record = true) => {
    if (selectedText) {
      updateText(selectedText.id, { opacity: val }, record)
    } else if (selectedGraphic) {
      updateTextGraphic(selectedGraphic.id, { opacity: val }, record)
    } else if (isGroupSelected) {
      updateTextGroup(
        groupTexts.map((t) => ({ id: t.id, updates: { opacity: val } })),
        groupGraphics.map((g) => ({ id: g.id, updates: { opacity: val } })),
        record,
      )
    } else {
      setTextDraft({ opacity: val })
    }
  }

  const updateActiveRotation = (val: number, record = true) => {
    if (selectedText) {
      updateText(selectedText.id, { rotation: val }, record)
    } else if (selectedGraphic) {
      updateTextGraphic(selectedGraphic.id, { rotation: val }, record)
    } else if (isGroupSelected) {
      const delta = val - rotation
      if (delta === 0) return
      const { cx, cy } = computeGroupBoundsCenter(groupTexts, groupGraphics)
      updateTextGroup(
        groupTexts.map((t) => {
          const itemCx = t.x + t.width / 2
          const itemCy = t.y + (t.fontSize * 1.2) / 2
          const rotated = rotatePointAround(itemCx, itemCy, cx, cy, delta)
          return {
            id: t.id,
            updates: {
              x: rotated.x - t.width / 2,
              y: rotated.y - (t.fontSize * 1.2) / 2,
              rotation: t.rotation + delta,
            },
          }
        }),
        groupGraphics.map((g) => {
          const itemCx = g.x + g.width / 2
          const itemCy = g.y + g.height / 2
          const rotated = rotatePointAround(itemCx, itemCy, cx, cy, delta)
          return {
            id: g.id,
            updates: {
              x: rotated.x - g.width / 2,
              y: rotated.y - g.height / 2,
              rotation: g.rotation + delta,
            },
          }
        }),
        record,
      )
    } else {
      setTextDraft({ rotation: val })
    }
  }

  const updateActiveShadow = (nextShadow: TextShadowConfig, record = true) => {
    if (selectedText) {
      updateText(selectedText.id, { shadow: nextShadow }, record)
    } else if (selectedGraphic) {
      updateTextGraphic(selectedGraphic.id, { shadow: nextShadow }, record)
    } else if (isGroupSelected) {
      updateTextGroup(
        groupTexts.map((t) => ({ id: t.id, updates: { shadow: nextShadow } })),
        groupGraphics.map((g) => ({ id: g.id, updates: { shadow: nextShadow } })),
        record,
      )
    } else {
      setTextDraft({ shadow: nextShadow })
    }
  }

  const layerEntries = useMemo(() => {
    const grouped = new Map<
      string,
      { groupId: string; label: string; texts: TextObject[]; graphics: TextGraphicObject[] }
    >()
    const standaloneTexts: TextObject[] = []
    const standaloneGraphics: TextGraphicObject[] = []

    texts.forEach((t) => {
      if (t.groupId) {
        const entry = grouped.get(t.groupId) ?? {
          groupId: t.groupId,
          label: t.groupLabel ?? 'Text Group',
          texts: [],
          graphics: [],
        }
        entry.texts.push(t)
        grouped.set(t.groupId, entry)
      } else {
        standaloneTexts.push(t)
      }
    })

    textGraphics.forEach((g) => {
      if (g.groupId) {
        const entry = grouped.get(g.groupId) ?? {
          groupId: g.groupId,
          label: g.groupLabel ?? g.label,
          texts: [],
          graphics: [],
        }
        entry.graphics.push(g)
        grouped.set(g.groupId, entry)
      } else {
        standaloneGraphics.push(g)
      }
    })

    return { groups: Array.from(grouped.values()), standaloneTexts, standaloneGraphics }
  }, [texts, textGraphics])

  const AlignIcon =
    textAlign === 'center' ? AlignCenter : textAlign === 'right' ? AlignRight : AlignLeft

  const btnBase =
    'flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border text-xs font-medium transition'
  const btnIdle =
    'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
  const btnActive =
    'border-teal-500 bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300'

  const popoverAlignClass =
    activePopover === 'shadow'
      ? 'left-1/2 -translate-x-1/2 sm:left-auto sm:right-4 sm:translate-x-0'
      : 'left-1/2 -translate-x-1/2'

  return (
    <>
      <div
        ref={toolbarRef}
        className="relative z-20 flex w-full shrink-0 justify-center border-b border-slate-200/90 bg-white/95 px-2 py-1.5 backdrop-blur-md dark:border-slate-800 dark:bg-[#14171f]/95 sm:px-4"
      >
      <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto py-0.5">
        {/* Font Family */}
        <button
          type="button"
          disabled={!hasTextControl}
          onClick={() => {
            setHoverTip(null)
            togglePopover('font')
          }}
          aria-label="Font family"
          {...tipHandlers('Font Family')}
          className={`${btnBase} max-w-[104px] justify-between gap-1 px-2 disabled:cursor-not-allowed disabled:opacity-40 sm:max-w-[168px] sm:gap-1.5 sm:px-2.5 ${
            activePopover === 'font' ? btnActive : btnIdle
          }`}
        >
          <span className="truncate" style={{ fontFamily }}>
            {activeFontLabel}
          </span>
          <ChevronDown className="h-3 w-3 shrink-0 opacity-60" />
        </button>

        {/* Font Size */}
        <button
          type="button"
          disabled={!hasTextControl}
          onClick={() => {
            setHoverTip(null)
            togglePopover('size')
          }}
          aria-label="Font Size"
          {...tipHandlers('Font Size')}
          className={`${btnBase} gap-0.5 px-1.5 tabular-nums disabled:cursor-not-allowed disabled:opacity-40 sm:gap-1 sm:px-2 ${
            activePopover === 'size' ? btnActive : btnIdle
          }`}
        >
          <span>{fontSize}</span>
          <ChevronDown className="h-3 w-3 opacity-60" />
        </button>

        <span className="mx-0.5 h-4 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

        {/* Text Color */}
        <button
          type="button"
          disabled={!hasTextControl}
          onClick={() => {
            setHoverTip(null)
            togglePopover('color')
          }}
          aria-label="Text Color"
          {...tipHandlers('Text Color')}
          className={`${btnBase} w-8 flex-col gap-0.5 disabled:cursor-not-allowed disabled:opacity-40 ${
            activePopover === 'color' ? btnActive : btnIdle
          }`}
        >
          <span className="text-[12px] font-bold leading-none">A</span>
          <span
            className="h-1 w-4 rounded-full border border-slate-300/70 dark:border-slate-600"
            style={{ backgroundColor: color }}
          />
        </button>

        {/* Image / Graphic Color (enabled whenever an icon/badge/shape graphic is selected or inside selected group) */}
        {activeGraphic && (
          <button
            type="button"
            onClick={() => {
              setHoverTip(null)
              togglePopover('graphicColor')
            }}
            aria-label="Image Color"
            {...tipHandlers('Image / Icon Color')}
            className={`${btnBase} gap-1 px-2 ${
              activePopover === 'graphicColor' ? btnActive : btnIdle
            }`}
          >
            <Palette className="h-3.5 w-3.5 shrink-0" />
            <span className="flex items-center gap-0.5">
              {graphicSlots.length > 1 ? (
                graphicSlots.slice(0, 3).map((slot) => (
                  <span
                    key={slot.original}
                    className="h-2.5 w-2.5 rounded-full border border-slate-300/80 dark:border-slate-600"
                    style={{ backgroundColor: slot.current }}
                  />
                ))
              ) : (
                <span
                  className="h-2.5 w-3.5 rounded-full border border-slate-300/80 dark:border-slate-600"
                  style={{ backgroundColor: graphicColorPreview }}
                />
              )}
            </span>
          </button>
        )}

        {/* Alignment */}
        <button
          type="button"
          disabled={!hasTextControl}
          onClick={() => {
            setHoverTip(null)
            togglePopover('align')
          }}
          aria-label="Text Alignment"
          {...tipHandlers('Text Alignment')}
          className={`${btnBase} gap-0.5 px-1.5 disabled:cursor-not-allowed disabled:opacity-40 ${
            activePopover === 'align' ? btnActive : btnIdle
          }`}
        >
          <AlignIcon className="h-3.5 w-3.5" />
          <ChevronDown className="h-3 w-3 opacity-60" />
        </button>

        {/* Bold, Italic, Underline */}
        <button
          type="button"
          disabled={!hasTextControl}
          aria-label="Bold"
          {...tipHandlers('Bold')}
          onClick={() => {
            const next = fontWeight === 'bold' ? 'normal' : 'bold'
            setTextDraft({ fontWeight: next })
            applyTextProps({ fontWeight: next })
          }}
          className={`${btnBase} w-8 disabled:cursor-not-allowed disabled:opacity-40 ${
            hasTextControl && fontWeight === 'bold' ? btnActive : btnIdle
          }`}
        >
          <Bold className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          disabled={!hasTextControl}
          aria-label="Italic"
          {...tipHandlers('Italic')}
          onClick={() => {
            const next = fontStyle === 'italic' ? 'normal' : 'italic'
            setTextDraft({ fontStyle: next })
            applyTextProps({ fontStyle: next })
          }}
          className={`${btnBase} w-8 disabled:cursor-not-allowed disabled:opacity-40 ${
            hasTextControl && fontStyle === 'italic' ? btnActive : btnIdle
          }`}
        >
          <Italic className="h-3.5 w-3.5" />
        </button>

        {/* Line Height (Fotor IT icon) */}
        <button
          type="button"
          disabled={!selectedText}
          aria-label="Line Height"
          {...tipHandlers('Line Height')}
          onClick={() => {
            setHoverTip(null)
            togglePopover('lineHeight')
          }}
          className={`${btnBase} w-8 disabled:cursor-not-allowed disabled:opacity-40 ${
            activePopover === 'lineHeight' ||
            (selectedText && Math.abs((selectedText.lineHeight ?? 1.16) - 1.16) > 0.01)
              ? btnActive
              : btnIdle
          }`}
        >
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4.2 3v10M2.6 4.7 4.2 3l1.6 1.7M2.6 11.3 4.2 13l1.6-1.7" />
            <path d="M8.5 3.5h5M11 3.5v9" />
          </svg>
        </button>

        {/* Letter Spacing (Fotor A↕ icon) */}
        <button
          type="button"
          disabled={!selectedText}
          aria-label="Letter Spacing"
          {...tipHandlers('Letter Spacing')}
          onClick={() => {
            setHoverTip(null)
            togglePopover('letterSpacing')
          }}
          className={`${btnBase} w-8 disabled:cursor-not-allowed disabled:opacity-40 ${
            activePopover === 'letterSpacing' ||
            (selectedText && (selectedText.charSpacing ?? 0) !== 0)
              ? btnActive
              : btnIdle
          }`}
        >
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2.5 12.5 5.5 3.5l3 9M3.5 9.8h4" />
            <path d="M12.2 3v10M10.7 11.4l1.5 1.6 1.5-1.6" />
          </svg>
        </button>

        <button
          type="button"
          disabled={!hasTextControl}
          aria-label="Underline"
          {...tipHandlers('Underline')}
          onClick={() => {
            const next = !underline
            setTextDraft({ underline: next })
            applyTextProps({ underline: next })
          }}
          className={`${btnBase} w-8 disabled:cursor-not-allowed disabled:opacity-40 ${
            hasTextControl && underline ? btnActive : btnIdle
          }`}
        >
          <Underline className="h-3.5 w-3.5" />
        </button>

        {/* Uppercase / Case Toggle (AA, Cmd+K) */}
        <button
          type="button"
          disabled={!selectedText}
          aria-label="Uppercase"
          {...tipHandlers('Uppercase (⌘K / Ctrl+K)')}
          onClick={() => {
            if (!selectedText) return
            updateText(selectedText.id, { text: toggleTextCase(selectedText.text) }, true)
          }}
          className={`${btnBase} w-8 text-[11px] font-bold disabled:cursor-not-allowed disabled:opacity-40 ${
            selectedText &&
            selectedText.text === selectedText.text.toUpperCase() &&
            selectedText.text !== selectedText.text.toLowerCase()
              ? btnActive
              : btnIdle
          }`}
        >
          AA
        </button>

        {/* Text Highlight / Background Fill */}
        <button
          type="button"
          disabled={!selectedText}
          aria-label="Highlight Color"
          {...tipHandlers('Highlight Color')}
          onClick={() => {
            setHoverTip(null)
            togglePopover('highlight')
          }}
          className={`${btnBase} w-8 disabled:cursor-not-allowed disabled:opacity-40 ${
            activePopover === 'highlight' || Boolean(selectedText?.textBackgroundColor)
              ? btnActive
              : btnIdle
          }`}
        >
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m9.5 2.5 4 4-6.5 6.5H3V9Z" />
            <path d="M2.5 13.5h11" stroke={selectedText?.textBackgroundColor || 'currentColor'} strokeWidth="2.2" />
          </svg>
        </button>

        {/* Transparency (checkerboard icon) */}
        <button
          type="button"
          disabled={!hasSelection}
          aria-label="Transparency"
          {...tipHandlers(`Transparency (${opacity}%)`)}
          onClick={() => {
            setHoverTip(null)
            togglePopover('transparency')
          }}
          className={`${btnBase} w-8 disabled:cursor-not-allowed disabled:opacity-40 ${
            activePopover === 'transparency' || opacity < 100 ? btnActive : btnIdle
          }`}
        >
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
        </button>

        <span className="mx-0.5 h-4 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

        {/* Opacity & Rotation */}
        <button
          type="button"
          onClick={() => {
            setHoverTip(null)
            togglePopover('transform')
          }}
          aria-label="Opacity and Rotation"
          {...tipHandlers(
            opacity < 100 || rotation !== 0
              ? `Opacity (${opacity}%) · Rotation (${rotation}°)`
              : 'Opacity & Rotation',
          )}
          className={`${btnBase} w-8 ${
            activePopover === 'transform' || opacity < 100 || rotation !== 0 ? btnActive : btnIdle
          }`}
        >
          <RotateCw className="h-3.5 w-3.5" />
        </button>

        {/* Drop Shadow */}
        <button
          type="button"
          onClick={() => {
            setHoverTip(null)
            togglePopover('shadow')
          }}
          aria-label="Drop Shadow"
          {...tipHandlers('Drop Shadow')}
          className={`${btnBase} w-8 ${
            activePopover === 'shadow' || shadow.enabled ? btnActive : btnIdle
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
        </button>

        {/* Edit Text Content */}
        {(selectedText || (isGroupSelected && groupTexts.length > 0)) && (
          <button
            type="button"
            onClick={() => {
              setHoverTip(null)
              togglePopover('edit')
            }}
            aria-label="Edit Text Content"
            {...tipHandlers('Edit Text')}
            className={`${btnBase} w-8 ${activePopover === 'edit' ? btnActive : btnIdle}`}
          >
            <PenLine className="h-3.5 w-3.5" />
          </button>
        )}

        {/* Ungroup / Group */}
        {isGroupSelected && selectedId && (
          <button
            type="button"
            onClick={() => {
              setHoverTip(null)
              ungroupTemplate(selectedId)
              setOpenPopover(null)
            }}
            aria-label="Ungroup"
            {...tipHandlers('Ungroup')}
            className={`${btnBase} w-8 ${btnIdle}`}
          >
            <Ungroup className="h-3.5 w-3.5" />
          </button>
        )}

        {canRegroup && memberGroupId && (
          <button
            type="button"
            onClick={() => {
              setHoverTip(null)
              regroupTemplate(memberGroupId)
              setOpenPopover(null)
            }}
            aria-label="Group"
            {...tipHandlers('Group')}
            className={`${btnBase} w-8 ${btnIdle}`}
          >
            <GroupIcon className="h-3.5 w-3.5" />
          </button>
        )}

        {canBackToGroup && memberGroupId && (
          <button
            type="button"
            onClick={() => {
              setHoverTip(null)
              setSelectedId(memberGroupId)
              setOpenPopover(null)
            }}
            aria-label="Select Group"
            {...tipHandlers('Select Group')}
            className={`${btnBase} w-8 ${btnActive}`}
          >
            <GroupIcon className="h-3.5 w-3.5" />
          </button>
        )}

        {/* Template / Collage Background Color or Image */}
        {canEditCollageBg && collage && (
          <button
            type="button"
            onClick={() => {
              setHoverTip(null)
              togglePopover('bg')
            }}
            aria-label="Change background color or image"
            {...tipHandlers('Background')}
            className={`${btnBase} w-8 ${activePopover === 'bg' ? btnActive : btnIdle}`}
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
          </button>
        )}

        {/* Text Effects (opens left sidebar Effects panel like Fotor) */}
        {selectedText && (
          <button
            type="button"
            onClick={() => {
              setOpenPopover(null)
              setTextEffectsPanelOpen(!textEffectsPanelOpen)
            }}
            aria-label="Text Effects"
            aria-pressed={textEffectsPanelOpen}
            {...tipHandlers('Effects')}
            className={`${btnBase} px-2.5 text-xs font-semibold ${
              textEffectsPanelOpen || (selectedText.textEffect && selectedText.textEffect !== 'none') || Boolean(selectedText.effectCurve)
                ? btnActive
                : btnIdle
            }`}
          >
            Effects
          </button>
        )}

        {/* Align to Page (for selected text, graphic, or group) */}
        {hasSelection && image && (
          <button
            type="button"
            onClick={() => {
              setHoverTip(null)
              togglePopover('alignPage')
            }}
            aria-label="Align to Page"
            {...tipHandlers('Align to Page')}
            className={`${btnBase} w-8 ${activePopover === 'alignPage' ? btnActive : btnIdle}`}
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
              <rect x="2" y="2" width="1.6" height="12" rx="0.5" />
              <rect x="5" y="4" width="9" height="3.2" rx="0.7" />
              <rect x="5" y="8.8" width="5.8" height="3.2" rx="0.7" />
            </svg>
          </button>
        )}

        {/* Layers */}
        {totalLayers > 0 && (
          <button
            type="button"
            onClick={() => {
              setHoverTip(null)
              togglePopover('layers')
            }}
            aria-label="Text Layers"
            {...tipHandlers(`Layers (${totalLayers})`)}
            className={`${btnBase} w-8 ${activePopover === 'layers' ? btnActive : btnIdle}`}
          >
            <Layers className="h-3.5 w-3.5" />
          </button>
        )}

        {/* Lock / Unlock Selected Text / Graphic / Group */}
        {hasSelection && selectedId && (() => {
          const isSelectionLocked = Boolean(
            selectedText?.locked ||
              selectedGraphic?.locked ||
              (groupTexts.length > 0 && groupTexts.every((t) => t.locked)) ||
              (groupGraphics.length > 0 && groupGraphics.every((g) => g.locked)),
          )
          const isSelectionHidden = Boolean(
            selectedText?.hidden ||
              selectedGraphic?.hidden ||
              (groupTexts.length > 0 && groupTexts.every((t) => t.hidden)) ||
              (groupGraphics.length > 0 && groupGraphics.every((g) => g.hidden)),
          )
          const handleToggleTextLock = () => {
            const nextLocked = !isSelectionLocked
            setOpenPopover(null)
            if (selectedText) {
              updateText(selectedText.id, { locked: nextLocked }, true)
            } else if (selectedGraphic) {
              updateTextGraphic(selectedGraphic.id, { locked: nextLocked }, true)
            } else {
              updateTextGroup(
                groupTexts.map((t) => ({ id: t.id, updates: { locked: nextLocked } })),
                groupGraphics.map((g) => ({ id: g.id, updates: { locked: nextLocked } })),
                true,
              )
            }
          }
          const handleToggleTextHidden = () => {
            const nextHidden = !isSelectionHidden
            setOpenPopover(null)
            if (selectedText) {
              updateText(selectedText.id, { hidden: nextHidden }, true)
            } else if (selectedGraphic) {
              updateTextGraphic(selectedGraphic.id, { hidden: nextHidden }, true)
            } else {
              updateTextGroup(
                groupTexts.map((t) => ({ id: t.id, updates: { hidden: nextHidden } })),
                groupGraphics.map((g) => ({ id: g.id, updates: { hidden: nextHidden } })),
                true,
              )
            }
          }
          return (
            <>
              <button
                type="button"
                onClick={handleToggleTextLock}
                aria-label={isSelectionLocked ? 'Unlock' : 'Lock'}
                aria-pressed={isSelectionLocked}
                {...tipHandlers(isSelectionLocked ? 'Unlock' : 'Lock')}
                className={`${btnBase} w-8 ${isSelectionLocked ? btnActive : btnIdle}`}
              >
                {isSelectionLocked ? (
                  <Lock className="h-3.5 w-3.5" />
                ) : (
                  <Unlock className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={handleToggleTextHidden}
                aria-label={isSelectionHidden ? 'Show' : 'Hide'}
                aria-pressed={isSelectionHidden}
                {...tipHandlers(isSelectionHidden ? 'Show' : 'Hide')}
                className={`${btnBase} w-8 ${isSelectionHidden ? btnActive : btnIdle}`}
              >
                {isSelectionHidden ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
              </button>
            </>
          )
        })()}

        {/* Delete Selected */}
        {hasSelection && selectedId && (() => {
          const isSelectionLocked = Boolean(
            selectedText?.locked ||
              selectedGraphic?.locked ||
              groupTexts.some((t) => t.locked) ||
              groupGraphics.some((g) => g.locked),
          )
          return (
          <button
            type="button"
            disabled={isSelectionLocked}
            onClick={() => {
              deleteSelected(selectedId)
              setOpenPopover(null)
            }}
            aria-label="Delete Selected"
            {...tipHandlers(isSelectionLocked ? 'Unlock to delete' : 'Delete')}
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-600 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400 dark:hover:bg-red-950/70"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          )
        })()}
      </div>

      {/* Popovers rendered outside overflow-x-auto so they never clip */}
      {activePopover && (
        <div
          className={`editor-scrollbar absolute top-full z-30 mt-1.5 max-h-[calc(100dvh-112px)] w-[min(320px,calc(100vw-16px))] overflow-y-auto rounded-xl border border-slate-200 bg-white p-3.5 shadow-xl dark:border-slate-700 dark:bg-[#1a1d28] ${popoverAlignClass}`}
        >
          {activePopover === 'font' && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Font Family ({FONT_FAMILIES.length})
                </span>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={fontSearch}
                  onChange={(e) => setFontSearch(e.target.value)}
                  placeholder="Search fonts..."
                  aria-label="Search fonts"
                  className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pr-7 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:placeholder:text-slate-500"
                />
                {fontSearch && (
                  <button
                    type="button"
                    onClick={() => setFontSearch('')}
                    aria-label="Clear font search"
                    className="absolute top-1/2 right-2 flex h-4 w-4 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <div className="editor-scrollbar flex max-h-60 flex-col gap-1 overflow-y-scroll pr-1">
                {filteredFonts.length === 0 ? (
                  <div className="py-4 text-center text-xs text-slate-400">
                    No matching fonts
                  </div>
                ) : (
                  filteredFonts.map((f) => {
                    const isActive = f.value === fontFamily
                    return (
                      <button
                        key={f.value}
                        type="button"
                        onClick={() => {
                          void ensureFontLoaded(f.value, fontWeight, fontStyle)
                          setTextDraft({ fontFamily: f.value })
                          applyTextProps({ fontFamily: f.value })
                          setOpenPopover(null)
                        }}
                        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition ${
                          isActive
                            ? 'bg-teal-50 text-teal-700 ring-1 ring-teal-500/40 dark:bg-teal-500/15 dark:text-teal-300'
                            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="truncate text-sm" style={{ fontFamily: f.value }}>
                          {f.label}
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5">
                          <span className="text-[10px] font-medium text-slate-400">
                            {f.category}
                          </span>
                          {isActive && <Check className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />}
                        </span>
                      </button>
                    )
                  })
                )}
              </div>
            </div>
          )}

          {activePopover === 'size' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Font Size
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Decrease font size"
                    onClick={() => applyGroupFontSize(fontSize - 2, true)}
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="min-w-[40px] text-center text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                    {fontSize}px
                  </span>
                  <button
                    type="button"
                    aria-label="Increase font size"
                    onClick={() => applyGroupFontSize(fontSize + 2, true)}
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>

              <RangeSlider
                id="toolbar-font-size"
                label="Size"
                min={8}
                max={160}
                value={fontSize}
                defaultValue={36}
                unit="px"
                onInteractionStart={startDragSnapshot}
                onInteractionEnd={endDragSnapshot}
                onChange={(val) => applyGroupFontSize(val, false)}
                onReset={() => applyGroupFontSize(36, true)}
              />

              <div className="flex flex-wrap gap-1">
                {SIZE_PRESETS.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => applyGroupFontSize(sz, true)}
                    className={`cursor-pointer rounded-md border px-2 py-1 text-[11px] font-medium tabular-nums transition ${
                      fontSize === sz
                        ? 'border-teal-500 bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activePopover === 'color' && (
            <div className="flex flex-col gap-2.5">
              {isGroupSelected && groupTexts.length > 1 && (
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => setSelectedColorTextId('all')}
                    className={`cursor-pointer rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                      selectedColorTextId === 'all' ? btnActive : btnIdle
                    }`}
                  >
                    All Text
                  </button>
                  {groupTexts.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedColorTextId(t.id)}
                      className={`flex max-w-[130px] cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                        selectedColorTextId === t.id ? btnActive : btnIdle
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-slate-300 dark:border-slate-600"
                        style={{ backgroundColor: t.fill }}
                      />
                      <span className="truncate">{t.text || 'Text'}</span>
                    </button>
                  ))}
                </div>
              )}
              <ColorPickerGrid label="Text Color" value={color} onChange={applyTextColor} />
            </div>
          )}

          {activePopover === 'graphicColor' && activeGraphic && (
            <div className="flex flex-col gap-2.5">
              {graphicSlots.length > 1 && (
                <div className="flex flex-wrap gap-1">
                  {graphicSlots.map((slot, idx) => (
                    <button
                      key={slot.original}
                      type="button"
                      onClick={() => setSelectedGraphicSlot(idx)}
                      className={`flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                        safeSlotIdx === idx ? btnActive : btnIdle
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-slate-300 dark:border-slate-600"
                        style={{ backgroundColor: slot.current }}
                      />
                      <span>{slot.label}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setSelectedGraphicSlot('all')}
                    className={`cursor-pointer rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                      safeSlotIdx === 'all' ? btnActive : btnIdle
                    }`}
                  >
                    All
                  </button>
                </div>
              )}
              <ColorPickerGrid
                label={
                  safeSlotIdx === 'all'
                    ? 'All Image Colors'
                    : graphicSlots[safeSlotIdx]?.label
                      ? `Image ${graphicSlots[safeSlotIdx].label}`
                      : 'Image Color'
                }
                value={graphicColorPreview}
                onChange={(next) => applyGraphicColor(next, true)}
              />
            </div>
          )}

          {activePopover === 'align' && (() => {
            const bounds = computeSelectionBounds(
              selectedText,
              selectedGraphic,
              groupTexts,
              groupGraphics,
            )
            const tol = 2
            const vDisabled =
              bounds && image
                ? {
                    top: Math.abs(bounds.y - 0) <= tol,
                    middle: Math.abs(bounds.y - (image.height - bounds.height) / 2) <= tol,
                    bottom: Math.abs(bounds.y - (image.height - bounds.height)) <= tol,
                  }
                : { top: false, middle: false, bottom: false }

            const handleAlignVertical = (target: 'top' | 'middle' | 'bottom') => {
              if (!bounds || !image) return
              let dy = 0
              if (target === 'top') dy = -bounds.y
              else if (target === 'middle') dy = (image.height - bounds.height) / 2 - bounds.y
              else if (target === 'bottom') dy = image.height - bounds.height - bounds.y

              if (selectedText) {
                updateText(selectedText.id, { y: Math.round(selectedText.y + dy) }, true)
              } else if (selectedGraphic) {
                updateTextGraphic(
                  selectedGraphic.id,
                  { y: Math.round(selectedGraphic.y + dy) },
                  true,
                )
              } else {
                updateTextGroup(
                  groupTexts.map((t) => ({ id: t.id, updates: { y: Math.round(t.y + dy) } })),
                  groupGraphics.map((g) => ({ id: g.id, updates: { y: Math.round(g.y + dy) } })),
                  true,
                )
              }
            }

            return (
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Align Horizontally
                  </span>
                  <div className="flex flex-col gap-0.5">
                    {(
                      [
                        { id: 'left', label: 'Left', Icon: AlignLeft },
                        { id: 'center', label: 'Center', Icon: AlignCenter },
                        { id: 'right', label: 'Right', Icon: AlignRight },
                        { id: 'justify', label: 'Justify', Icon: AlignLeft },
                      ] as const satisfies ReadonlyArray<{
                        id: TextAlign
                        label: string
                        Icon: typeof AlignLeft
                      }>
                    ).map(({ id, label, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setTextDraft({ textAlign: id })
                          applyTextProps({ textAlign: id })
                        }}
                        className={`flex h-8 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium transition ${
                          textAlign === id
                            ? 'bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300'
                            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {bounds && image && (
                  <div className="flex flex-col gap-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Align Vertically
                    </span>
                    <div className="flex flex-col gap-0.5">
                      {(
                        [
                          { id: 'top', label: 'Top' },
                          { id: 'middle', label: 'Middle' },
                          { id: 'bottom', label: 'Bottom' },
                        ] as const
                      ).map(({ id, label }) => {
                        const isDisabled = vDisabled[id]
                        return (
                          <button
                            key={id}
                            type="button"
                            disabled={isDisabled}
                            onClick={() => handleAlignVertical(id)}
                            className={`flex h-8 items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium transition ${
                              isDisabled
                                ? 'cursor-not-allowed text-slate-400/60 dark:text-slate-500/60'
                                : 'cursor-pointer text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                            }`}
                          >
                            <svg
                              viewBox="0 0 16 16"
                              className="h-3.5 w-3.5 shrink-0"
                              fill="currentColor"
                              aria-hidden="true"
                            >
                              {id === 'top' && (
                                <>
                                  <rect x="2" y="2" width="12" height="1.6" rx="0.4" />
                                  <rect x="7.2" y="5" width="1.6" height="9" rx="0.4" />
                                  <path d="M5.2 7.8 8 5l2.8 2.8" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                                </>
                              )}
                              {id === 'middle' && (
                                <>
                                  <rect x="2" y="7.2" width="12" height="1.6" rx="0.4" />
                                  <rect x="4" y="3" width="3" height="10" rx="0.6" />
                                  <rect x="9" y="4.8" width="3" height="6.4" rx="0.6" />
                                </>
                              )}
                              {id === 'bottom' && (
                                <>
                                  <rect x="2" y="12.4" width="12" height="1.6" rx="0.4" />
                                  <rect x="7.2" y="2" width="1.6" height="9" rx="0.4" />
                                  <path d="M5.2 8.2 8 11l2.8-2.8" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                                </>
                              )}
                            </svg>
                            <span>{label}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            )
          })()}

          {activePopover === 'lineHeight' && selectedText && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Line Height
                </span>
                <button
                  type="button"
                  onClick={() => updateText(selectedText.id, { lineHeight: 1.16 }, true)}
                  className="cursor-pointer text-[11px] font-semibold text-teal-600 hover:underline dark:text-teal-400"
                >
                  Reset
                </button>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-300">Spacing</span>
                <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                  {(selectedText.lineHeight ?? 1.16).toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={3}
                step={0.05}
                value={selectedText.lineHeight ?? 1.16}
                onChange={(e) =>
                  updateText(selectedText.id, { lineHeight: Number(e.target.value) }, false)
                }
                onMouseUp={(e) =>
                  updateText(
                    selectedText.id,
                    { lineHeight: Number((e.target as HTMLInputElement).value) },
                    true,
                  )
                }
                onTouchEnd={(e) =>
                  updateText(
                    selectedText.id,
                    { lineHeight: Number((e.target as HTMLInputElement).value) },
                    true,
                  )
                }
                className="w-full cursor-pointer accent-teal-600"
              />
            </div>
          )}

          {activePopover === 'letterSpacing' && selectedText && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Letter Spacing
                </span>
                <button
                  type="button"
                  onClick={() => updateText(selectedText.id, { charSpacing: 0 }, true)}
                  className="cursor-pointer text-[11px] font-semibold text-teal-600 hover:underline dark:text-teal-400"
                >
                  Reset
                </button>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-300">Tracking</span>
                <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                  {Math.round(selectedText.charSpacing ?? 0)}
                </span>
              </div>
              <input
                type="range"
                min={-200}
                max={800}
                step={10}
                value={Math.round(selectedText.charSpacing ?? 0)}
                onChange={(e) =>
                  updateText(selectedText.id, { charSpacing: Number(e.target.value) }, false)
                }
                onMouseUp={(e) =>
                  updateText(
                    selectedText.id,
                    { charSpacing: Number((e.target as HTMLInputElement).value) },
                    true,
                  )
                }
                onTouchEnd={(e) =>
                  updateText(
                    selectedText.id,
                    { charSpacing: Number((e.target as HTMLInputElement).value) },
                    true,
                  )
                }
                className="w-full cursor-pointer accent-teal-600"
              />
            </div>
          )}

          {activePopover === 'highlight' && selectedText && (() => {
            const parsed = parseHighlightColor(selectedText.textBackgroundColor)
            return (
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Highlight Color
                  </span>
                  {selectedText.textBackgroundColor && (
                    <button
                      type="button"
                      onClick={() =>
                        updateText(selectedText.id, { textBackgroundColor: undefined }, true)
                      }
                      className="cursor-pointer text-[11px] font-semibold text-rose-600 hover:underline dark:text-rose-400"
                    >
                      None
                    </button>
                  )}
                </div>

                {/* Highlight Opacity slider (matches Fotor's Highlight Color slider) */}
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-300">Opacity</span>
                    <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                      {selectedText.textBackgroundColor ? parsed.opacity : 0}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={selectedText.textBackgroundColor ? parsed.opacity : 0}
                    aria-label="Highlight opacity"
                    onChange={(e) => {
                      const val = Number(e.target.value)
                      updateText(
                        selectedText.id,
                        {
                          textBackgroundColor:
                            val <= 0 ? undefined : buildHighlightColor(parsed.hex, val),
                        },
                        false,
                      )
                    }}
                    onMouseUp={(e) => {
                      const val = Number((e.target as HTMLInputElement).value)
                      updateText(
                        selectedText.id,
                        {
                          textBackgroundColor:
                            val <= 0 ? undefined : buildHighlightColor(parsed.hex, val),
                        },
                        true,
                      )
                    }}
                    onTouchEnd={(e) => {
                      const val = Number((e.target as HTMLInputElement).value)
                      updateText(
                        selectedText.id,
                        {
                          textBackgroundColor:
                            val <= 0 ? undefined : buildHighlightColor(parsed.hex, val),
                        },
                        true,
                      )
                    }}
                    className="w-full cursor-pointer accent-teal-600"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {HIGHLIGHT_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      title={hex}
                      onClick={() =>
                        updateText(
                          selectedText.id,
                          {
                            textBackgroundColor: buildHighlightColor(
                              hex,
                              selectedText.textBackgroundColor ? parsed.opacity || 100 : 100,
                            ),
                          },
                          true,
                        )
                      }
                      className={`h-6 w-6 cursor-pointer rounded-full border border-slate-300 transition hover:scale-110 dark:border-slate-600 ${
                        selectedText.textBackgroundColor &&
                        parsed.hex.toLowerCase() === hex.toLowerCase()
                          ? 'ring-2 ring-teal-500 ring-offset-1'
                          : ''
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <label
                    title="Custom highlight color"
                    className="relative h-6 w-7 cursor-pointer overflow-hidden rounded border border-slate-300 bg-gradient-to-tr from-rose-400 via-amber-300 to-sky-400 dark:border-slate-600"
                  >
                    <input
                      type="color"
                      aria-label="Custom highlight color"
                      value={parsed.hex}
                      onChange={(e) =>
                        updateText(
                          selectedText.id,
                          {
                            textBackgroundColor: buildHighlightColor(
                              e.target.value,
                              selectedText.textBackgroundColor ? parsed.opacity || 100 : 100,
                            ),
                          },
                          false,
                        )
                      }
                      onBlur={(e) =>
                        updateText(
                          selectedText.id,
                          {
                            textBackgroundColor: buildHighlightColor(
                              e.target.value,
                              selectedText.textBackgroundColor ? parsed.opacity || 100 : 100,
                            ),
                          },
                          true,
                        )
                      }
                      className="absolute inset-0 cursor-pointer opacity-0"
                    />
                  </label>
                </div>
              </div>
            )
          })()}

          {activePopover === 'transparency' && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Transparency
                </span>
                <span className="text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                  {opacity}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={opacity}
                onChange={(e) => updateActiveOpacity(Number(e.target.value), false)}
                onMouseUp={(e) =>
                  updateActiveOpacity(Number((e.target as HTMLInputElement).value), true)
                }
                onTouchEnd={(e) =>
                  updateActiveOpacity(Number((e.target as HTMLInputElement).value), true)
                }
                className="w-full cursor-pointer accent-teal-600"
              />
              <div className="grid grid-cols-4 gap-1">
                {[25, 50, 75, 100].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => updateActiveOpacity(val, true)}
                    className={`h-6 cursor-pointer rounded-md border text-[10px] font-semibold tabular-nums transition ${
                      opacity === val
                        ? 'border-teal-500 bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {val}%
                  </button>
                ))}
              </div>
            </div>
          )}

          {activePopover === 'transform' && (
            <div className="flex flex-col gap-3.5">
              <RangeSlider
                id="toolbar-text-opacity"
                label="Opacity"
                min={5}
                max={100}
                value={opacity}
                defaultValue={100}
                unit="%"
                onInteractionStart={startDragSnapshot}
                onInteractionEnd={endDragSnapshot}
                onChange={(val) => updateActiveOpacity(val, false)}
                onReset={() => updateActiveOpacity(100, true)}
              />
              <RangeSlider
                id="toolbar-text-rotation"
                label="Rotation"
                min={-180}
                max={180}
                value={rotation}
                defaultValue={0}
                unit="°"
                onInteractionStart={startDragSnapshot}
                onInteractionEnd={endDragSnapshot}
                onChange={(val) => updateActiveRotation(val, false)}
                onReset={() => updateActiveRotation(0, true)}
              />
            </div>
          )}

          {activePopover === 'shadow' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Drop Shadow
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={shadow.enabled}
                  onClick={() => updateActiveShadow({ ...shadow, enabled: !shadow.enabled }, true)}
                  className={`relative h-5 w-9 cursor-pointer rounded-full transition ${
                    shadow.enabled ? 'bg-teal-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                      shadow.enabled ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {shadow.enabled && (
                <div className="flex flex-col gap-3 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                      Shadow Color
                    </span>
                    <input
                      type="color"
                      value={shadow.color}
                      onChange={(e) =>
                        updateActiveShadow({ ...shadow, color: e.target.value }, true)
                      }
                      aria-label="Shadow color"
                      className="h-6 w-8 cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-600"
                    />
                  </div>
                  <RangeSlider
                    id="toolbar-shadow-blur"
                    label="Blur"
                    min={0}
                    max={30}
                    value={shadow.blur}
                    defaultValue={6}
                    unit="px"
                    onInteractionStart={startDragSnapshot}
                    onInteractionEnd={endDragSnapshot}
                    onChange={(val) => updateActiveShadow({ ...shadow, blur: val }, false)}
                    onReset={() => updateActiveShadow({ ...shadow, blur: 6 }, true)}
                  />
                  <RangeSlider
                    id="toolbar-shadow-offset-x"
                    label="Offset X"
                    min={-25}
                    max={25}
                    value={shadow.offsetX}
                    defaultValue={2}
                    unit="px"
                    onInteractionStart={startDragSnapshot}
                    onInteractionEnd={endDragSnapshot}
                    onChange={(val) => updateActiveShadow({ ...shadow, offsetX: val }, false)}
                    onReset={() => updateActiveShadow({ ...shadow, offsetX: 2 }, true)}
                  />
                  <RangeSlider
                    id="toolbar-shadow-offset-y"
                    label="Offset Y"
                    min={-25}
                    max={25}
                    value={shadow.offsetY}
                    defaultValue={2}
                    unit="px"
                    onInteractionStart={startDragSnapshot}
                    onInteractionEnd={endDragSnapshot}
                    onChange={(val) => updateActiveShadow({ ...shadow, offsetY: val }, false)}
                    onReset={() => updateActiveShadow({ ...shadow, offsetY: 2 }, true)}
                  />
                </div>
              )}
            </div>
          )}

          {activePopover === 'edit' && selectedText && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="toolbar-text-content"
                  className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                >
                  Text Content
                </label>
                <span className="text-[10px] text-slate-400">or double-click canvas</span>
              </div>
              <textarea
                id="toolbar-text-content"
                rows={3}
                autoFocus
                value={selectedText.text}
                onFocus={startDragSnapshot}
                onBlur={endDragSnapshot}
                onChange={(e) => updateText(selectedText.id, { text: e.target.value }, false)}
                className="w-full resize-none rounded-lg border border-slate-200 bg-white p-2 text-xs text-slate-900 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          )}

          {activePopover === 'edit' && isGroupSelected && groupTexts.length > 0 && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Group Texts ({groupTexts.length})
                </span>
                <span className="text-[10px] text-slate-400">double-click text on canvas</span>
              </div>
              <div className="editor-scrollbar flex max-h-56 flex-col gap-2 overflow-y-auto pr-0.5">
                {groupTexts.map((t, idx) => (
                  <input
                    key={t.id}
                    type="text"
                    value={t.text}
                    aria-label={`Text line ${idx + 1}`}
                    onFocus={startDragSnapshot}
                    onBlur={endDragSnapshot}
                    onChange={(e) => updateText(t.id, { text: e.target.value }, false)}
                    className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                ))}
              </div>
            </div>
          )}

          {activePopover === 'bg' && canEditCollageBg && collage && (
            <div className="flex flex-col gap-2.5">
              <input
                ref={bgImageInputRef}
                type="file"
                accept={IMAGE_FILE_ACCEPT}
                onChange={(e) => void handleTemplateBgImageFile(e)}
                className="hidden"
              />
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Background
                </span>
                {collage.backgroundImageSrc ? (
                  <button
                    type="button"
                    onClick={handleRemoveTemplateBgImage}
                    className="cursor-pointer text-[11px] font-semibold text-rose-600 hover:underline dark:text-rose-400"
                  >
                    Remove image
                  </button>
                ) : (
                  activeStaticTpl &&
                  collage.borderColor.toLowerCase() !==
                    activeStaticTpl.backgroundColor.toLowerCase() && (
                    <button
                      type="button"
                      onClick={() => handleTemplateBgChange(activeStaticTpl.backgroundColor, true)}
                      className="cursor-pointer text-[11px] font-semibold text-teal-600 hover:underline dark:text-teal-400"
                    >
                      Reset
                    </button>
                  )
                )}
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {Array.from(
                    new Set(
                      activeStaticTpl
                        ? [activeStaticTpl.backgroundColor, ...TEMPLATE_BG_SWATCHES]
                        : TEMPLATE_BG_SWATCHES,
                    ),
                  )
                    .slice(0, 7)
                    .map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        title={hex}
                        aria-label={`Set background color ${hex}`}
                        onClick={() => handleTemplateBgChange(hex, true)}
                        className={`h-6 w-6 cursor-pointer rounded-full border border-slate-300 transition hover:scale-110 dark:border-slate-600 ${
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
                  onChange={(e) => handleTemplateBgChange(e.target.value, false)}
                  onBlur={(e) => handleTemplateBgChange(e.target.value, true)}
                  className="h-7 w-8 shrink-0 cursor-pointer rounded border border-slate-300 bg-transparent p-0 dark:border-slate-600"
                />
              </div>
              <button
                type="button"
                onClick={() => bgImageInputRef.current?.click()}
                className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-700 transition hover:bg-teal-100 dark:border-teal-700/60 dark:bg-teal-500/15 dark:text-teal-300"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{collage.backgroundImageSrc ? 'Replace BG Image' : 'Replace with Image'}</span>
              </button>
            </div>
          )}

          {activePopover === 'alignPage' && hasSelection && image && (() => {
            const bounds = computeSelectionBounds(
              selectedText,
              selectedGraphic,
              groupTexts,
              groupGraphics,
            )
            if (!bounds) return null
            const tol = 2
            const disabledMap: Record<AlignPageTarget, boolean> = {
              left: Math.abs(bounds.x - 0) <= tol,
              center: Math.abs(bounds.x - (image.width - bounds.width) / 2) <= tol,
              right: Math.abs(bounds.x - (image.width - bounds.width)) <= tol,
              top: Math.abs(bounds.y - 0) <= tol,
              middle: Math.abs(bounds.y - (image.height - bounds.height) / 2) <= tol,
              bottom: Math.abs(bounds.y - (image.height - bounds.height)) <= tol,
            }

            const handleAlignPage = (target: AlignPageTarget) => {
              let dx = 0
              let dy = 0
              if (target === 'left') dx = -bounds.x
              else if (target === 'center') dx = (image.width - bounds.width) / 2 - bounds.x
              else if (target === 'right') dx = image.width - bounds.width - bounds.x
              else if (target === 'top') dy = -bounds.y
              else if (target === 'middle') dy = (image.height - bounds.height) / 2 - bounds.y
              else if (target === 'bottom') dy = image.height - bounds.height - bounds.y

              if (selectedText) {
                updateText(
                  selectedText.id,
                  { x: Math.round(selectedText.x + dx), y: Math.round(selectedText.y + dy) },
                  true,
                )
              } else if (selectedGraphic) {
                updateTextGraphic(
                  selectedGraphic.id,
                  { x: Math.round(selectedGraphic.x + dx), y: Math.round(selectedGraphic.y + dy) },
                  true,
                )
              } else {
                updateTextGroup(
                  groupTexts.map((t) => ({
                    id: t.id,
                    updates: { x: Math.round(t.x + dx), y: Math.round(t.y + dy) },
                  })),
                  groupGraphics.map((g) => ({
                    id: g.id,
                    updates: { x: Math.round(g.x + dx), y: Math.round(g.y + dy) },
                  })),
                  true,
                )
              }
            }

            return (
              <div className="flex flex-col gap-2">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Align to Page
                </span>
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
                    const isDisabled = disabledMap[id]
                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={isDisabled}
                        onClick={() => handleAlignPage(id)}
                        className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${
                          isDisabled
                            ? 'cursor-not-allowed text-slate-400/60 dark:text-slate-500/60'
                            : 'cursor-pointer text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="flex h-4 w-4 items-center justify-center">
                          <svg
                            viewBox="0 0 16 16"
                            className="h-3.5 w-3.5"
                            fill="currentColor"
                            aria-hidden="true"
                          >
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

          {activePopover === 'layers' && (
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Text &amp; Template Layers ({totalLayers})
              </span>
              <div className="editor-scrollbar flex max-h-60 flex-col gap-1.5 overflow-y-auto">
                {layerEntries.groups.map((grp) => (
                  <div
                    key={grp.groupId}
                    className="flex flex-col gap-1 rounded-lg border border-slate-200/90 bg-slate-50/70 p-1.5 dark:border-slate-700/80 dark:bg-slate-800/40"
                  >
                    <div
                      className={`flex items-center justify-between gap-1.5 rounded-md px-2 py-1 text-xs font-semibold transition ${
                        grp.groupId === selectedId
                          ? 'bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300'
                          : 'text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(grp.groupId)
                          setOpenPopover(null)
                        }}
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-left"
                      >
                        <GroupIcon className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
                        <span className="truncate">{grp.label}</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${grp.label}`}
                        onClick={() => deleteSelected(grp.groupId)}
                        className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                    {grp.texts.map((item) => (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between gap-1.5 rounded-md border px-2 py-1 text-xs transition ${
                          item.id === selectedId
                            ? 'border-teal-500 bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300'
                            : 'border-slate-200/70 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedId(item.id)
                            setOpenPopover(null)
                          }}
                          className="flex min-w-0 flex-1 cursor-pointer items-center justify-between text-left"
                        >
                          <span className="truncate">{item.text || 'Empty text'}</span>
                          <span className="ml-2 shrink-0 text-[10px] opacity-65">
                            {item.fontSize}px
                          </span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${item.text || 'text'}`}
                          onClick={() => deleteSelected(item.id)}
                          className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                    {grp.graphics.map((item) => (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between gap-1.5 rounded-md border px-2 py-1 text-xs transition ${
                          item.id === selectedId
                            ? 'border-teal-500 bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300'
                            : 'border-slate-200/70 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedId(item.id)
                            setOpenPopover(null)
                          }}
                          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                        >
                          <img
                            src={item.src}
                            alt=""
                            className="h-5 w-7 shrink-0 rounded bg-slate-100 object-contain p-0.5 dark:bg-slate-700"
                          />
                          <span className="truncate">{item.label}</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${item.label}`}
                          onClick={() => deleteSelected(item.id)}
                          className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ))}

                {layerEntries.standaloneTexts.map((item) => (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 text-xs transition ${
                      item.id === selectedId
                        ? 'border-teal-500 bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(item.id)
                        setOpenPopover(null)
                      }}
                      className="flex min-w-0 flex-1 cursor-pointer items-center justify-between text-left"
                    >
                      <span className="truncate font-medium">{item.text || 'Empty text'}</span>
                      <span className="ml-2 shrink-0 text-[10px] opacity-65">
                        {item.fontSize}px
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${item.text || 'text'}`}
                      onClick={() => deleteSelected(item.id)}
                      className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                {layerEntries.standaloneGraphics.map((item) => (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 text-xs transition ${
                      item.id === selectedId
                        ? 'border-teal-500 bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(item.id)
                        setOpenPopover(null)
                      }}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                    >
                      <img
                        src={item.src}
                        alt=""
                        className="h-5 w-7 shrink-0 rounded bg-slate-100 object-contain p-0.5 dark:bg-slate-700"
                      />
                      <span className="truncate font-medium">{item.label}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${item.label}`}
                      onClick={() => deleteSelected(item.id)}
                      className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      </div>

      {/* Instant Fotor-style Hover Tooltip (outside backdrop-blur-md so fixed matches viewport) */}
      {hoverTip && !activePopover && (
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
    </>
  )
}
