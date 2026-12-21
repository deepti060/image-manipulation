'use client'

import { ChevronRight, Plus, Search, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { parseSvgTemplateForCanvas } from '@/lib/svgTextTemplateParser'
import { TEXT_TEMPLATE_CATEGORIES, type TextTemplateItem } from '@/lib/textTemplates'
import { useEditorStore } from '@/store/editorStore'
import type { TextTemplateCategoryId } from '@/types/editor'

const MOBILE_PREVIEW_COUNT = 6
const DESKTOP_PREVIEW_COUNT = 4

export function TextPanel() {
  const image = useEditorStore((s) => s.image)
  const textDraft = useEditorStore((s) => s.textDraft)
  const addText = useEditorStore((s) => s.addText)
  const addTextTemplate = useEditorStore((s) => s.addTextTemplate)
  const setTemplateLoading = useEditorStore((s) => s.setTemplateLoading)

  const [searchQuery, setSearchQuery] = useState('')
  const [loadingTemplateId, setLoadingTemplateId] = useState<string | null>(null)
  const [expandedCategories, setExpandedCategories] = useState<
    Partial<Record<TextTemplateCategoryId, boolean>>
  >({})
  const [templateError, setTemplateError] = useState<string | null>(null)
  const [failedPreviews, setFailedPreviews] = useState<Record<string, boolean>>({})

  const handleAddText = () => {
    if (!image) return
    const nextSize =
      textDraft.fontSize || Math.max(20, Math.round(Math.min(image.width, image.height) * 0.06))
    const boxWidth = Math.min(image.width * 0.8, 300)
    addText({
      id: `text-${Date.now()}`,
      x: Math.max(12, image.width / 2 - boxWidth / 2),
      y: Math.max(12, image.height / 2 - nextSize / 2),
      width: boxWidth,
      rotation: textDraft.rotation,
      text: 'Double-click to edit',
      fontSize: nextSize,
      fontFamily: textDraft.fontFamily,
      fontWeight: textDraft.fontWeight,
      fontStyle: textDraft.fontStyle,
      underline: textDraft.underline,
      textAlign: textDraft.textAlign,
      fill: textDraft.fill,
      opacity: textDraft.opacity,
      shadow: { ...textDraft.shadow },
    })
  }

  const handleAddTemplate = async (tpl: TextTemplateItem) => {
    if (!image || loadingTemplateId) return
    setLoadingTemplateId(tpl.id)
    setTemplateLoading(true)
    setTemplateError(null)
    try {
      const parsed = await parseSvgTemplateForCanvas({
        template: tpl,
        imageWidth: image.width,
        imageHeight: image.height,
        textDraft,
      })
      if (parsed.texts.length === 0 && !parsed.graphic) {
        throw new Error('Template contains no editable elements.')
      }
      addTextTemplate(parsed)
    } catch {
      setTemplateError(`Could not load “${tpl.label}”. Please try again.`)
      setTemplateLoading(false)
    } finally {
      setLoadingTemplateId(null)
    }
  }

  const normalizedQuery = searchQuery.trim().toLowerCase()

  const filteredCategories = useMemo(() => {
    if (!normalizedQuery) return TEXT_TEMPLATE_CATEGORIES
    return TEXT_TEMPLATE_CATEGORIES.map((cat) => ({
      ...cat,
      items: cat.items.filter(
        (item) =>
          item.label.toLowerCase().includes(normalizedQuery) ||
          item.keywords.toLowerCase().includes(normalizedQuery) ||
          cat.label.toLowerCase().includes(normalizedQuery),
      ),
    })).filter((cat) => cat.items.length > 0)
  }, [normalizedQuery])

  return (
    <div className="flex flex-col gap-4">
      {templateError && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
          {templateError}
        </p>
      )}
      <button
        type="button"
        onClick={handleAddText}
        className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-700"
      >
        <Plus className="h-3.5 w-3.5" />
        Add Text
      </button>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search Text Combination"
          aria-label="Search Text Combination"
          className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pr-7 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-800"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear search"
            className="absolute top-1/2 right-2 flex h-4 w-4 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>

      {filteredCategories.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          No matching text templates found.
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {filteredCategories.map((category) => {
            const isExpanded = Boolean(expandedCategories[category.id]) || Boolean(normalizedQuery)
            const hasMoreDesktop = category.items.length > DESKTOP_PREVIEW_COUNT && !normalizedQuery
            const hasMoreMobile = category.items.length > MOBILE_PREVIEW_COUNT && !normalizedQuery
            const visibleItems = isExpanded
              ? category.items
              : category.items.slice(0, MOBILE_PREVIEW_COUNT)

            return (
              <section key={category.id} className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {category.label}
                  </h3>
                  {(hasMoreDesktop || hasMoreMobile) && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCategories((prev) => ({
                          ...prev,
                          [category.id]: !isExpanded,
                        }))
                      }
                      className={`${
                        !hasMoreMobile && hasMoreDesktop ? 'hidden sm:flex' : 'flex'
                      } cursor-pointer items-center gap-0.5 text-[11px] font-medium text-slate-500 transition hover:text-teal-600 dark:text-slate-400 dark:hover:text-teal-400`}
                    >
                      <span>{isExpanded ? 'Less' : 'More'}</span>
                      <ChevronRight
                        className={`h-3 w-3 transition-transform ${isExpanded ? 'rotate-90' : ''}`}
                      />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-2 sm:gap-2">
                  {visibleItems.map((tpl, idx) => (
                    <button
                      key={tpl.id}
                      type="button"
                      title={tpl.label}
                      aria-label={`Add ${tpl.label}`}
                      onClick={() => void handleAddTemplate(tpl)}
                      disabled={loadingTemplateId === tpl.id}
                      className={`group relative ${
                        !isExpanded && idx >= DESKTOP_PREVIEW_COUNT ? 'flex sm:hidden' : 'flex'
                      } aspect-[4/3] cursor-pointer items-center justify-center overflow-hidden rounded-lg border p-1.5 transition hover:ring-2 hover:ring-teal-500/70 ${
                        tpl.cardTone === 'dark'
                          ? 'border-slate-700/80 bg-[#1e222e] hover:bg-[#252a38]'
                          : 'border-slate-200 bg-slate-100 hover:bg-slate-200/70 dark:border-slate-700 dark:bg-slate-200/95 dark:hover:bg-white'
                      }`}
                    >
                      {failedPreviews[tpl.id] ? (
                        <span className={`px-2 text-center text-[10px] font-medium ${tpl.cardTone === 'dark' ? 'text-white' : 'text-slate-600 dark:text-slate-700'}`}>
                          {tpl.label}
                        </span>
                      ) : (
                        <img
                          src={tpl.src}
                          alt={tpl.label}
                          decoding="async"
                          onError={() =>
                            setFailedPreviews((prev) => ({ ...prev, [tpl.id]: true }))
                          }
                          className="max-h-full max-w-full object-contain transition-transform duration-150 group-hover:scale-105"
                        />
                      )}
                    </button>
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
