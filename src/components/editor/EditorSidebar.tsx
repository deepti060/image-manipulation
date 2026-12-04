'use client'

import {
  ChevronLeft,
  ChevronRight,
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
    <aside className="relative flex h-[44vh] w-full shrink-0 border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-[#161922] md:h-auto md:w-auto md:border-r md:border-t-0">
      {/* Navigation Rail */}
      <nav
        aria-label="Editor tools"
        className="flex w-[74px] shrink-0 flex-col gap-1 overflow-y-auto border-r border-slate-200 bg-slate-50/90 px-1.5 py-3 dark:border-slate-800 dark:bg-[#11131a]"
      >
        {NAV_TABS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id && !collapsed
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setActiveTab(id)
                if (collapsed) setCollapsed(false)
              }}
              className={`group flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl py-2 transition ${
                isActive
                  ? 'text-indigo-600 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-xl transition ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-xs dark:bg-indigo-500 dark:text-white'
                    : 'group-hover:bg-slate-200/70 dark:group-hover:bg-slate-800/80'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={1.8} />
              </span>
              <span className="text-[11px] font-semibold tracking-tight">{label}</span>
            </button>
          )
        })}
      </nav>

      {/* Active Tool Panel Drawer */}
      {!collapsed && (
        <div className="flex-1 overflow-y-auto p-4 md:w-[316px]">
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

      {/* Desktop Collapse Toggle Handle */}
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
