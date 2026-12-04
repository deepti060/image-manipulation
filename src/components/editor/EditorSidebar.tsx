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
} from 'lucide-react'
import { useState } from 'react'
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

export function EditorSidebar() {
  const image = useEditorStore((s) => s.image)
  const activeTab = useEditorStore((s) => s.activeTab)
  const setActiveTab = useEditorStore((s) => s.setActiveTab)
  const [collapsed, setCollapsed] = useState(false)

  return (
    <aside className="relative flex w-full shrink-0 flex-col-reverse border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-[#161922] md:h-auto md:w-auto md:flex-row md:border-r md:border-t-0">
      {/* Navigation Rail: bottom bar on mobile, vertical left rail on tablet/desktop */}
      <nav
        aria-label="Editor tools"
        className="grid shrink-0 grid-cols-6 border-t border-slate-200 bg-slate-50/95 px-1 py-1 dark:border-slate-800 dark:bg-[#11131a] md:flex md:w-[68px] md:flex-col md:gap-1 md:overflow-y-auto md:border-r md:border-t-0 md:px-1.5 md:py-3 lg:w-[74px]"
      >
        {NAV_TABS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id && !collapsed
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                if (activeTab === id) {
                  setCollapsed((v) => !v)
                } else {
                  setActiveTab(id)
                  if (collapsed) setCollapsed(false)
                }
              }}
              className={`group flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl py-1 transition md:gap-1 md:py-2 ${
                isActive
                  ? 'text-indigo-600 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-lg transition md:h-10 md:w-10 md:rounded-xl ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-xs dark:bg-indigo-500 dark:text-white'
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

      {/* Active Tool Panel Drawer */}
      {!collapsed && (
        <div className="editor-scrollbar h-[38dvh] max-h-[340px] w-full overflow-y-auto p-3.5 sm:p-4 md:h-auto md:max-h-none md:w-[276px] lg:w-[316px]">
          {!image ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
              Upload an image to enable editing tools.
            </div>
          ) : activeTab === 'crop' ? (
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
      )}

      {/* Mobile Collapse/Expand Handle */}
      <button
        type="button"
        onClick={() => setCollapsed((v) => !v)}
        title={collapsed ? 'Show tool options' : 'Hide tool options'}
        aria-label={collapsed ? 'Show tool options' : 'Hide tool options'}
        className="flex h-6 w-full cursor-pointer items-center justify-center border-b border-slate-100 bg-slate-50/80 text-slate-400 transition hover:text-slate-700 dark:border-slate-800 dark:bg-[#13161f] dark:text-slate-400 dark:hover:text-slate-200 md:hidden"
      >
        {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>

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
    </aside>
  )
}
