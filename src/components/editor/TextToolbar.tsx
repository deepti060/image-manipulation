'use client'

import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  ChevronDown,
  Italic,
  Layers,
  Minus,
  PenLine,
  Plus,
  RotateCw,
  Search,
  Sparkles,
  Trash2,
  Underline,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ensureFontLoaded } from '@/lib/fontLoader'
import { FONT_FAMILIES } from '@/lib/textTemplates'
import { useEditorStore } from '@/store/editorStore'
import type { EditorSnapshot, TextAlign, TextShadowConfig } from '@/types/editor'
import { ColorPickerGrid } from './ui/ColorPickerGrid'
import { RangeSlider } from './ui/RangeSlider'

type PopoverKey = 'font' | 'size' | 'color' | 'align' | 'transform' | 'shadow' | 'edit' | 'layers' | null

const SIZE_PRESETS = [14, 24, 36, 48, 72, 96, 124]

export function TextToolbar() {
  const image = useEditorStore((s) => s.image)
  const texts = useEditorStore((s) => s.texts)
  const textGraphics = useEditorStore((s) => s.textGraphics)
  const shapes = useEditorStore((s) => s.shapes)
  const adjustments = useEditorStore((s) => s.adjustments)
  const filter = useEditorStore((s) => s.filter)
  const frame = useEditorStore((s) => s.frame)
  const selectedId = useEditorStore((s) => s.selectedId)
  const textDraft = useEditorStore((s) => s.textDraft)

  const setSelectedId = useEditorStore((s) => s.setSelectedId)
  const setTextDraft = useEditorStore((s) => s.setTextDraft)
  const updateText = useEditorStore((s) => s.updateText)
  const updateTextGraphic = useEditorStore((s) => s.updateTextGraphic)
  const deleteSelected = useEditorStore((s) => s.deleteSelected)
  const pushHistorySnapshot = useEditorStore((s) => s.pushHistorySnapshot)

  const [openPopover, setOpenPopover] = useState<PopoverKey>(null)
  const [fontSearch, setFontSearch] = useState('')
  const toolbarRef = useRef<HTMLDivElement | null>(null)
  const dragSnapshotRef = useRef<EditorSnapshot | null>(null)

  const selectedText = texts.find((t) => t.id === selectedId) ?? null
  const selectedGraphic = textGraphics.find((g) => g.id === selectedId) ?? null
  const isGraphicOnly = Boolean(selectedGraphic && !selectedText)
  const hasSelection = Boolean(selectedText || selectedGraphic)
  const totalLayers = texts.length + textGraphics.length

  const activePopover = openPopover === 'edit' && !selectedText ? null : openPopover

  useEffect(() => {
    if (!activePopover) return
    const onPointerDown = (e: PointerEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setOpenPopover(null)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenPopover(null)
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [activePopover])

  const startDragSnapshot = () => {
    if (!hasSelection) return
    dragSnapshotRef.current = {
      image,
      texts,
      textGraphics,
      shapes,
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

  const fontFamily = selectedText?.fontFamily ?? textDraft.fontFamily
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
  const fontSize = selectedText?.fontSize ?? textDraft.fontSize
  const fontWeight = selectedText?.fontWeight ?? textDraft.fontWeight
  const fontStyle = selectedText?.fontStyle ?? textDraft.fontStyle
  const underline = selectedText?.underline ?? textDraft.underline
  const textAlign = selectedText?.textAlign ?? textDraft.textAlign
  const color = selectedText?.fill ?? textDraft.fill
  const opacity = selectedText?.opacity ?? selectedGraphic?.opacity ?? textDraft.opacity
  const rotation = Math.round(
    selectedText?.rotation ?? selectedGraphic?.rotation ?? textDraft.rotation,
  )
  const shadow = selectedText?.shadow ?? selectedGraphic?.shadow ?? textDraft.shadow

  const togglePopover = (key: Exclude<PopoverKey, null>) => {
    setOpenPopover((prev) => (prev === key ? null : key))
  }

  const updateActiveOpacity = (val: number, record = true) => {
    if (selectedText) {
      updateText(selectedText.id, { opacity: val }, record)
    } else if (selectedGraphic) {
      updateTextGraphic(selectedGraphic.id, { opacity: val }, record)
    } else {
      setTextDraft({ opacity: val })
    }
  }

  const updateActiveRotation = (val: number, record = true) => {
    if (selectedText) {
      updateText(selectedText.id, { rotation: val }, record)
    } else if (selectedGraphic) {
      updateTextGraphic(selectedGraphic.id, { rotation: val }, record)
    } else {
      setTextDraft({ rotation: val })
    }
  }

  const updateActiveShadow = (nextShadow: TextShadowConfig, record = true) => {
    if (selectedText) {
      updateText(selectedText.id, { shadow: nextShadow }, record)
    } else if (selectedGraphic) {
      updateTextGraphic(selectedGraphic.id, { shadow: nextShadow }, record)
    } else {
      setTextDraft({ shadow: nextShadow })
    }
  }

  const AlignIcon =
    textAlign === 'center' ? AlignCenter : textAlign === 'right' ? AlignRight : AlignLeft

  const btnBase =
    'flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border text-xs font-medium transition'
  const btnIdle =
    'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
  const btnActive =
    'border-teal-500 bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300'

  return (
    <div
      ref={toolbarRef}
      className="relative z-20 flex w-full shrink-0 justify-center border-b border-slate-200/90 bg-white/95 px-2 py-1.5 backdrop-blur-md dark:border-slate-800 dark:bg-[#14171f]/95 sm:px-4"
    >
      <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto py-0.5">
        {/* Font Family */}
        <button
          type="button"
          disabled={isGraphicOnly}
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
          disabled={isGraphicOnly}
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

        {/* Text Color (Fotor-style A with color bar) */}
        <button
          type="button"
          disabled={isGraphicOnly}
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

        {/* Alignment */}
        <button
          type="button"
          disabled={isGraphicOnly}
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
          disabled={isGraphicOnly}
          title="Bold"
          aria-label="Bold"
          onClick={() => {
            const next = fontWeight === 'bold' ? 'normal' : 'bold'
            setTextDraft({ fontWeight: next })
            if (selectedText) updateText(selectedText.id, { fontWeight: next })
          }}
          className={`${btnBase} w-8 disabled:cursor-not-allowed disabled:opacity-40 ${
            !isGraphicOnly && fontWeight === 'bold' ? btnActive : btnIdle
          }`}
        >
          <Bold className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          disabled={isGraphicOnly}
          title="Italic"
          aria-label="Italic"
          onClick={() => {
            const next = fontStyle === 'italic' ? 'normal' : 'italic'
            setTextDraft({ fontStyle: next })
            if (selectedText) updateText(selectedText.id, { fontStyle: next })
          }}
          className={`${btnBase} w-8 disabled:cursor-not-allowed disabled:opacity-40 ${
            !isGraphicOnly && fontStyle === 'italic' ? btnActive : btnIdle
          }`}
        >
          <Italic className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          disabled={isGraphicOnly}
          title="Underline"
          aria-label="Underline"
          onClick={() => {
            const next = !underline
            setTextDraft({ underline: next })
            if (selectedText) updateText(selectedText.id, { underline: next })
          }}
          className={`${btnBase} w-8 disabled:cursor-not-allowed disabled:opacity-40 ${
            !isGraphicOnly && underline ? btnActive : btnIdle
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

        {/* Edit Text Content (quick edit especially helpful on mobile) */}
        {selectedText && (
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

      {/* Popovers rendered outside overflow-x-auto so they never clip on mobile or tablet */}
      {activePopover && (
        <div className="editor-scrollbar absolute top-full left-1/2 z-30 mt-1.5 max-h-[calc(100dvh-112px)] w-[min(320px,calc(100vw-16px))] -translate-x-1/2 overflow-y-auto rounded-xl border border-slate-200 bg-white p-3.5 shadow-xl dark:border-slate-700 dark:bg-[#1a1d28]">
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
                          if (selectedText) updateText(selectedText.id, { fontFamily: f.value })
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
                    onClick={() => {
                      const next = Math.max(8, fontSize - 2)
                      setTextDraft({ fontSize: next })
                      if (selectedText) updateText(selectedText.id, { fontSize: next })
                    }}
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
                    onClick={() => {
                      const next = Math.min(160, fontSize + 2)
                      setTextDraft({ fontSize: next })
                      if (selectedText) updateText(selectedText.id, { fontSize: next })
                    }}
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
                onChange={(val) => {
                  setTextDraft({ fontSize: val })
                  if (selectedText) updateText(selectedText.id, { fontSize: val }, false)
                }}
                onReset={() => {
                  setTextDraft({ fontSize: 36 })
                  if (selectedText) updateText(selectedText.id, { fontSize: 36 })
                }}
              />

              <div className="flex flex-wrap gap-1">
                {SIZE_PRESETS.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => {
                      setTextDraft({ fontSize: sz })
                      if (selectedText) updateText(selectedText.id, { fontSize: sz })
                    }}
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
            <ColorPickerGrid
              label="Text Color"
              value={color}
              onChange={(next) => {
                setTextDraft({ fill: next })
                if (selectedText) updateText(selectedText.id, { fill: next })
              }}
            />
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
                      if (selectedText) updateText(selectedText.id, { textAlign: id })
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

          {activePopover === 'layers' && (
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Text &amp; Template Layers ({totalLayers})
              </span>
              <div className="editor-scrollbar flex max-h-48 flex-col gap-1 overflow-y-auto">
                {texts.map((item) => (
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
                {textGraphics.map((item) => (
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
