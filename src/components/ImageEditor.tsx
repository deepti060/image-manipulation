'use client'

import type { Canvas as FabricCanvas } from 'fabric'
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { CanvasStage } from '@/components/editor/CanvasStage'
import { EditorHeader } from '@/components/editor/EditorHeader'
import { EditorSidebar } from '@/components/editor/EditorSidebar'
import { RightEdgePanel } from '@/components/editor/RightEdgePanel'
import { useDebouncePreview } from '@/hooks/useDebouncePreview'
import { useEditorShortcuts } from '@/hooks/useEditorShortcuts'
import {
  IMAGE_FILE_ACCEPT,
  isSupportedImageFile,
  readFileAsDataUrl,
  SUPPORTED_FORMATS_LABEL,
} from '@/lib/imageFiles'
import { cropImageByShape } from '@/lib/imageProcessing/crop'
import { exportComposition, loadHtmlImage } from '@/lib/imageProcessing/transforms'
import { useEditorStore } from '@/store/editorStore'
import type { EditorTab, ExportFormat, OverlayImageObject } from '@/types/editor'

const EMPTY_OVERLAYS: OverlayImageObject[] = []

export function ImageEditor() {
  const image = useEditorStore((s) => s.image)
  const texts = useEditorStore((s) => s.texts)
  const textGraphics = useEditorStore((s) => s.textGraphics)
  const shapes = useEditorStore((s) => s.shapes)
  const overlayImages = useEditorStore((s) => s.overlayImages) ?? EMPTY_OVERLAYS
  const adjustments = useEditorStore((s) => s.adjustments)
  const filter = useEditorStore((s) => s.filter)
  const frame = useEditorStore((s) => s.frame)
  const cropShape = useEditorStore((s) => s.cropShape)
  const cropCornerRadius = useEditorStore((s) => s.cropCornerRadius)
  const cropRegion = useEditorStore((s) => s.cropRegion)
  const cropTargetSize = useEditorStore((s) => s.cropTargetSize)
  const loadImage = useEditorStore((s) => s.loadImage)
  const setIsCropping = useEditorStore((s) => s.setIsCropping)
  const setActiveTab = useEditorStore((s) => s.setActiveTab)
  const commitState = useEditorStore((s) => s.commitState)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const tab = params.get('tab') as EditorTab | null
    if (
      tab === 'crop' ||
      tab === 'adjust' ||
      tab === 'filters' ||
      tab === 'frames' ||
      tab === 'text' ||
      tab === 'shapes' ||
      tab === 'collage' ||
      tab === 'templates' ||
      tab === 'background'
    ) {
      setActiveTab(tab)
    }
  }, [setActiveTab])

  const [exportFormat, setExportFormat] = useState<ExportFormat>('png')
  const [isExporting, setIsExporting] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [loadingSampleSrc, setLoadingSampleSrc] = useState<string | null>(null)
  const [editorError, setEditorError] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const fabricRef = useRef<FabricCanvas | null>(null)

  const previewSrc = useDebouncePreview(image, adjustments, filter, frame)

  const handleApplyCropFromShortcut = useCallback(async () => {
    if (!image || !cropRegion) return
    const cropped = await cropImageByShape(
      image.src,
      image.width,
      image.height,
      cropRegion,
      cropShape,
      cropCornerRadius,
      cropTargetSize,
    )
    const scaleX = cropped.width / Math.max(1, cropRegion.width)
    const scaleY = cropped.height / Math.max(1, cropRegion.height)
    setIsCropping(false)
    commitState({
      image: cropped,
      texts: texts.map((t) => ({
        ...t,
        x: (t.x - cropRegion.x) * scaleX,
        y: (t.y - cropRegion.y) * scaleY,
        width: t.width * scaleX,
        fontSize: Math.max(8, Math.round(t.fontSize * scaleY)),
      })),
      textGraphics: textGraphics.map((g) => ({
        ...g,
        x: (g.x - cropRegion.x) * scaleX,
        y: (g.y - cropRegion.y) * scaleY,
        width: Math.max(20, g.width * scaleX),
        height: Math.max(20, g.height * scaleY),
      })),
      shapes: shapes.map((sh) => ({
        ...sh,
        x: (sh.x - cropRegion.x) * scaleX,
        y: (sh.y - cropRegion.y) * scaleY,
        width: Math.max(10, sh.width * scaleX),
        height: Math.max(10, sh.height * scaleY),
      })),
      overlayImages: overlayImages.map((ov) => ({
        ...ov,
        x: (ov.x - cropRegion.x) * scaleX,
        y: (ov.y - cropRegion.y) * scaleY,
        width: Math.max(16, ov.width * scaleX),
        height: Math.max(16, ov.height * scaleY),
      })),
    })
  }, [
    image,
    cropRegion,
    cropShape,
    cropCornerRadius,
    cropTargetSize,
    texts,
    textGraphics,
    shapes,
    overlayImages,
    setIsCropping,
    commitState,
  ])

  const handleShortcutCrop = useCallback(async () => {
    try {
      await handleApplyCropFromShortcut()
    } catch {
      setEditorError('Could not crop this image. Try again or use a smaller image.')
    }
  }, [handleApplyCropFromShortcut])

  useEditorShortcuts(fabricRef, handleShortcutCrop)

  const handleFile = useCallback(
    (file: File) => {
      if (!isSupportedImageFile(file)) {
        setEditorError(`Choose a supported image file (${SUPPORTED_FORMATS_LABEL}).`)
        return
      }
      setEditorError(null)
      void readFileAsDataUrl(file)
        .then(async (src) => {
          if (!src) return
          const img = await loadHtmlImage(src)
          loadImage(
            {
              src,
              width: Math.max(1, img.naturalWidth || 800),
              height: Math.max(1, img.naturalHeight || 800),
            },
            Boolean(image),
          )
        })
        .catch(() => {
          setEditorError('This image could not be opened. Try another file or format.')
        })
    },
    [image, loadImage],
  )

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
    e.target.value = ''
  }

  const handleSampleImage = useCallback(
    async (src: string) => {
      if (loadingSampleSrc) return
      setLoadingSampleSrc(src)
      try {
        const img = await loadHtmlImage(src)
        loadImage({ src, width: img.naturalWidth, height: img.naturalHeight }, Boolean(image))
      } finally {
        setLoadingSampleSrc(null)
      }
    },
    [image, loadImage, loadingSampleSrc],
  )

  const handleDownload = async () => {
    if (!image || isExporting) return
    setIsExporting(true)
    setEditorError(null)
    try {
      const dataUrl = await exportComposition({
        image,
        adjustments,
        filter,
        frame,
        shapes,
        overlayImages,
        texts,
        textGraphics,
        format: exportFormat,
      })
      const ext = exportFormat === 'jpeg' ? 'jpg' : exportFormat
      const link = document.createElement('a')
      link.href = dataUrl
      link.download = `edited-image.${ext}`
      link.click()
    } catch {
      setEditorError('The image could not be exported. Try a smaller image or another format.')
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <main className="flex h-dvh w-full max-w-full flex-col overflow-hidden overscroll-none bg-slate-50 text-slate-900 dark:bg-[#0b0d12] dark:text-slate-100">
      <input
        ref={fileInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        onChange={handleFileInput}
        className="hidden"
      />

      <EditorHeader
        exportFormat={exportFormat}
        isExporting={isExporting}
        mobileMenuOpen={mobileMenuOpen}
        onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)}
        onFormatChange={setExportFormat}
        onUploadClick={() => fileInputRef.current?.click()}
        onDownload={handleDownload}
      />

      {editorError && (
        <div role="alert" className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-center text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200">
          {editorError}
          <button type="button" className="ml-3 font-semibold underline" onClick={() => setEditorError(null)}>
            Dismiss
          </button>
        </div>
      )}

      <div className="flex min-h-0 min-w-0 w-full flex-1 flex-col-reverse overflow-hidden md:flex-row">
        <EditorSidebar
          mobileMenuOpen={mobileMenuOpen}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onCloseMobileMenu={() => setMobileMenuOpen(false)}
          onUploadClick={() => fileInputRef.current?.click()}
        />
        <CanvasStage
          fabricRef={fabricRef}
          previewSrc={previewSrc}
          loadingSampleSrc={loadingSampleSrc}
          onUploadClick={() => fileInputRef.current?.click()}
          onDropFile={handleFile}
          onSelectSample={handleSampleImage}
        />
        <RightEdgePanel />
      </div>
    </main>
  )
}
