'use client'

import { ArrowRight, Play, Sparkles, Upload, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import type { AiToolItem } from '@/lib/aiToolsCatalog'
import { useEditorStore } from '@/store/editorStore'
import { DEFAULT_ADJUSTMENTS, DEFAULT_FILTER } from '@/types/editor'
import { AiToolPreview } from './AiToolPreview'

type ToolActionModalProps = {
  tool: AiToolItem | null
  demoOpen: boolean
  onClose: () => void
}

export function ToolActionModal({ tool, demoOpen, onClose }: ToolActionModalProps) {
  const router = useRouter()
  const loadImage = useEditorStore((s) => s.loadImage)
  const setActiveTab = useEditorStore((s) => s.setActiveTab)
  const setAdjustments = useEditorStore((s) => s.setAdjustments)
  const setFilter = useEditorStore((s) => s.setFilter)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)

  if (!tool && !demoOpen) return null

  const applyStarterPresetForTool = (item: AiToolItem | null) => {
    if (!item) return
    setActiveTab(item.editorTab)
    if (item.id === 'image-to-pencil-sketch') {
      setFilter({ preset: 'inkwell', intensity: 100 })
      setAdjustments({ ...DEFAULT_ADJUSTMENTS, detail: 70, contrast: 25 })
    } else if (item.id === 'image-to-cartoon') {
      setFilter({ preset: 'toy', intensity: 100 })
      setAdjustments({ ...DEFAULT_ADJUSTMENTS, saturation: 45, detail: 65 })
    } else if (item.id === 'image-background-blur' || item.id === 'face-blur') {
      setAdjustments({ ...DEFAULT_ADJUSTMENTS, blur: 6 })
    } else if (item.id === 'face-unblur') {
      setAdjustments({ ...DEFAULT_ADJUSTMENTS, sharpness: 65, detail: 55 })
    } else if (item.id === 'bw-to-color') {
      setAdjustments({ ...DEFAULT_ADJUSTMENTS, saturation: 40, temperature: 12 })
    } else {
      setFilter({ ...DEFAULT_FILTER })
      setAdjustments({ ...DEFAULT_ADJUSTMENTS })
    }
  }

  const openEditorWithSrc = (src: string) => {
    setBusy(true)
    const img = new Image()
    img.onload = () => {
      loadImage({ src, width: img.naturalWidth, height: img.naturalHeight }, false)
      applyStarterPresetForTool(tool)
      setBusy(false)
      onClose()
      router.push(tool ? `/editor?tab=${tool.editorTab}` : '/editor')
    }
    img.onerror = () => setBusy(false)
    img.src = src
  }

  const handleFile = (file: File) => {
    if (!file.type.startsWith('image/')) return
    setBusy(true)
    const reader = new FileReader()
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : ''
      if (src) openEditorWithSrc(src)
      else setBusy(false)
    }
    reader.onerror = () => setBusy(false)
    reader.readAsDataURL(file)
  }

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
    e.target.value = ''
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) handleFile(file)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-teal-100 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#141821]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400">
              {demoOpen ? <Play className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white sm:text-base">
                {demoOpen ? 'Quick 3-Step Editor Walkthrough' : tool?.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {demoOpen
                  ? 'See how easy it is to edit photos right in your browser.'
                  : tool?.description}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6">
          {demoOpen ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[
                  {
                    step: '1',
                    title: 'Upload Photo',
                    desc: 'Drag & drop any PNG, JPG, or WEBP image.',
                  },
                  {
                    step: '2',
                    title: 'Apply Tools',
                    desc: 'Use Crop, Structure, Vignette, Film Grain & Effects.',
                  },
                  {
                    step: '3',
                    title: 'Export HD',
                    desc: 'Download instantly in PNG, JPG, or WEBP.',
                  },
                ].map((s) => (
                  <div
                    key={s.step}
                    className="rounded-2xl border border-teal-100 bg-teal-50/50 p-3.5 dark:border-slate-800 dark:bg-slate-900/70"
                  >
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-teal-600 text-xs font-bold text-white">
                      {s.step}
                    </span>
                    <p className="mt-2 text-xs font-bold text-slate-900 dark:text-white">
                      {s.title}
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                      {s.desc}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={() => openEditorWithSrc('/images/sample-landscape.jpg')}
                  className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-teal-700 sm:text-sm"
                >
                  <span>Try with Sample Photo</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    router.push('/editor')
                  }}
                  className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 sm:text-sm"
                >
                  Open Blank Editor
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {tool && (
                <div className="flex items-center gap-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/60">
                  <div className="h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                    <AiToolPreview kind={tool.previewKind} />
                  </div>
                  <div>
                    <span className="inline-block rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-700 dark:bg-teal-500/20 dark:text-teal-300">
                      {tool.categoryLabel}
                    </span>
                    <p className="mt-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Upload a photo or launch with a sample image to try{' '}
                      <span className="font-bold text-teal-600 dark:text-teal-400">
                        {tool.title}
                      </span>{' '}
                      inside the editor.
                    </p>
                  </div>
                </div>
              )}

              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  setDragging(true)
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                className={`rounded-2xl border-2 border-dashed p-6 text-center transition ${
                  dragging
                    ? 'border-teal-500 bg-teal-50/80 dark:bg-teal-950/30'
                    : 'border-slate-200 bg-slate-50/50 dark:border-slate-700 dark:bg-slate-900/40'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400">
                  <Upload className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
                  Upload your image to start
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Drag &amp; drop PNG, JPG, or WEBP here, or browse from device
                </p>
                <div className="mt-4 flex flex-col justify-center gap-2 sm:flex-row">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => fileInputRef.current?.click()}
                    className="cursor-pointer rounded-xl bg-teal-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60"
                  >
                    {busy ? 'Opening Studio...' : 'Upload Image'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      openEditorWithSrc(
                        tool?.category === 'background'
                          ? '/images/sample-landscape.jpg'
                          : '/images/portrait-woman.jpg',
                      )
                    }
                    className="cursor-pointer rounded-xl border border-teal-200 bg-white px-4 py-2.5 text-xs font-bold text-teal-700 transition hover:bg-teal-50 dark:border-teal-500/30 dark:bg-slate-800 dark:text-teal-300"
                  >
                    Try Sample Photo
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
