'use client'

import { Check, ChevronDown, ChevronUp, FlaskConical, RotateCcw, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  generateFilterThumbnails,
  hasPendingAdjustments,
  renderProcessedDataUrl,
} from '@/lib/imageProcessing/adjustments'
import { renderCollageImage } from '@/lib/imageProcessing/collage'
import { FILTER_CATEGORIES } from '@/lib/imageProcessing/filters'
import { useEditorStore } from '@/store/editorStore'
import {
  DEFAULT_ADJUSTMENTS,
  DEFAULT_FILTER,
  DEFAULT_FRAME,
  type CollageState,
  type FilterCategoryId,
  type FilterSettings,
} from '@/types/editor'
import { RangeSlider } from '../ui/RangeSlider'

export function FiltersPanel({
  onCloseMobilePanel,
}: {
  onCloseMobilePanel?: () => void
} = {}) {
  const image = useEditorStore((s) => s.image)
  const collage = useEditorStore((s) => s.collage)
  const selectedCollageCell = useEditorStore((s) => s.selectedCollageCell)
  const adjustments = useEditorStore((s) => s.adjustments)
  const filter = useEditorStore((s) => s.filter)
  const frame = useEditorStore((s) => s.frame)
  const setFilter = useEditorStore((s) => s.setFilter)
  const resetFilter = useEditorStore((s) => s.resetFilter)
  const setCollage = useEditorStore((s) => s.setCollage)
  const commitState = useEditorStore((s) => s.commitState)

  const [applyScope, setApplyScope] = useState<'cell' | 'all'>('cell')
  const [thumbState, setThumbState] = useState<{ src: string; map: Record<string, string> }>({
    src: '',
    map: {},
  })
  const [openCategory, setOpenCategory] = useState<FilterCategoryId | null>(null)
  const [mobileCategory, setMobileCategory] = useState<FilterCategoryId>(FILTER_CATEGORIES[0].id)
  const [applying, setApplying] = useState(false)
  const [applyError, setApplyError] = useState<string | null>(null)
  const [appliedSignature, setAppliedSignature] = useState<string | null>(null)
  const [appliedCanvasNotice, setAppliedCanvasNotice] = useState<string | null>(null)

  const renderSeqRef = useRef(0)
  const appliedNoticeTimerRef = useRef<number | null>(null)
  const previewRafRef = useRef<number | null>(null)
  const pendingCollageRef = useRef<CollageState | null>(null)
  const mobileStripRef = useRef<HTMLDivElement | null>(null)
  const mobileGroupRefs = useRef<Partial<Record<FilterCategoryId, HTMLDivElement | null>>>({})
  const mobileTabRefs = useRef<Partial<Record<FilterCategoryId, HTMLButtonElement | null>>>({})
  const programmaticScrollTimerRef = useRef<number | null>(null)
  const isProgrammaticScrollRef = useRef(false)
  const scrollSpyRafRef = useRef<number | null>(null)

  const selectedCellPhoto =
    collage && selectedCollageCell !== null ? (collage.photos[selectedCollageCell] ?? null) : null
  const isEditingCell = Boolean(selectedCellPhoto && applyScope === 'cell')
  const activeFilter: FilterSettings = isEditingCell
    ? (selectedCellPhoto?.filter ?? DEFAULT_FILTER)
    : filter
  const previewSourceSrc = isEditingCell ? selectedCellPhoto?.src ?? null : image?.src ?? null

  const thumbnails =
    previewSourceSrc && thumbState.src === previewSourceSrc ? thumbState.map : {}

  // Generate category cover thumbnails once per target image/cell
  useEffect(() => {
    if (!previewSourceSrc) return
    let cancelled = false
    const coverIds = ['none', ...FILTER_CATEGORIES.map((c) => c.presets[0].id)]
    void generateFilterThumbnails(previewSourceSrc, 72, coverIds).then((thumbs) => {
      if (!cancelled) setThumbState({ src: previewSourceSrc, map: thumbs })
    })
    return () => {
      cancelled = true
    }
  }, [previewSourceSrc])

  // Lazily generate all effect thumbnails for the opened category (desktop) AND active mobile tab + adjacent categories
  useEffect(() => {
    if (!previewSourceSrc) return
    const targetIds = new Set<string>()
    if (openCategory) targetIds.add(openCategory)
    const activeIdx = FILTER_CATEGORIES.findIndex((c) => c.id === mobileCategory)
    if (activeIdx >= 0) {
      targetIds.add(FILTER_CATEGORIES[activeIdx].id)
      if (activeIdx > 0) targetIds.add(FILTER_CATEGORIES[activeIdx - 1].id)
      if (activeIdx < FILTER_CATEGORIES.length - 1) targetIds.add(FILTER_CATEGORIES[activeIdx + 1].id)
    }
    const currentMap = thumbState.src === previewSourceSrc ? thumbState.map : {}
    const missing = Array.from(targetIds)
      .flatMap((id) => FILTER_CATEGORIES.find((c) => c.id === id)?.presets.map((p) => p.id) ?? [])
      .filter((id) => !currentMap[id])
    if (missing.length === 0) return

    let cancelled = false
    void generateFilterThumbnails(previewSourceSrc, 76, Array.from(new Set(missing))).then((thumbs) => {
      if (!cancelled) {
        setThumbState((prev) => ({
          src: previewSourceSrc,
          map: prev.src === previewSourceSrc ? { ...prev.map, ...thumbs } : thumbs,
        }))
      }
    })
    return () => {
      cancelled = true
    }
  }, [previewSourceSrc, openCategory, mobileCategory, thumbState])

  // Keep the active mobile filter tab scrolled into view as user scrolls filters
  useEffect(() => {
    const tabEl = mobileTabRefs.current[mobileCategory]
    if (!tabEl) return
    tabEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
  }, [mobileCategory])

  useEffect(() => {
    return () => {
      if (programmaticScrollTimerRef.current !== null) {
        window.clearTimeout(programmaticScrollTimerRef.current)
      }
      if (scrollSpyRafRef.current !== null) {
        cancelAnimationFrame(scrollSpyRafRef.current)
      }
      if (appliedNoticeTimerRef.current !== null) {
        window.clearTimeout(appliedNoticeTimerRef.current)
      }
    }
  }, [])

  const handleMobileTabClick = (categoryId: FilterCategoryId) => {
    setMobileCategory(categoryId)
    const strip = mobileStripRef.current
    const group = mobileGroupRefs.current[categoryId]
    if (!strip || !group) return

    isProgrammaticScrollRef.current = true
    if (programmaticScrollTimerRef.current !== null) {
      window.clearTimeout(programmaticScrollTimerRef.current)
    }
    const targetLeft = categoryId === FILTER_CATEGORIES[0].id ? 0 : Math.max(0, group.offsetLeft - 4)
    strip.scrollTo({ left: targetLeft, behavior: 'smooth' })
    programmaticScrollTimerRef.current = window.setTimeout(() => {
      isProgrammaticScrollRef.current = false
      programmaticScrollTimerRef.current = null
    }, 550)
  }

  const handleMobileFilterScroll = () => {
    if (isProgrammaticScrollRef.current) return
    if (scrollSpyRafRef.current !== null) return
    scrollSpyRafRef.current = requestAnimationFrame(() => {
      scrollSpyRafRef.current = null
      const strip = mobileStripRef.current
      if (!strip) return
      const marker = strip.scrollLeft + Math.min(84, strip.clientWidth * 0.25)
      let currentCat = FILTER_CATEGORIES[0].id
      for (const category of FILTER_CATEGORIES) {
        const group = mobileGroupRefs.current[category.id]
        if (!group) continue
        if (group.offsetLeft <= marker) {
          currentCat = category.id
        } else {
          break
        }
      }
      setMobileCategory((prev) => (prev === currentCat ? prev : currentCat))
    })
  }

  const currentFilterSignature = isEditingCell
    ? `cell-${selectedCollageCell}:${activeFilter.preset}:${activeFilter.intensity}`
    : `all:${activeFilter.preset}:${activeFilter.intensity}`
  const isCurrentEffectApplied =
    activeFilter.preset !== 'none' && appliedSignature === currentFilterSignature

  const showAppliedCanvasNotice = (label: string) => {
    if (appliedNoticeTimerRef.current !== null) {
      window.clearTimeout(appliedNoticeTimerRef.current)
    }
    setAppliedCanvasNotice(label)
    appliedNoticeTimerRef.current = window.setTimeout(() => {
      appliedNoticeTimerRef.current = null
      setAppliedCanvasNotice(null)
    }, 2600)
  }

  const commitCellCollage = async (
    nextCollage: CollageState,
    recordHistory = true,
    preview = false,
  ) => {
    const seq = ++renderSeqRef.current
    const rendered = await renderCollageImage(nextCollage, preview ? { preview: true } : undefined)
    if (seq !== renderSeqRef.current) return
    setCollage(nextCollage, rendered, recordHistory)
  }

  const updateCellFilter = (
    partial: Partial<FilterSettings>,
    recordHistory = true,
    preview = false,
  ) => {
    if (!collage || selectedCollageCell === null || !selectedCellPhoto) return
    const nextFilter: FilterSettings = {
      ...(selectedCellPhoto.filter ?? DEFAULT_FILTER),
      ...partial,
    }
    const nextCollage: CollageState = {
      ...collage,
      photos: {
        ...collage.photos,
        [selectedCollageCell]: {
          ...selectedCellPhoto,
          filter: nextFilter,
        },
      },
    }
    if (preview) {
      pendingCollageRef.current = nextCollage
      if (previewRafRef.current !== null) return
      previewRafRef.current = requestAnimationFrame(() => {
        previewRafRef.current = null
        const latest = pendingCollageRef.current
        if (!latest) return
        commitCellCollage(latest, false, true)
      })
      return
    }
    commitCellCollage(nextCollage, recordHistory, false)
  }

  const handleSelectPreset = (presetId: string) => {
    const nextIntensity = activeFilter.preset === 'none' ? 100 : activeFilter.intensity
    if (isEditingCell) {
      updateCellFilter({ preset: presetId, intensity: nextIntensity }, true, false)
    } else {
      setFilter({ preset: presetId, intensity: nextIntensity })
    }
  }

  const handleResetActiveFilter = () => {
    setAppliedSignature(null)
    setAppliedCanvasNotice(null)
    if (isEditingCell) {
      void updateCellFilter({ preset: 'none', intensity: 100 }, true, false)
    } else {
      resetFilter()
    }
  }

  const handleToggleCategory = (id: FilterCategoryId) => {
    setOpenCategory((prev) => (prev === id ? null : id))
  }

  const handleApply = async () => {
    if (isEditingCell) {
      if (!collage || selectedCollageCell === null || !selectedCellPhoto || applying) return
      setApplying(true)
      setApplyError(null)
      try {
        await commitCellCollage(collage, true, false)
        setAppliedSignature(currentFilterSignature)
      } catch {
        setApplyError('Could not apply this effect. Try again or use a smaller image.')
      } finally {
        setApplying(false)
      }
      return
    }

    if (!image || !hasPendingAdjustments(adjustments, filter, frame) || applying) return
    const appliedPresetLabel =
      FILTER_CATEGORIES.flatMap((c) => c.presets).find((p) => p.id === filter.preset)?.label ??
      'Effect'
    setApplying(true)
    setApplyError(null)
    try {
      const nextSrc = await renderProcessedDataUrl(
        image.src,
        image.width,
        image.height,
        adjustments,
        filter,
        frame,
      )
      commitState({
        image: { src: nextSrc, width: image.width, height: image.height },
        adjustments: { ...DEFAULT_ADJUSTMENTS },
        filter: { ...DEFAULT_FILTER },
        frame: { ...DEFAULT_FRAME },
      })
      setAppliedSignature(null)
      showAppliedCanvasNotice(`${appliedPresetLabel} applied`)
    } catch {
      setApplyError('Could not apply this effect. Try again or use a smaller image.')
    } finally {
      setApplying(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {applyError && (
        <p role="alert" className="text-xs text-rose-600 dark:text-rose-300">
          {applyError}
        </p>
      )}

      {appliedCanvasNotice && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300"
        >
          <Check className="h-3.5 w-3.5 shrink-0" />
          <span>{appliedCanvasNotice}</span>
        </div>
      )}

      {/* MOBILE (< md): Compact Fotor-style Horizontal Filter Browser */}
      <div className="flex flex-col gap-2.5 md:hidden">
        <div className="flex items-center justify-between px-0.5">
          <button
            type="button"
            onClick={() => {
              if (activeFilter.preset !== 'none') handleResetActiveFilter()
              else onCloseMobilePanel?.()
            }}
            aria-label={activeFilter.preset !== 'none' ? 'Reset filter' : 'Close filters panel'}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-100">Filters</span>
            {selectedCellPhoto && selectedCollageCell !== null && (
              <button
                type="button"
                onClick={() => setApplyScope((prev) => (prev === 'cell' ? 'all' : 'cell'))}
                title="Switch between selected photo and whole canvas"
                className="cursor-pointer rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700 transition hover:bg-teal-100 dark:bg-teal-500/15 dark:text-teal-300"
              >
                {isEditingCell ? `Photo #${selectedCollageCell + 1}` : 'All'}
              </button>
            )}
          </div>
          <button
            type="button"
            disabled={activeFilter.preset === 'none' || applying}
            onClick={() => void handleApply()}
            aria-label={isCurrentEffectApplied ? 'Effect applied' : 'Apply filter'}
            className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-white transition disabled:opacity-35 ${
              isCurrentEffectApplied
                ? 'bg-emerald-600 ring-2 ring-emerald-200 dark:bg-emerald-500 dark:ring-emerald-500/30'
                : 'bg-teal-600 hover:bg-teal-700'
            }`}
          >
            <Check className="h-4 w-4" />
          </button>
        </div>

        {activeFilter.preset !== 'none' && (
          <RangeSlider
            id="mob-filter-intensity"
            label="Intensity"
            min={0}
            max={100}
            value={activeFilter.intensity}
            defaultValue={100}
            unit="%"
            onInteractionEnd={() => {
              if (isEditingCell && pendingCollageRef.current) {
                const latest = pendingCollageRef.current
                pendingCollageRef.current = null
                commitCellCollage(latest, true, false)
              }
            }}
            onChange={(val) => {
              if (isEditingCell) updateCellFilter({ intensity: val }, false, true)
              else setFilter({ intensity: val })
            }}
            onReset={() => {
              if (isEditingCell) updateCellFilter({ intensity: 100 }, true, false)
              else setFilter({ intensity: 100 })
            }}
          />
        )}

        <div className="no-scrollbar flex items-center gap-3 overflow-x-auto border-b border-slate-100 pb-1.5 dark:border-slate-800">
          {FILTER_CATEGORIES.map((category) => {
            const isTabActive = mobileCategory === category.id
            return (
              <button
                key={category.id}
                ref={(el) => {
                  mobileTabRefs.current[category.id] = el
                }}
                type="button"
                onClick={() => handleMobileTabClick(category.id)}
                className={`relative shrink-0 cursor-pointer pb-1 text-[11px] font-semibold transition ${
                  isTabActive
                    ? 'text-teal-600 dark:text-teal-400'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {category.label}
                {isTabActive && (
                  <span className="absolute right-0 -bottom-[7px] left-0 h-0.5 rounded-full bg-teal-600 dark:bg-teal-400" />
                )}
              </button>
            )
          })}
        </div>

        <div
          ref={mobileStripRef}
          onScroll={handleMobileFilterScroll}
          className="no-scrollbar relative flex items-start gap-2 overflow-x-auto pb-1"
        >
          <button
            type="button"
            onClick={handleResetActiveFilter}
            className="flex w-16 shrink-0 cursor-pointer flex-col items-center gap-1 text-center"
          >
            <div
              className={`aspect-square w-full overflow-hidden rounded-lg bg-slate-100 transition dark:bg-slate-800 ${
                activeFilter.preset === 'none'
                  ? 'ring-2 ring-teal-500 ring-offset-1 dark:ring-offset-[#14171f]'
                  : 'border border-slate-200 dark:border-slate-700'
              }`}
            >
              {thumbnails.none ? (
                <img src={thumbnails.none} alt="Original" className="h-full w-full object-cover" />
              ) : (
                <div className="h-full w-full bg-slate-200 dark:bg-slate-700" />
              )}
            </div>
            <span
              className={`w-full truncate text-[10px] ${
                activeFilter.preset === 'none'
                  ? 'font-semibold text-teal-600 dark:text-teal-400'
                  : 'font-medium text-slate-600 dark:text-slate-300'
              }`}
            >
              Original
            </span>
          </button>

          {FILTER_CATEGORIES.map((category, catIdx) => (
            <div
              key={category.id}
              ref={(el) => {
                mobileGroupRefs.current[category.id] = el
              }}
              data-category-id={category.id}
              className="flex shrink-0 items-start gap-2"
            >
              {catIdx > 0 && (
                <span
                  aria-hidden="true"
                  className="mt-2 h-14 w-px shrink-0 rounded-full bg-slate-200 dark:bg-slate-700"
                />
              )}
              {category.presets.map((preset) => {
                const isSelected = activeFilter.preset === preset.id
                const thumbSrc = thumbnails[preset.id]
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setMobileCategory(category.id)
                      handleSelectPreset(preset.id)
                    }}
                    className="flex w-16 shrink-0 cursor-pointer flex-col items-center gap-1 text-center"
                  >
                    <div
                      className={`aspect-square w-full overflow-hidden rounded-lg bg-slate-100 transition dark:bg-slate-800 ${
                        isSelected
                          ? 'ring-2 ring-teal-500 ring-offset-1 dark:ring-offset-[#14171f]'
                          : 'border border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {thumbSrc ? (
                        <img src={thumbSrc} alt={preset.label} className="h-full w-full object-cover" />
                      ) : (
                        <div className="h-full w-full animate-pulse bg-slate-200 dark:bg-slate-700" />
                      )}
                    </div>
                    <span
                      className={`w-full truncate text-[10px] ${
                        isSelected
                          ? 'font-semibold text-teal-600 dark:text-teal-400'
                          : 'font-medium text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {preset.label}
                    </span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </div>

      {/* DESKTOP (md+): Existing Category Accordion List */}
      <div className="hidden flex-col gap-3 md:flex">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Effects
          </h2>
          {selectedCellPhoto && selectedCollageCell !== null && (
            <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
              {isEditingCell ? `Photo #${selectedCollageCell + 1}` : 'All'}
            </span>
          )}
        </div>
        {activeFilter.preset !== 'none' && (
          <button
            type="button"
            onClick={handleResetActiveFilter}
            className="flex cursor-pointer items-center gap-1 text-[11px] font-medium text-slate-500 transition hover:text-teal-600 dark:text-slate-400 dark:hover:text-teal-400"
          >
            <RotateCcw className="h-3 w-3" />
            Original
          </button>
        )}
      </div>

      {/* Scope switcher when a collage/template cell photo is selected */}
      {selectedCellPhoto && selectedCollageCell !== null && (
        <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-900/60">
          <button
            type="button"
            onClick={() => setApplyScope('cell')}
            className={`cursor-pointer rounded-md py-1 text-[11px] font-semibold transition ${
              isEditingCell
                ? 'bg-teal-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            Photo #{selectedCollageCell + 1} Only
          </button>
          <button
            type="button"
            onClick={() => setApplyScope('all')}
            className={`cursor-pointer rounded-md py-1 text-[11px] font-semibold transition ${
              !isEditingCell
                ? 'bg-teal-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            Whole Canvas
          </button>
        </div>
      )}

      {/* Category Dropdown List */}
      <div className="flex flex-col gap-2">
        {FILTER_CATEGORIES.map((category) => {
          const isOpen = openCategory === category.id
          const hasSelectedInCategory = category.presets.some((p) => p.id === activeFilter.preset)
          const coverThumb = thumbnails[category.presets[0].id]

          return (
            <div
              key={category.id}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#1f222d]"
            >
              <button
                type="button"
                onClick={() => handleToggleCategory(category.id)}
                className="flex w-full cursor-pointer items-center justify-between p-2 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/70"
              >
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 shrink-0 overflow-hidden rounded-md bg-slate-100 dark:bg-slate-800">
                    {coverThumb ? (
                      <img src={coverThumb} alt="" className="h-full w-full object-cover" />
                    ) : previewSourceSrc ? (
                      <div className="h-full w-full animate-pulse bg-slate-200 dark:bg-slate-700" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                        <FlaskConical className="h-3.5 w-3.5" />
                      </div>
                    )}
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      hasSelectedInCategory
                        ? 'text-teal-600 dark:text-teal-400'
                        : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {category.label}
                  </span>
                </div>
                <span className="pr-1 text-slate-400 dark:text-slate-400">
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </span>
              </button>

              {isOpen && (
                <div className="flex flex-col gap-2.5 border-t border-slate-100 p-2.5 dark:border-slate-800">
                  {Array.from(
                    { length: Math.ceil(category.presets.length / 3) },
                    (_, rowIdx) => category.presets.slice(rowIdx * 3, rowIdx * 3 + 3),
                  ).map((row, rowIdx) => {
                    const rowHasSelected = row.some((p) => p.id === activeFilter.preset)
                    return (
                      <div key={rowIdx} className="flex flex-col gap-2.5">
                        <div className="grid grid-cols-3 gap-2">
                          {row.map((preset) => {
                            const isSelected = activeFilter.preset === preset.id
                            const thumbSrc = thumbnails[preset.id]
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => handleSelectPreset(preset.id)}
                                className="group flex cursor-pointer flex-col items-center gap-1 text-center"
                              >
                                <div
                                  className={`aspect-square w-full overflow-hidden rounded-md bg-slate-100 transition dark:bg-slate-800 ${
                                    isSelected
                                      ? 'ring-2 ring-teal-500 ring-offset-1 dark:ring-offset-[#1f222d]'
                                      : 'border border-slate-200/80 group-hover:border-slate-300 dark:border-slate-700 dark:group-hover:border-slate-600'
                                  }`}
                                >
                                  {thumbSrc ? (
                                    <img
                                      src={thumbSrc}
                                      alt={preset.label}
                                      className="h-full w-full object-cover transition duration-200 group-hover:scale-105"
                                    />
                                  ) : previewSourceSrc ? (
                                    <div className="h-full w-full animate-pulse bg-slate-200 dark:bg-slate-700" />
                                  ) : (
                                    <div className="flex h-full w-full items-center justify-center bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                                      <FlaskConical className="h-4 w-4" />
                                    </div>
                                  )}
                                </div>
                                <span
                                  className={`w-full truncate text-[11px] ${
                                    isSelected
                                      ? 'font-semibold text-teal-600 dark:text-teal-400'
                                      : 'font-medium text-slate-700 dark:text-slate-300'
                                  }`}
                                >
                                  {preset.label}
                                </span>
                              </button>
                            )
                          })}
                        </div>

                        {rowHasSelected && (
                          <div className="flex flex-col gap-2.5 py-1.5">
                            <RangeSlider
                              id="filter-intensity"
                              label="Intensity"
                              min={0}
                              max={100}
                              value={activeFilter.intensity}
                              defaultValue={100}
                              unit="%"
                              onInteractionEnd={() => {
                                if (isEditingCell && pendingCollageRef.current) {
                                  const latest = pendingCollageRef.current
                                  pendingCollageRef.current = null
                                  commitCellCollage(latest, true, false)
                                }
                              }}
                              onChange={(val) => {
                                if (isEditingCell) {
                                  updateCellFilter({ intensity: val }, false, true)
                                } else {
                                  setFilter({ intensity: val })
                                }
                              }}
                              onReset={() => {
                                if (isEditingCell) {
                                  updateCellFilter({ intensity: 100 }, true, false)
                                } else {
                                  setFilter({ intensity: 100 })
                                }
                              }}
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                disabled={applying}
                                onClick={handleApply}
                                aria-pressed={isCurrentEffectApplied}
                                className={`flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold shadow-xs transition disabled:opacity-60 ${
                                  isCurrentEffectApplied
                                    ? 'border border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25'
                                    : 'bg-teal-600 text-white hover:bg-teal-700'
                                }`}
                              >
                                {applying ? (
                                  'Applying...'
                                ) : isCurrentEffectApplied ? (
                                  <>
                                    <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                                    <span>Applied</span>
                                  </>
                                ) : (
                                  'Apply'
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={handleResetActiveFilter}
                                className="h-8 cursor-pointer rounded-md border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
      </div>
    </div>
  )
}
