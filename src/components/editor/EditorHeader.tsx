'use client'

import Link from 'next/link'
import {
  Download,
  FlipHorizontal2,
  FlipVertical2,
  Image as ImageIcon,
  Redo2,
  RotateCcw,
  RotateCw,
  Undo2,
  Upload,
} from 'lucide-react'
import { ThemeToggle } from '@/components/ThemeToggle'
import { flipImageDataUrl, rotateImageDataUrl } from '@/lib/imageProcessing/transforms'
import { useEditorStore } from '@/store/editorStore'
import type { ExportFormat } from '@/types/editor'

type EditorHeaderProps = {
  exportFormat: ExportFormat
  isExporting: boolean
  onFormatChange: (format: ExportFormat) => void
  onUploadClick: () => void
  onDownload: () => void
}

export function EditorHeader({
  exportFormat,
  isExporting,
  onFormatChange,
  onUploadClick,
  onDownload,
}: EditorHeaderProps) {
  const image = useEditorStore((s) => s.image)
  const history = useEditorStore((s) => s.history)
  const future = useEditorStore((s) => s.future)
  const setIsCropping = useEditorStore((s) => s.setIsCropping)
  const setIsMosaicMode = useEditorStore((s) => s.setIsMosaicMode)
  const commitState = useEditorStore((s) => s.commitState)
  const undo = useEditorStore((s) => s.undo)
  const redo = useEditorStore((s) => s.redo)

  const handleRotate = async (degrees: 90 | -90) => {
    if (!image) return
    setIsCropping(false)
    setIsMosaicMode(false)
    const next = await rotateImageDataUrl(image.src, image.width, image.height, degrees)
    commitState({ image: next })
  }

  const handleFlip = async (direction: 'horizontal' | 'vertical') => {
    if (!image) return
    setIsCropping(false)
    setIsMosaicMode(false)
    const next = await flipImageDataUrl(image.src, image.width, image.height, direction)
    commitState({ image: next })
  }

  return (
    <header className="shrink-0 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-[#14171f]">
      <div className="flex h-14 items-center justify-between gap-2 px-3 sm:px-5">
        {/* Left: Brand & Upload */}
        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-bold tracking-tight text-slate-900 transition hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs">
              <ImageIcon className="h-4 w-4" />
            </span>
            <span className="hidden sm:inline">Image Editor</span>
          </Link>

          <span className="hidden h-5 w-px bg-slate-200 dark:bg-slate-800 sm:inline-block" />

          <button
            type="button"
            onClick={onUploadClick}
            className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:px-3"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{image ? 'Replace' : 'Upload'}</span>
          </button>
        </div>

        {/* Center: Desktop Quick Actions */}
        <div className="hidden items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-50/90 p-1 dark:border-slate-800 dark:bg-slate-900 md:flex">
          <button
            type="button"
            title="Undo (Ctrl+Z)"
            disabled={!history.length}
            onClick={undo}
            className="flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs font-medium text-slate-700 transition hover:bg-white hover:shadow-2xs disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Undo2 className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Undo</span>
          </button>
          <button
            type="button"
            title="Redo (Ctrl+Y)"
            disabled={!future.length}
            onClick={redo}
            className="flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs font-medium text-slate-700 transition hover:bg-white hover:shadow-2xs disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Redo2 className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Redo</span>
          </button>

          <span className="mx-1 h-4 w-px bg-slate-200 dark:bg-slate-700" />

          <button
            type="button"
            title="Rotate Left 90°"
            disabled={!image}
            onClick={() => handleRotate(-90)}
            className="flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-xs font-medium text-slate-700 transition hover:bg-white hover:shadow-2xs disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">-90°</span>
          </button>
          <button
            type="button"
            title="Rotate Right 90°"
            disabled={!image}
            onClick={() => handleRotate(90)}
            className="flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-xs font-medium text-slate-700 transition hover:bg-white hover:shadow-2xs disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RotateCw className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">+90°</span>
          </button>

          <span className="mx-1 h-4 w-px bg-slate-200 dark:bg-slate-700" />

          <button
            type="button"
            title="Flip Horizontal"
            disabled={!image}
            onClick={() => handleFlip('horizontal')}
            className="flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-xs font-medium text-slate-700 transition hover:bg-white hover:shadow-2xs disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <FlipHorizontal2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Flip Vertical"
            disabled={!image}
            onClick={() => handleFlip('vertical')}
            className="flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-xs font-medium text-slate-700 transition hover:bg-white hover:shadow-2xs disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <FlipVertical2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Right: Theme & Export */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <ThemeToggle />
          <div className="flex items-center overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xs dark:border-slate-700 dark:bg-slate-800">
            <select
              value={exportFormat}
              onChange={(e) => onFormatChange(e.target.value as ExportFormat)}
              disabled={!image}
              aria-label="Export format"
              className="h-8 cursor-pointer bg-transparent px-2 text-xs font-semibold text-slate-700 focus:outline-none disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 sm:px-2.5"
            >
              <option value="png" className="dark:bg-slate-800">
                PNG
              </option>
              <option value="jpeg" className="dark:bg-slate-800">
                JPG
              </option>
              <option value="webp" className="dark:bg-slate-800">
                WEBP
              </option>
            </select>
            <button
              type="button"
              disabled={!image || isExporting}
              onClick={onDownload}
              className="flex h-8 cursor-pointer items-center gap-1.5 bg-indigo-600 px-3 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40 sm:px-3.5"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isExporting ? 'Exporting...' : 'Download'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Secondary Quick Toolbar */}
      <div className="flex items-center justify-around border-t border-slate-100 bg-slate-50/70 px-2 py-1 dark:border-slate-800 dark:bg-[#11131a] md:hidden">
        <button
          type="button"
          title="Undo"
          disabled={!history.length}
          onClick={undo}
          className="flex h-8 cursor-pointer items-center justify-center rounded-lg px-2.5 text-slate-700 disabled:opacity-40 dark:text-slate-200"
        >
          <Undo2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          title="Redo"
          disabled={!future.length}
          onClick={redo}
          className="flex h-8 cursor-pointer items-center justify-center rounded-lg px-2.5 text-slate-700 disabled:opacity-40 dark:text-slate-200"
        >
          <Redo2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          title="Rotate Left 90°"
          disabled={!image}
          onClick={() => handleRotate(-90)}
          className="flex h-8 cursor-pointer items-center justify-center rounded-lg px-2.5 text-slate-700 disabled:opacity-40 dark:text-slate-200"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
        <button
          type="button"
          title="Rotate Right 90°"
          disabled={!image}
          onClick={() => handleRotate(90)}
          className="flex h-8 cursor-pointer items-center justify-center rounded-lg px-2.5 text-slate-700 disabled:opacity-40 dark:text-slate-200"
        >
          <RotateCw className="h-4 w-4" />
        </button>
        <button
          type="button"
          title="Flip Horizontal"
          disabled={!image}
          onClick={() => handleFlip('horizontal')}
          className="flex h-8 cursor-pointer items-center justify-center rounded-lg px-2.5 text-slate-700 disabled:opacity-40 dark:text-slate-200"
        >
          <FlipHorizontal2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          title="Flip Vertical"
          disabled={!image}
          onClick={() => handleFlip('vertical')}
          className="flex h-8 cursor-pointer items-center justify-center rounded-lg px-2.5 text-slate-700 disabled:opacity-40 dark:text-slate-200"
        >
          <FlipVertical2 className="h-4 w-4" />
        </button>
      </div>
    </header>
  )
}
