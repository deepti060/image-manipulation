'use client'

import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  ChevronDown,
  Group as GroupIcon,
  Italic,
  Layers,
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
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ensureFontLoaded } from '@/lib/fontLoader'
import { findStaticCollageTemplate } from '@/lib/collageTemplates'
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
  | null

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

  const [openPopover, setOpenPopover] = useState<PopoverKey>(null)
  const [fontSearch, setFontSearch] = useState('')
  const [graphicSlotState, setGraphicSlotState] = useState<{ forId: string | null; slot: number | 'all' }>({
    forId: null,
    slot: 0,
  })
  const [colorTextState, setColorTextState] = useState<{ forId: string | null; textId: string | 'all' }>({
    forId: null,
    textId: 'all',
  })
  const toolbarRef = useRef<HTMLDivElement | null>(null)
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
  const canEditCollageBg = Boolean(collage && !activeStaticTpl?.backgroundImageSrc)

  const handleTemplateBgChange = (hex: string, commit = false) => {
    if (!collage) return
    const nextCollage: CollageState = { ...collage, borderColor: hex }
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
    <div
      ref={toolbarRef}
      className="relative z-20 flex w-full shrink-0 justify-center border-b border-slate-200/90 bg-white/95 px-2 py-1.5 backdrop-blur-md dark:border-slate-800 dark:bg-[#14171f]/95 sm:px-4"
    >
      <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto py-0.5">
        {/* Font Family */}
        <button
          type="button"
          disabled={!hasTextControl}
          onClick={() => togglePopover('font')}
          title="Font Family"
          aria-label="Font family"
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
          onClick={() => togglePopover('size')}
          title="Font Size"
          aria-label="Font Size"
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
          onClick={() => togglePopover('color')}
          title="Text Color"
          aria-label="Text Color"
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
            onClick={() => togglePopover('graphicColor')}
            title="Image / Icon Color"
            aria-label="Image Color"
            className={`${btnBase} gap-1.5 px-2 ${
              activePopover === 'graphicColor' ? btnActive : btnIdle
            }`}
          >
            <Palette className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden text-[11px] sm:inline">Image</span>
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
          onClick={() => togglePopover('align')}
          title="Text Alignment"
          aria-label="Text Alignment"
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
          title="Bold"
          aria-label="Bold"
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
          title="Italic"
          aria-label="Italic"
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

        <button
          type="button"
          disabled={!hasTextControl}
          title="Underline"
          aria-label="Underline"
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

        <span className="mx-0.5 h-4 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

        {/* Opacity & Rotation */}
        <button
          type="button"
          onClick={() => togglePopover('transform')}
          title="Opacity & Rotation"
          aria-label="Opacity and Rotation"
          className={`${btnBase} gap-1 px-2 ${
            activePopover === 'transform' || opacity < 100 || rotation !== 0 ? btnActive : btnIdle
          }`}
        >
          <RotateCw className="h-3.5 w-3.5" />
          <span className="hidden tabular-nums lg:inline">
            {opacity}%{rotation !== 0 ? ` · ${rotation}°` : ''}
          </span>
        </button>

        {/* Drop Shadow */}
        <button
          type="button"
          onClick={() => togglePopover('shadow')}
          title="Drop Shadow"
          aria-label="Drop Shadow"
          className={`${btnBase} gap-1 px-2 ${
            activePopover === 'shadow' || shadow.enabled ? btnActive : btnIdle
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">Shadow</span>
        </button>

        {/* Edit Text Content */}
        {(selectedText || (isGroupSelected && groupTexts.length > 0)) && (
          <button
            type="button"
            onClick={() => togglePopover('edit')}
            title="Edit Text Content"
            aria-label="Edit Text Content"
            className={`${btnBase} gap-1 px-2 ${activePopover === 'edit' ? btnActive : btnIdle}`}
          >
            <PenLine className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Edit</span>
          </button>
        )}

        {/* Ungroup / Group */}
        {isGroupSelected && selectedId && (
          <button
            type="button"
            onClick={() => {
              ungroupTemplate(selectedId)
              setOpenPopover(null)
            }}
            title="Ungroup elements to move individually"
            aria-label="Ungroup"
            className={`${btnBase} gap-1 px-2 ${btnIdle}`}
          >
            <Ungroup className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Ungroup</span>
          </button>
        )}

        {canRegroup && memberGroupId && (
          <button
            type="button"
            onClick={() => {
              regroupTemplate(memberGroupId)
              setOpenPopover(null)
            }}
            title="Group template elements together"
            aria-label="Group"
            className={`${btnBase} gap-1 px-2 ${btnIdle}`}
          >
            <GroupIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Group</span>
          </button>
        )}

        {canBackToGroup && memberGroupId && (
          <button
            type="button"
            onClick={() => {
              setSelectedId(memberGroupId)
              setOpenPopover(null)
            }}
            title="Select whole group"
            aria-label="Select Group"
            className={`${btnBase} gap-1 px-2 ${btnActive}`}
          >
            <GroupIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Group</span>
          </button>
        )}

        {/* Template / Collage Background Color */}
        {canEditCollageBg && collage && (
          <button
            type="button"
            onClick={() => togglePopover('bg')}
            title="Change background color"
            aria-label="Change background color"
            className={`${btnBase} gap-1.5 px-2 ${activePopover === 'bg' ? btnActive : btnIdle}`}
          >
            <span
              className="h-4 w-4 rounded-full border border-slate-300 shadow-2xs dark:border-slate-500"
              style={{ backgroundColor: collage.borderColor || '#ffffff' }}
            />
            <span className="hidden text-[11px] font-semibold lg:inline">BG</span>
          </button>
        )}

        {/* Layers */}
        {totalLayers > 0 && (
          <button
            type="button"
            onClick={() => togglePopover('layers')}
            title="Text Layers"
            aria-label="Text Layers"
            className={`${btnBase} gap-1 px-2 ${activePopover === 'layers' ? btnActive : btnIdle}`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span className="tabular-nums text-[11px]">{totalLayers}</span>
          </button>
        )}

        {/* Delete Selected */}
        {hasSelection && selectedId && (
          <button
            type="button"
            onClick={() => {
              deleteSelected(selectedId)
              setOpenPopover(null)
            }}
            title="Delete Selected"
            aria-label="Delete Selected"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-600 transition hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400 dark:hover:bg-red-950/70"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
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

          {activePopover === 'align' && (
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Alignment
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'left', label: 'Left', Icon: AlignLeft },
                    { id: 'center', label: 'Center', Icon: AlignCenter },
                    { id: 'right', label: 'Right', Icon: AlignRight },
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
                    className={`flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition ${
                      textAlign === id ? btnActive : btnIdle
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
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
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Background Color
                </span>
                {activeStaticTpl &&
                  collage.borderColor.toLowerCase() !==
                    activeStaticTpl.backgroundColor.toLowerCase() && (
                    <button
                      type="button"
                      onClick={() => handleTemplateBgChange(activeStaticTpl.backgroundColor, true)}
                      className="cursor-pointer text-[11px] font-semibold text-teal-600 hover:underline dark:text-teal-400"
                    >
                      Reset
                    </button>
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
            </div>
          )}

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
  )
}
