'use client'

import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crop,
  FlaskConical,
  Frame,
  Home,
  Image as ImageIcon,
  LayoutGrid,
  LayoutTemplate,
  Shapes,
  SlidersHorizontal,
  Type,
  Upload,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { ThemeToggle } from '@/components/ThemeToggle'
import { useEditorStore } from '@/store/editorStore'
import { DEFAULT_ADJUSTMENTS, DEFAULT_FILTER, DEFAULT_FRAME } from '@/types/editor'
import type { EditorTab } from '@/types/editor'
import { AdjustmentsPanel } from './panels/AdjustmentsPanel'
import { BackgroundPanel } from './panels/BackgroundPanel'
import { CellAdjustPanel } from './panels/CellAdjustPanel'
import { CollagePanel, type MobileCollageDrawerTab } from './panels/CollagePanel'
import { CropPanel } from './panels/CropPanel'
import { FiltersPanel } from './panels/FiltersPanel'
import { FramesPanel } from './panels/FramesPanel'
import { ShadowsPanel } from './panels/ShadowsPanel'
import { ShapesPanel } from './panels/ShapesPanel'
import { TemplatesPanel, type MobileTemplatesDrawerTab } from './panels/TemplatesPanel'
import { TextEffectsPanel } from './panels/TextEffectsPanel'
import { TextPanel } from './panels/TextPanel'
import { ConfirmDiscardModal } from './ui/ConfirmDiscardModal'

const NAV_TABS: Array<{
  id: EditorTab
  label: string
  description: string
  Icon: typeof Crop
}> = [
  {
    id: 'crop',
    label: 'Crop',
    description: 'Shapes, aspect ratios, rotate & resize',
    Icon: Crop,
  },
  {
    id: 'adjust',
    label: 'Adjust',
    description: 'Light, color, structure, vignette & grain',
    Icon: SlidersHorizontal,
  },
  {
    id: 'filters',
    label: 'Effects',
    description: 'Color presets & artistic photo styles',
    Icon: FlaskConical,
  },
  {
    id: 'frames',
    label: 'Frames',
    description: 'Classic & stylish borders and mats',
    Icon: Frame,
  },
  {
    id: 'text',
    label: 'Text',
    description: 'Typography, shadows & alignment',
    Icon: Type,
  },
  {
    id: 'collage',
    label: 'Collage',
    description: 'Multi-photo SVG layout grids',
    Icon: LayoutGrid,
  },
  {
    id: 'templates',
    label: 'Templates',
    description: 'Curated collage templates with text',
    Icon: LayoutTemplate,
  },
  {
    id: 'background',
    label: 'Background',
    description: 'Solid colors & preset background images',
    Icon: ImageIcon,
  },
  {
    id: 'shapes',
    label: 'Shapes',
    description: 'Customizable vector shapes & strokes',
    Icon: Shapes,
  },
]

type EditorSidebarProps = {
  mobileMenuOpen: boolean
  onOpenMobileMenu: () => void
  onCloseMobileMenu: () => void
  onUploadClick: () => void
}

export function EditorSidebar({
  mobileMenuOpen,
  onOpenMobileMenu,
  onCloseMobileMenu,
  onUploadClick,
}: EditorSidebarProps) {
  const image = useEditorStore((s) => s.image)
  const collage = useEditorStore((s) => s.collage)
  const imageLoadVersion = useEditorStore((s) => s.imageLoadVersion)
  const selectedCollageCell = useEditorStore((s) => s.selectedCollageCell)
  const activeTab = useEditorStore((s) => s.activeTab)
  const setActiveTab = useEditorStore((s) => s.setActiveTab)
  const commitState = useEditorStore((s) => s.commitState)
  const setSelectedCollageCell = useEditorStore((s) => s.setSelectedCollageCell)
  const setCollageZoomEditCell = useEditorStore((s) => s.setCollageZoomEditCell)
  const setTemplatePhotoEditMode = useEditorStore((s) => s.setTemplatePhotoEditMode)
  const shadowsPanelOpen = useEditorStore((s) => s.shadowsPanelOpen)
  const setShadowsPanelOpen = useEditorStore((s) => s.setShadowsPanelOpen)
  const textEffectsPanelOpen = useEditorStore((s) => s.textEffectsPanelOpen)
  const setTextEffectsPanelOpen = useEditorStore((s) => s.setTextEffectsPanelOpen)
  const cellAdjustPanelOpen = useEditorStore((s) => s.cellAdjustPanelOpen)
  const setCellAdjustPanelOpen = useEditorStore((s) => s.setCellAdjustPanelOpen)
  const [collapsed, setCollapsed] = useState(false)
  const [mobileExpanded, setMobileExpanded] = useState(false)
  const [panelWidth, setPanelWidth] = useState(276)
  const [mobileCollageTab, setMobileCollageTab] = useState<MobileCollageDrawerTab>('layouts')
  const [mobileTemplatesTab, setMobileTemplatesTab] = useState<MobileTemplatesDrawerTab>('edit')
  const [showUploadPrompt, setShowUploadPrompt] = useState(false)
  const [showCollageConfirm, setShowCollageConfirm] = useState(false)
  const [mobileToolsDropdownOpen, setMobileToolsDropdownOpen] = useState(true)
  const navBtnRefs = useRef<Partial<Record<EditorTab, HTMLButtonElement | null>>>({})
  const lastImageLoadVersionRef = useRef(imageLoadVersion)
  const panelRef = useRef<HTMLDivElement | null>(null)

  const hideMobileMainRail = Boolean(
    image &&
      collage &&
      selectedCollageCell !== null &&
      (activeTab === 'collage' ||
        activeTab === 'templates' ||
        activeTab === 'adjust' ||
        activeTab === 'filters' ||
        Boolean(collage.activeStaticTemplateId)),
  )

  useEffect(() => {
    const btn = navBtnRefs.current[activeTab]
    if (!btn || typeof window === 'undefined' || window.innerWidth >= 768) return
    btn.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' })
  }, [activeTab])

  useEffect(() => {
    if (lastImageLoadVersionRef.current === imageLoadVersion) return
    lastImageLoadVersionRef.current = imageLoadVersion
    setMobileTemplatesTab('browse')
    if (activeTab === 'templates') setCollapsed(false)
  }, [activeTab, imageLoadVersion])

  useEffect(() => {
    if (!showUploadPrompt) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowUploadPrompt(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [showUploadPrompt])

  const activeTabMeta = NAV_TABS.find((t) => t.id === activeTab) ?? NAV_TABS[0]
  const ActiveIcon = activeTabMeta.Icon
  const visibleNavTabs = activeTab === 'templates' || activeTab === 'collage'
    ? NAV_TABS.filter((tab) => tab.id !== 'adjust')
    : NAV_TABS

  const promptOpen = showUploadPrompt && !image

  const closeMobilePanelOnly = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setCollapsed(true)
    }
  }

  return (
    <aside className="relative flex w-full min-w-0 max-w-full shrink-0 flex-col-reverse overflow-hidden bg-transparent md:h-auto md:w-auto md:overflow-visible md:flex-row md:border-r md:border-slate-200 md:bg-white dark:md:border-slate-800 dark:md:bg-[#161922]">
      {/* Navigation Rail: horizontal scrollable bottom bar (5 visible at once) on mobile, vertical left rail on tablet/desktop */}
      <nav
        aria-label="Editor tools"
        className={`no-scrollbar w-full min-w-0 max-w-full shrink-0 snap-x snap-mandatory items-center justify-start gap-0 overflow-x-auto border-t border-slate-200 bg-white/95 px-0 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] backdrop-blur-md dark:border-slate-800 dark:bg-[#11131a]/95 md:flex md:w-[76px] md:snap-none md:flex-col md:justify-start md:gap-1 md:overflow-y-auto md:border-t-0 md:border-r md:bg-slate-50/95 md:px-1.5 md:py-3 dark:md:bg-[#11131a] lg:w-[84px] ${
          hideMobileMainRail ? 'hidden' : 'flex'
        }`}
      >
        {visibleNavTabs.map(({ id, label, Icon }) => {
          const isTabActive = activeTab === id && !collapsed
          return (
            <button
              key={id}
              ref={(el) => {
                navBtnRefs.current[id] = el
              }}
              type="button"
              onClick={() => {
                if (!image && id !== 'collage' && id !== 'templates' && id !== 'background') {
                  setActiveTab(id)
                  setCollapsed(false)
                  setShowUploadPrompt(true)
                  return
                }
                if (activeTab === 'templates' && id === 'collage' && collage?.activeStaticTemplateId) {
                  setShowCollageConfirm(true)
                  return
                }
                if (activeTab === id) {
                  setCollapsed((v) => !v)
                } else {
                  setActiveTab(id)
                  if (collapsed) setCollapsed(false)
                }
              }}
              className={`group touch-manipulation flex w-1/5 min-w-[20%] shrink-0 snap-start cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 transition md:w-auto md:min-w-0 md:snap-align-none md:gap-1 md:px-0 md:py-2 ${
                isTabActive
                  ? 'text-teal-600 dark:text-teal-400'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <span
                className={`flex h-7 w-9 items-center justify-center rounded-lg transition md:h-10 md:w-10 md:rounded-xl ${
                  isTabActive
                    ? 'bg-teal-600 text-white shadow-xs dark:bg-teal-500 dark:text-white'
                    : 'group-hover:bg-slate-200/70 dark:group-hover:bg-slate-800/80'
                }`}
              >
                <Icon className="h-[18px] w-[18px] md:h-5 md:w-5" strokeWidth={1.8} />
              </span>
              <span className="w-full truncate px-0.5 text-center text-[10.5px] font-semibold tracking-tight md:text-[10.5px]">
                {label}
              </span>
            </button>
          )
        })}
      </nav>

      {/* Mobile Fotor-Style Left Slide-Over Drawer Menu with Collapsible Image Tools Dropdown */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            aria-hidden="true"
            onClick={onCloseMobileMenu}
            className="absolute inset-0 bg-slate-950/50 backdrop-blur-[1px]"
          />

          <div
            role="dialog"
            aria-label="Editor tools menu"
            className="relative flex h-full w-[78vw] max-w-[290px] flex-col overflow-hidden bg-white shadow-2xl dark:bg-[#14171f]"
          >
            {/* Drawer Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
              <span className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                PIXORA
              </span>
              <button
                type="button"
                onClick={onCloseMobileMenu}
                aria-label="Close menu"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="editor-scrollbar flex flex-1 flex-col gap-2 overflow-y-auto p-3.5">
              {/* Primary Action Button */}
              <button
                type="button"
                onClick={() => {
                  onCloseMobileMenu()
                  onUploadClick()
                }}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-700"
              >
                <Upload className="h-4 w-4" />
                <span>{image ? 'Replace Image' : 'Upload New Image'}</span>
              </button>

              {/* Back to Home */}
              <Link
                href="/"
                onClick={onCloseMobileMenu}
                className="flex items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Home className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                <span>Back to Home</span>
              </Link>

              <div className="my-1 h-px bg-slate-200 dark:bg-slate-800" />

              {/* Collapsible Image Tools Dropdown */}
              <button
                type="button"
                onClick={() => setMobileToolsDropdownOpen((v) => !v)}
                aria-expanded={mobileToolsDropdownOpen}
                className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2.5 text-left text-sm font-semibold text-slate-800 transition hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <span className="flex items-center gap-2.5">
                  <LayoutGrid className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                  <span>Image Tools</span>
                </span>
                {mobileToolsDropdownOpen ? (
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                )}
              </button>

              {mobileToolsDropdownOpen && (
                <div className="flex flex-col gap-0.5 pl-2">
                  {visibleNavTabs.map(({ id, label, description, Icon }) => {
                    const isSelected = activeTab === id
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          if (activeTab === 'templates' && id === 'collage' && collage?.activeStaticTemplateId) {
                            onCloseMobileMenu()
                            setShowCollageConfirm(true)
                            return
                          }
                          setActiveTab(id)
                          setCollapsed(false)
                          onCloseMobileMenu()
                          if (!image && id !== 'collage' && id !== 'templates' && id !== 'background') {
                            setShowUploadPrompt(true)
                          }
                        }}
                        className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition ${
                          isSelected
                            ? 'bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300'
                            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                            isSelected
                              ? 'bg-teal-600 text-white'
                              : 'bg-slate-100 text-teal-600 dark:bg-slate-800 dark:text-teal-400'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" strokeWidth={1.9} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-semibold">{label}</div>
                          <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                            {description}
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}

              <div className="my-1 h-px bg-slate-200 dark:bg-slate-800" />

              {/* Theme Toggle Row */}
              <div className="flex items-center justify-between rounded-lg px-2.5 py-2">
                <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  Theme Mode
                </span>
                <ThemeToggle />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Active Tool Panel Drawer: bottom sheet on mobile, fixed side panel on md+ */}
      {(!collapsed || shadowsPanelOpen || textEffectsPanelOpen || cellAdjustPanelOpen) && (
        <div
          ref={panelRef}
          style={{ '--editor-panel-width': `${panelWidth}px` } as CSSProperties}
          className={`${
            !image && activeTab !== 'collage' && activeTab !== 'templates' && activeTab !== 'background'
              ? 'hidden md:flex'
              : 'flex'
          } ${hideMobileMainRail ? 'pb-[62px] md:pb-0' : ''} relative w-full min-w-0 max-w-full flex-col overflow-hidden rounded-t-2xl border-t border-slate-200/90 bg-white shadow-[0_-8px_28px_rgba(15,23,42,0.08)] dark:border-slate-800 dark:bg-[#161922] dark:shadow-[0_-8px_28px_rgba(0,0,0,0.45)] md:h-auto md:max-h-none md:w-[var(--editor-panel-width)] md:rounded-none md:border-t-0 md:shadow-none dark:md:shadow-none`}
        >
          {/* Mobile Bottom-Sheet Header */}
          {(image || activeTab === 'collage' || activeTab === 'templates' || activeTab === 'background') &&
            (activeTab === 'templates' && mobileTemplatesTab === 'browse' ? (
              <div className="relative flex shrink-0 items-center justify-between border-b border-slate-100 px-3 pt-3 pb-2 dark:border-slate-800/90 md:hidden">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1.5 left-1/2 h-1 w-9 -translate-x-1/2 rounded-full bg-slate-300 dark:bg-slate-600"
                />
                <button
                  type="button"
                  onClick={() => setCollapsed(true)}
                  title="Close templates drawer"
                  aria-label="Close templates drawer"
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  Templates
                </span>
                <button
                  type="button"
                  onClick={() => setMobileExpanded((v) => !v)}
                  title={mobileExpanded ? 'Compact drawer' : 'Expand drawer'}
                  aria-label={mobileExpanded ? 'Compact drawer' : 'Expand drawer'}
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  {mobileExpanded ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronUp className="h-4 w-4" />
                  )}
                </button>
              </div>
            ) : activeTab === 'collage' || activeTab === 'templates' ? (
              <div className="relative flex shrink-0 items-center justify-between border-b border-slate-100 px-3 pt-3.5 pb-2 dark:border-slate-800/90 md:hidden">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1.5 left-1/2 h-1 w-9 -translate-x-1/2 rounded-full bg-slate-300 dark:bg-slate-600"
                />
                <button
                  type="button"
                  onClick={() => setCollapsed(true)}
                  title={activeTab === 'collage' ? 'Close collage drawer' : 'Close templates drawer'}
                  aria-label={activeTab === 'collage' ? 'Close collage drawer' : 'Close templates drawer'}
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>

                <div className="flex items-center gap-4">
                  {activeTab === 'collage'
                    ? (
                        [
                          { id: 'layouts', label: 'Layouts' },
                          { id: 'spacing', label: 'Spacing' },
                          { id: 'photos', label: 'Photos' },
                        ] as const
                      ).map((t) => {
                        const active = mobileCollageTab === t.id
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setMobileCollageTab(t.id)}
                            className={`relative cursor-pointer pb-1 text-xs font-semibold transition ${
                              active
                                ? 'text-teal-600 dark:text-teal-400'
                                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                            }`}
                          >
                            {t.label}
                            {active && (
                              <span className="absolute right-0 -bottom-[9px] left-0 h-0.5 rounded-full bg-teal-600 dark:bg-teal-400" />
                            )}
                          </button>
                        )
                      })
                    : (
                        [
                          { id: 'browse', label: 'Templates' },
                          { id: 'edit', label: 'Edit' },
                          { id: 'tools', label: 'Tools' },
                        ] as const
                      ).map((t) => {
                        const active = mobileTemplatesTab === t.id
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setMobileTemplatesTab(t.id)}
                            className={`relative cursor-pointer pb-1 text-xs font-semibold transition ${
                              active
                                ? 'text-teal-600 dark:text-teal-400'
                                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                            }`}
                          >
                            {t.label}
                            {active && (
                              <span className="absolute right-0 -bottom-[9px] left-0 h-0.5 rounded-full bg-teal-600 dark:bg-teal-400" />
                            )}
                          </button>
                        )
                      })}
                </div>

                <button
                  type="button"
                  onClick={() => setMobileExpanded((v) => !v)}
                  title={mobileExpanded ? 'Compact drawer' : 'Expand drawer'}
                  aria-label={mobileExpanded ? 'Compact drawer' : 'Expand drawer'}
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  {mobileExpanded ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronUp className="h-4 w-4" />
                  )}
                </button>
              </div>
            ) : activeTab === 'adjust' || activeTab === 'filters' || activeTab === 'crop' ? (
              <div className="relative flex h-4 shrink-0 items-center justify-center md:hidden">
                <span
                  aria-hidden="true"
                  className="h-1 w-8 rounded-full bg-slate-200 dark:bg-slate-700"
                />
              </div>
            ) : (
              <div className="relative flex shrink-0 items-center justify-between border-b border-slate-100 px-3.5 py-2 dark:border-slate-800/90 md:hidden">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400">
                    <ActiveIcon className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    {activeTabMeta.label}
                  </span>
                </div>

                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1.5 left-1/2 h-1 w-8 -translate-x-1/2 rounded-full bg-slate-200 dark:bg-slate-700"
                />

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={onOpenMobileMenu}
                    className="mr-1 cursor-pointer rounded-md bg-teal-50 px-2 py-1 text-[11px] font-semibold text-teal-700 transition hover:bg-teal-100 dark:bg-teal-500/15 dark:text-teal-300"
                  >
                    Tools
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileExpanded((v) => !v)}
                    title={mobileExpanded ? 'Compact panel' : 'Expand panel'}
                    aria-label={mobileExpanded ? 'Compact panel' : 'Expand panel'}
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    {mobileExpanded ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronUp className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCollapsed(true)}
                    title="Hide tool panel"
                    aria-label="Hide tool panel"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}

          <div
            onClick={() => {
              if (
                !image &&
                activeTab !== 'collage' &&
                activeTab !== 'templates' &&
                activeTab !== 'background'
              ) {
                setShowUploadPrompt(true)
              }
            }}
            className={`editor-scrollbar overflow-y-auto md:h-auto md:max-h-none md:flex-1 md:p-4 ${
              activeTab === 'templates' && mobileTemplatesTab === 'browse'
                ? mobileExpanded
                  ? 'h-[68dvh] max-h-[540px] p-3 sm:p-4'
                  : 'h-[42dvh] min-h-[260px] max-h-[340px] p-3 sm:p-4'
                : activeTab === 'adjust' || activeTab === 'filters' || activeTab === 'crop'
                  ? 'h-auto max-h-[38dvh] px-3 pt-1 pb-2.5'
                  : activeTab === 'collage' || activeTab === 'templates' || activeTab === 'background'
                    ? mobileExpanded
                      ? 'h-[64dvh] max-h-[540px] p-3 sm:p-4'
                      : 'h-[40dvh] min-h-[250px] max-h-[340px] p-3 sm:p-4'
                    : mobileExpanded
                      ? 'h-[50dvh] max-h-[450px] p-3 sm:p-4'
                      : 'h-[33dvh] min-h-[220px] max-h-[290px] p-3 sm:p-4'
            } ${
              !image &&
              activeTab !== 'collage' &&
              activeTab !== 'templates' &&
              activeTab !== 'background'
                ? 'cursor-pointer'
                : ''
            }`}
          >
            <div
              aria-disabled={
                !image &&
                activeTab !== 'collage' &&
                activeTab !== 'templates' &&
                activeTab !== 'background'
              }
              className={
                !image &&
                activeTab !== 'collage' &&
                activeTab !== 'templates' &&
                activeTab !== 'background'
                  ? 'pointer-events-none select-none opacity-55'
                  : undefined
              }
            >
              {shadowsPanelOpen ? (
                <ShadowsPanel />
              ) : textEffectsPanelOpen ? (
                <TextEffectsPanel />
              ) : cellAdjustPanelOpen ? (
                <CellAdjustPanel />
              ) : activeTab === 'crop' ? (
                <CropPanel onCloseMobilePanel={closeMobilePanelOnly} />
              ) : activeTab === 'adjust' ? (
                <AdjustmentsPanel onCloseMobilePanel={closeMobilePanelOnly} />
              ) : activeTab === 'filters' ? (
                <FiltersPanel onCloseMobilePanel={closeMobilePanelOnly} />
              ) : activeTab === 'frames' ? (
                <FramesPanel />
              ) : activeTab === 'text' ? (
                <TextPanel />
              ) : activeTab === 'collage' ? (
                <CollagePanel mobileSection={mobileCollageTab} />
              ) : activeTab === 'templates' ? (
                <TemplatesPanel
                  mobileSection={mobileTemplatesTab}
                  onSectionChange={(section) => {
                    setMobileTemplatesTab(section)
                    setCollapsed(false)
                  }}
                />
              ) : activeTab === 'background' ? (
                <BackgroundPanel />
              ) : (
                <ShapesPanel />
              )}
            </div>
          </div>
          <div
            role="separator"
            aria-label="Resize editor sidebar"
            aria-orientation="vertical"
            aria-valuemin={220}
            aria-valuemax={420}
            aria-valuenow={panelWidth}
            title="Drag to resize sidebar"
            onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
            onPointerMove={(e) => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
              const panelLeft = panelRef.current?.getBoundingClientRect().left
              if (panelLeft === undefined) return
              setPanelWidth(Math.max(220, Math.min(420, Math.round(e.clientX - panelLeft))))
            }}
            onPointerUp={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId)
              }
            }}
            className="absolute top-0 right-0 z-20 hidden h-full w-1 touch-none cursor-col-resize bg-transparent transition-colors hover:bg-teal-500/45 active:bg-teal-500/60 md:block"
          />
        </div>
      )}

      {/* Desktop / Tablet Collapse Toggle Handle */}
      <button
        type="button"
        onClick={() => {
          if (shadowsPanelOpen) setShadowsPanelOpen(false)
          if (textEffectsPanelOpen) setTextEffectsPanelOpen(false)
          if (cellAdjustPanelOpen) setCellAdjustPanelOpen(false)
          setCollapsed((v) => !v)
        }}
        title={collapsed ? 'Expand panel' : 'Collapse panel'}
        aria-label={collapsed ? 'Expand panel' : 'Collapse panel'}
        className="absolute top-1/2 -right-3.5 z-20 hidden h-12 w-3.5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-r-md border border-l-0 border-slate-200 bg-white text-slate-500 shadow-xs transition hover:text-slate-800 dark:border-slate-700 dark:bg-[#161922] dark:text-slate-400 dark:hover:text-slate-100 md:flex"
      >
        {collapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronLeft className="h-3 w-3" />}
      </button>

      {/* Upload First Popup */}
      {promptOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="upload-first-title"
          onClick={() => setShowUploadPrompt(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-xs rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-xl dark:border-slate-800 dark:bg-[#161922]"
          >
            <button
              type="button"
              onClick={() => setShowUploadPrompt(false)}
              aria-label="Close"
              className="absolute right-3 top-3 flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400">
              <Upload className="h-5 w-5" />
            </div>

            <h3
              id="upload-first-title"
              className="text-sm font-semibold text-slate-900 dark:text-white"
            >
              Upload an image first
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Open an image to enable Crop, Adjust, Effects, Frames, Text, and Shapes.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShowUploadPrompt(false)}
                className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowUploadPrompt(false)
                  onUploadClick()
                }}
                className="cursor-pointer rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-700"
              >
                Upload Image
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDiscardModal
        open={showCollageConfirm}
        title="Switch to Collage?"
        message="You are currently editing a template. Switching to Collage may discard your template edits when you select a layout. Are you sure you want to continue?"
        confirmLabel="Continue to Collage"
        cancelLabel="Stay on Templates"
        onCancel={() => setShowCollageConfirm(false)}
        onConfirm={() => {
          setShowCollageConfirm(false)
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
          setSelectedCollageCell(null)
          setCollageZoomEditCell(null)
          setTemplatePhotoEditMode(false)
          setActiveTab('collage')
          setCollapsed(false)
        }}
      />
    </aside>
  )
}
