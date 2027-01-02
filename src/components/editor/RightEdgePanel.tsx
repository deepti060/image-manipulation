'use client'

import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Image as ImageIcon,
  ImageOff,
  Lock,
  Plus,
  Shapes,
  Trash2,
  Type,
  Unlock,
} from 'lucide-react'
import { createBlankCanvasImage } from '@/lib/imageFiles'
import {
  deleteCollageCellElement,
  deleteCollageCellImage,
  getVisibleCollageCellIndices,
  isCollageCellHidden,
  isCollageCellLocked,
  renderCollageImage,
  resolveTemplateDefinition,
  toggleCollageCellHidden,
  toggleCollageCellLock,
} from '@/lib/imageProcessing/collage'
import { useEditorStore } from '@/store/editorStore'

export function RightEdgePanel() {
  const image = useEditorStore((s) => s.image)
  const collage = useEditorStore((s) => s.collage)
  const selectedCollageCell = useEditorStore((s) => s.selectedCollageCell)
  const selectedBackground = useEditorStore((s) => s.selectedBackground)
  const texts = useEditorStore((s) => s.texts)
  const textGraphics = useEditorStore((s) => s.textGraphics)
  const shapes = useEditorStore((s) => s.shapes)
  const overlayImages = useEditorStore((s) => s.overlayImages) ?? []
  const selectedId = useEditorStore((s) => s.selectedId)

  const pages = useEditorStore((s) => s.pages)
  const activePageId = useEditorStore((s) => s.activePageId)
  const rightPanelOpen = useEditorStore((s) => s.rightPanelOpen)
  const rightPanelTab = useEditorStore((s) => s.rightPanelTab)
  const activeTab = useEditorStore((s) => s.activeTab)

  const setRightPanelOpen = useEditorStore((s) => s.setRightPanelOpen)
  const setRightPanelTab = useEditorStore((s) => s.setRightPanelTab)
  const addPage = useEditorStore((s) => s.addPage)
  const switchPage = useEditorStore((s) => s.switchPage)
  const duplicatePage = useEditorStore((s) => s.duplicatePage)
  const deletePage = useEditorStore((s) => s.deletePage)

  const setSelectedId = useEditorStore((s) => s.setSelectedId)
  const setSelectedCollageCell = useEditorStore((s) => s.setSelectedCollageCell)
  const setSelectedBackground = useEditorStore((s) => s.setSelectedBackground)
  const setActiveTab = useEditorStore((s) => s.setActiveTab)
  const setCollage = useEditorStore((s) => s.setCollage)
  const moveOverlayImageLayer = useEditorStore((s) => s.moveOverlayImageLayer)
  const deleteSelected = useEditorStore((s) => s.deleteSelected)

  const handleAddNewPage = () => {
    const w = collage?.width ?? image?.width ?? 1200
    const h = collage?.height ?? image?.height ?? 1200
    const blank = createBlankCanvasImage(w, h, '#ffffff')
    addPage(blank)
  }

  const handleClearCollageCell = (cellIdx: number) => {
    if (!collage || !collage.photos[cellIdx]) return
    const nextCollage = deleteCollageCellImage(collage, cellIdx)
    void renderCollageImage(nextCollage).then((rendered) => {
      setCollage(nextCollage, rendered, true)
    })
  }

  const handleDeleteCollageElement = (cellIdx: number) => {
    if (!collage || isCollageCellLocked(collage, cellIdx)) return
    const nextCollage = deleteCollageCellElement(collage, cellIdx)
    if (selectedCollageCell === cellIdx) setSelectedCollageCell(null)
    void renderCollageImage(nextCollage).then((rendered) => {
      setCollage(nextCollage, rendered, true)
    })
  }

  const handleToggleCollageCellLock = (cellIdx: number) => {
    if (!collage) return
    const nextCollage = toggleCollageCellLock(collage, cellIdx)
    void renderCollageImage(nextCollage).then((rendered) => {
      setCollage(nextCollage, rendered, true)
    })
  }

  const handleToggleCollageCellHidden = (cellIdx: number) => {
    if (!collage) return
    const nextCollage = toggleCollageCellHidden(collage, cellIdx)
    void renderCollageImage(nextCollage).then((rendered) => {
      setCollage(nextCollage, rendered, true)
    })
  }

  const collageCells = collage ? resolveTemplateDefinition(collage).cells : []
  const visibleCellIndices = collage ? getVisibleCollageCellIndices(collage, collageCells.length) : []

  return (
    <div className="relative hidden shrink-0 md:flex">
      {/* Right-edge arrow toggle tab */}
      <button
        type="button"
        onClick={() => setRightPanelOpen(!rightPanelOpen)}
        aria-label={rightPanelOpen ? 'Close pages and layers panel' : 'Open pages and layers panel'}
        title={rightPanelOpen ? 'Close panel' : 'Pages & Layers'}
        className="absolute top-1/2 -left-4 z-30 flex h-12 w-4 -translate-y-1/2 cursor-pointer items-center justify-center rounded-l-md border border-r-0 border-slate-200 bg-white text-slate-500 shadow-xs transition hover:bg-teal-50 hover:text-teal-600 dark:border-slate-700 dark:bg-[#1a1d28] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-teal-400"
      >
        {rightPanelOpen ? (
          <ChevronRight className="h-3.5 w-3.5" />
        ) : (
          <ChevronLeft className="h-3.5 w-3.5" />
        )}
      </button>

      {rightPanelOpen && (
        <aside className="flex h-full w-48 shrink-0 flex-col border-l border-slate-200 bg-white dark:border-slate-800 dark:bg-[#14171f]">
          {/* Top Tabs: Pages / Layers */}
          <div className="grid shrink-0 grid-cols-2 border-b border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setRightPanelTab('pages')}
              className={`cursor-pointer border-b-2 py-2.5 text-xs font-semibold transition ${
                rightPanelTab === 'pages'
                  ? 'border-teal-600 text-teal-600 dark:border-teal-400 dark:text-teal-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Pages
            </button>
            <button
              type="button"
              onClick={() => setRightPanelTab('layers')}
              className={`cursor-pointer border-b-2 py-2.5 text-xs font-semibold transition ${
                rightPanelTab === 'layers'
                  ? 'border-teal-600 text-teal-600 dark:border-teal-400 dark:text-teal-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Layers
            </button>
          </div>

          {/* Content */}
          <div className="editor-scrollbar flex-1 overflow-y-auto p-2.5">
            {rightPanelTab === 'pages' ? (
              <div className="flex flex-col gap-2.5">
                {pages.map((page, idx) => {
                  const isActive = page.id === activePageId
                  const thumbSrc = isActive ? image?.src : page.snapshot.image?.src
                  return (
                    <div key={page.id} className="group relative">
                      <button
                        type="button"
                        onClick={() => switchPage(page.id)}
                        className={`relative block aspect-[4/3] w-full cursor-pointer overflow-hidden rounded-lg border-2 bg-slate-50 transition dark:bg-slate-900 ${
                          isActive
                            ? 'border-teal-500 ring-2 ring-teal-500/25'
                            : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600'
                        }`}
                      >
                        {thumbSrc ? (
                          <img
                            src={thumbSrc}
                            alt={`Page ${idx + 1}`}
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[10px] font-medium text-slate-400">
                            Empty Page
                          </div>
                        )}
                        <span className="absolute right-1 bottom-1 rounded bg-slate-900/70 px-1.5 py-0.5 text-[9px] font-bold text-white tabular-nums">
                          {idx + 1}
                        </span>
                      </button>

                      {/* Duplicate / Delete quick hover buttons */}
                      <div className="absolute top-1 right-1 flex items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
                        <button
                          type="button"
                          title="Duplicate page"
                          aria-label={`Duplicate page ${idx + 1}`}
                          onClick={(e) => {
                            e.stopPropagation()
                            duplicatePage(page.id)
                          }}
                          className="flex h-5 w-5 cursor-pointer items-center justify-center rounded bg-slate-900/75 text-white hover:bg-teal-600"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                        {pages.length > 1 && (
                          <button
                            type="button"
                            title="Delete page"
                            aria-label={`Delete page ${idx + 1}`}
                            onClick={(e) => {
                              e.stopPropagation()
                              deletePage(page.id)
                            }}
                            className="flex h-5 w-5 cursor-pointer items-center justify-center rounded bg-slate-900/75 text-white hover:bg-rose-600"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}

                <button
                  type="button"
                  onClick={handleAddNewPage}
                  className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-slate-50 py-2 text-xs font-semibold text-slate-700 transition hover:border-teal-500 hover:bg-teal-50 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:border-teal-500 dark:hover:bg-teal-500/10 dark:hover:text-teal-300"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New Page</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                {texts.length === 0 &&
                  textGraphics.length === 0 &&
                  shapes.length === 0 &&
                  overlayImages.length === 0 &&
                  !image && (
                    <p className="py-6 text-center text-[11px] text-slate-400">
                      No layers yet
                    </p>
                  )}

                {/* Texts (topmost) */}
                {[...texts].reverse().map((t) => {
                  const isSelected = selectedId === t.id
                  return (
                    <div
                      key={t.id}
                      onClick={() => {
                        setSelectedId(t.id)
                        setActiveTab('text')
                      }}
                      className={`group flex cursor-pointer items-center gap-2 rounded-lg border px-2 py-1.5 transition ${
                        isSelected
                          ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-500/15'
                          : 'border-slate-200 bg-slate-50/70 hover:border-teal-400 dark:border-slate-800 dark:bg-slate-800/60'
                      }`}
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                        <Type className="h-3.5 w-3.5" />
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-slate-700 dark:text-slate-200">
                        {t.text || 'Text'}
                      </span>
                      <button
                        type="button"
                        aria-label="Delete text layer"
                        onClick={(e) => {
                          e.stopPropagation()
                          deleteSelected(t.id)
                        }}
                        className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded text-slate-400 opacity-0 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 dark:hover:bg-rose-950/50"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  )
                })}

                {/* Text Graphics */}
                {[...textGraphics].reverse().map((g) => {
                  const isSelected = selectedId === g.id
                  return (
                    <div
                      key={g.id}
                      onClick={() => {
                        setSelectedId(g.id)
                        setActiveTab('text')
                      }}
                      className={`group flex cursor-pointer items-center gap-2 rounded-lg border px-2 py-1.5 transition ${
                        isSelected
                          ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-500/15'
                          : 'border-slate-200 bg-slate-50/70 hover:border-teal-400 dark:border-slate-800 dark:bg-slate-800/60'
                      }`}
                    >
                      <img
                        src={g.src}
                        alt={g.label}
                        className="h-7 w-7 shrink-0 rounded border border-slate-200 bg-white object-contain p-0.5 dark:border-slate-700 dark:bg-slate-900"
                      />
                      <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-slate-700 dark:text-slate-200">
                        {g.label}
                      </span>
                      <button
                        type="button"
                        aria-label="Delete graphic layer"
                        onClick={(e) => {
                          e.stopPropagation()
                          deleteSelected(g.id)
                        }}
                        className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded text-slate-400 opacity-0 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 dark:hover:bg-rose-950/50"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  )
                })}

                {/* Overlay Images */}
                {[...overlayImages].reverse().map((ov) => {
                  const isSelected = selectedId === ov.id
                  return (
                    <div
                      key={ov.id}
                      onClick={() => setSelectedId(ov.id)}
                      className={`group flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1.5 transition ${
                        isSelected
                          ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-500/15'
                          : 'border-slate-200 bg-slate-50/70 hover:border-teal-400 dark:border-slate-800 dark:bg-slate-800/60'
                      }`}
                    >
                      <img
                        src={ov.src}
                        alt={ov.label}
                        className="h-7 w-7 shrink-0 rounded border border-slate-200 object-cover dark:border-slate-700"
                      />
                      <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-slate-700 dark:text-slate-200">
                        {ov.label}
                      </span>
                      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
                        <button
                          type="button"
                          aria-label="Move layer up"
                          onClick={(e) => {
                            e.stopPropagation()
                            moveOverlayImageLayer(ov.id, 'up')
                          }}
                          className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          aria-label="Move layer down"
                          onClick={(e) => {
                            e.stopPropagation()
                            moveOverlayImageLayer(ov.id, 'down')
                          }}
                          className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          aria-label="Delete overlay image"
                          onClick={(e) => {
                            e.stopPropagation()
                            deleteSelected(ov.id)
                          }}
                          className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  )
                })}

                {/* Shapes */}
                {[...shapes].reverse().map((sh) => {
                  const isSelected = selectedId === sh.id
                  return (
                    <div
                      key={sh.id}
                      onClick={() => {
                        setSelectedId(sh.id)
                        setActiveTab('shapes')
                      }}
                      className={`group flex cursor-pointer items-center gap-2 rounded-lg border px-2 py-1.5 transition ${
                        isSelected
                          ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-500/15'
                          : 'border-slate-200 bg-slate-50/70 hover:border-teal-400 dark:border-slate-800 dark:bg-slate-800/60'
                      }`}
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                        <Shapes className="h-3.5 w-3.5" />
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[11px] font-medium capitalize text-slate-700 dark:text-slate-200">
                        {sh.type.replace(/-/g, ' ')}
                      </span>
                      <button
                        type="button"
                        aria-label="Delete shape layer"
                        onClick={(e) => {
                          e.stopPropagation()
                          deleteSelected(sh.id)
                        }}
                        className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded text-slate-400 opacity-0 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 dark:hover:bg-rose-950/50"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  )
                })}

                {/* Collage / Template Photo Slot Layers */}
                {collage &&
                  visibleCellIndices.map((idx) => {
                    const photo = collage.photos[idx]
                    const isLocked = isCollageCellLocked(collage, idx)
                    const isHidden = isCollageCellHidden(collage, idx)
                    const isSelected = selectedId === null && selectedCollageCell === idx
                    return (
                      <div
                        key={`cell-${idx}`}
                        onClick={() => {
                          setSelectedId(null)
                          setSelectedCollageCell(idx)
                        }}
                        className={`group flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1.5 transition ${
                          isHidden ? 'opacity-60' : ''
                        } ${
                          isSelected
                            ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-500/15'
                            : 'border-slate-200 bg-slate-50/70 hover:border-teal-400 dark:border-slate-800 dark:bg-slate-800/60'
                        }`}
                      >
                        {photo ? (
                          <img
                            src={photo.src}
                            alt={`Photo ${idx + 1}`}
                            className="h-7 w-7 shrink-0 rounded border border-slate-200 object-cover dark:border-slate-700"
                          />
                        ) : (
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-dashed border-slate-300 text-slate-400 dark:border-slate-600">
                            <ImageIcon className="h-3.5 w-3.5" />
                          </span>
                        )}
                        <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-slate-700 dark:text-slate-200">
                          Photo #{idx + 1}
                        </span>
                        <div
                          className={`flex shrink-0 items-center gap-0.5 transition ${
                            isLocked || isHidden ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          <button
                            type="button"
                            title={isHidden ? 'Show' : 'Hide'}
                            aria-label={isHidden ? `Show photo ${idx + 1}` : `Hide photo ${idx + 1}`}
                            onClick={(e) => {
                              e.stopPropagation()
                              handleToggleCollageCellHidden(idx)
                            }}
                            className={`flex h-5 w-5 cursor-pointer items-center justify-center rounded ${
                              isHidden
                                ? 'bg-teal-50 text-teal-600 dark:bg-teal-500/20 dark:text-teal-300'
                                : 'text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200'
                            }`}
                          >
                            {isHidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                          </button>
                          <button
                            type="button"
                            title={isLocked ? 'Unlock' : 'Lock'}
                            aria-label={isLocked ? `Unlock photo ${idx + 1}` : `Lock photo ${idx + 1}`}
                            onClick={(e) => {
                              e.stopPropagation()
                              handleToggleCollageCellLock(idx)
                            }}
                            className={`flex h-5 w-5 cursor-pointer items-center justify-center rounded ${
                              isLocked
                                ? 'bg-teal-50 text-teal-600 dark:bg-teal-500/20 dark:text-teal-300'
                                : 'text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200'
                            }`}
                          >
                            {isLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                          </button>
                          {photo && !isLocked && (
                            <button
                              type="button"
                              title="Delete image"
                              aria-label={`Delete image in photo ${idx + 1}`}
                              onClick={(e) => {
                                e.stopPropagation()
                                handleClearCollageCell(idx)
                              }}
                              className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                            >
                              <ImageOff className="h-3 w-3" />
                            </button>
                          )}
                          {!isLocked && (
                            <button
                              type="button"
                              title="Delete element"
                              aria-label={`Delete photo element ${idx + 1}`}
                              onClick={(e) => {
                                e.stopPropagation()
                                handleDeleteCollageElement(idx)
                              }}
                              className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}

                {/* Background layer (collage / template) */}
                {collage && (
                  <div
                    onClick={() => setSelectedBackground(true)}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2 py-1.5 transition ${
                      selectedBackground
                        ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-500/15'
                        : 'border-slate-200 bg-slate-50/70 hover:border-teal-400 dark:border-slate-800 dark:bg-slate-800/60'
                    }`}
                  >
                    {collage.backgroundImageSrc ? (
                      <img
                        src={collage.backgroundImageSrc}
                        alt="Background"
                        className="h-7 w-7 shrink-0 rounded border border-slate-200 object-cover dark:border-slate-700"
                      />
                    ) : (
                      <span
                        className="h-7 w-7 shrink-0 rounded border border-slate-300 dark:border-slate-600"
                        style={{ backgroundColor: collage.borderColor || '#ffffff' }}
                      />
                    )}
                    <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-slate-700 dark:text-slate-200">
                      Background
                    </span>
                  </div>
                )}

                {/* Single base image layer (when not a collage/template) */}
                {image && (activeTab === 'templates' || activeTab === 'collage') && (
                  <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-2 py-1.5 dark:border-slate-800 dark:bg-slate-800/60">
                    <img
                      src={image.src}
                      alt="Background"
                      className="h-7 w-7 shrink-0 rounded border border-slate-200 object-cover dark:border-slate-700"
                    />
                    <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-slate-700 dark:text-slate-200">
                      Background
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      )}
    </div>
  )
}
