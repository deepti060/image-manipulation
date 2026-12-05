'use client'

import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crop,
  FlaskConical,
  Frame,
  Shapes,
  SlidersHorizontal,
  Type,
  Upload,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useEditorStore } from '@/store/editorStore'
import type { EditorTab } from '@/types/editor'
import { AdjustmentsPanel } from './panels/AdjustmentsPanel'
import { CropPanel } from './panels/CropPanel'
import { FiltersPanel } from './panels/FiltersPanel'
import { FramesPanel } from './panels/FramesPanel'
import { ShapesPanel } from './panels/ShapesPanel'
import { TextPanel } from './panels/TextPanel'

const NAV_TABS: Array<{ id: EditorTab; label: string; Icon: typeof Crop }> = [
  { id: 'crop', label: 'Crop', Icon: Crop },
  { id: 'adjust', label: 'Adjust', Icon: SlidersHorizontal },
  { id: 'filters', label: 'Effects', Icon: FlaskConical },
  { id: 'frames', label: 'Frames', Icon: Frame },
  { id: 'text', label: 'Text', Icon: Type },
  { id: 'shapes', label: 'Shapes', Icon: Shapes },
]

type EditorSidebarProps = {
  onUploadClick: () => void
}

export function EditorSidebar({ onUploadClick }: EditorSidebarProps) {
  const image = useEditorStore((s) => s.image)
  const activeTab = useEditorStore((s) => s.activeTab)
  const setActiveTab = useEditorStore((s) => s.setActiveTab)
  const [collapsed, setCollapsed] = useState(false)
  const [mobileExpanded, setMobileExpanded] = useState(false)
  const [showUploadPrompt, setShowUploadPrompt] = useState(false)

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

  const promptOpen = showUploadPrompt && !image

  return (
    <aside className="relative flex w-full shrink-0 flex-col-reverse bg-transparent md:h-auto md:w-auto md:flex-row md:border-r md:border-slate-200 md:bg-white dark:md:border-slate-800 dark:md:bg-[#161922]">
      {/* Navigation Rail: sleek bottom dock on mobile, vertical left rail on tablet/desktop */}
      <nav
        aria-label="Editor tools"
        className="grid shrink-0 grid-cols-6 border-t border-slate-200 bg-white/95 px-1 py-1.5 backdrop-blur-md dark:border-slate-800 dark:bg-[#11131a]/95 md:flex md:w-[68px] md:flex-col md:gap-1 md:overflow-y-auto md:border-r md:border-t-0 md:bg-slate-50/95 md:px-1.5 md:py-3 md:backdrop-blur-none dark:md:bg-[#11131a] lg:w-[74px]"
      >
        {NAV_TABS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id && !collapsed && Boolean(image)
          const isDesktopActive = activeTab === id && !collapsed
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                if (!image && window.innerWidth < 768) {
                  setActiveTab(id)
                  setShowUploadPrompt(true)
                  return
                }
                if (activeTab === id) {
                  setCollapsed((v) => !v)
                } else {
                  setActiveTab(id)
                  if (collapsed) setCollapsed(false)
                }
              }}
              className={`group flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl py-0.5 transition md:gap-1 md:py-2 ${
                isActive || isDesktopActive
                  ? 'text-teal-600 dark:text-teal-400'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition md:h-10 md:w-10 md:rounded-xl ${
                  isActive
                    ? 'bg-teal-600 text-white shadow-xs dark:bg-teal-500 dark:text-white'
                    : isDesktopActive
                      ? 'md:bg-teal-600 md:text-white md:shadow-xs dark:md:bg-teal-500 dark:md:text-white'
                      : 'group-hover:bg-slate-200/70 dark:group-hover:bg-slate-800/80'
                }`}
              >
                <Icon className="h-4 w-4 md:h-5 md:w-5" strokeWidth={1.8} />
              </span>
              <span className="text-[10px] font-semibold tracking-tight md:text-[11px]">
                {label}
              </span>
            </button>
          )
        })}
      </nav>

      {/* Active Tool Panel Drawer: bottom sheet on mobile when image is loaded, fixed side panel on md+ */}
      {!collapsed && (
        <div
          className={`${
            !image ? 'hidden md:flex' : 'flex'
          } w-full flex-col overflow-hidden rounded-t-2xl border-t border-slate-200/90 bg-white shadow-[0_-8px_28px_rgba(15,23,42,0.08)] dark:border-slate-800 dark:bg-[#161922] dark:shadow-[0_-8px_28px_rgba(0,0,0,0.45)] md:h-auto md:max-h-none md:w-[276px] md:rounded-none md:border-t-0 md:shadow-none dark:md:shadow-none lg:w-[316px]`}
        >
          {/* Mobile Bottom-Sheet Header */}
          {image && (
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
          )}

          <div
            onClick={() => {
              if (!image) setShowUploadPrompt(true)
            }}
            className={`editor-scrollbar overflow-y-auto p-3.5 sm:p-4 md:h-auto md:max-h-none md:flex-1 ${
              mobileExpanded ? 'h-[52dvh] max-h-[460px]' : 'h-[33dvh] max-h-[280px]'
            } ${!image ? 'cursor-pointer' : ''}`}
          >
            <div
              aria-disabled={!image}
              className={!image ? 'pointer-events-none select-none opacity-55' : undefined}
            >
              {activeTab === 'crop' ? (
                <CropPanel />
              ) : activeTab === 'adjust' ? (
                <AdjustmentsPanel />
              ) : activeTab === 'filters' ? (
                <FiltersPanel />
              ) : activeTab === 'frames' ? (
                <FramesPanel />
              ) : activeTab === 'text' ? (
                <TextPanel />
              ) : (
                <ShapesPanel />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Desktop / Tablet Collapse Toggle Handle */}
      <button
        type="button"
        onClick={() => setCollapsed((v) => !v)}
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
    </aside>
  )
}
