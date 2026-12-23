'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import {
  IMAGE_FILE_ACCEPT,
  isSupportedImageFile,
  readFileAsDataUrl,
  SUPPORTED_FORMATS_LABEL,
} from '@/lib/imageFiles'
import { loadHtmlImage } from '@/lib/imageProcessing/transforms'
import { useEditorStore } from '@/store/editorStore'

export function LandingUpload() {
  const router = useRouter()
  const loadImage = useEditorStore((s) => s.loadImage)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFile = (file: File) => {
    if (!isSupportedImageFile(file)) {
      setError(`Unsupported file. Please choose ${SUPPORTED_FORMATS_LABEL}.`)
      return
    }
    setError(null)
    setLoading(true)
    void readFileAsDataUrl(file)
      .then(async (src) => {
        if (!src) throw new Error('Empty image')
        const img = await loadHtmlImage(src)
        loadImage(
          {
            src,
            width: Math.max(1, img.naturalWidth || 800),
            height: Math.max(1, img.naturalHeight || 800),
          },
          false,
        )
        router.push('/editor')
      })
      .catch(() => {
        setError('Could not open this image. Try PNG, JPG, SVG, WEBP, GIF, BMP, or AVIF.')
        setLoading(false)
      })
  }

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
    e.target.value = ''
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) handleFile(file)
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setIsDragging(true)
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`mt-6 rounded-2xl border-2 border-dashed p-6 text-center transition sm:mt-8 sm:p-8 ${
        isDragging
          ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-950/30'
          : 'border-slate-300 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-900/60'
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        onChange={handleFileChange}
        className="hidden"
      />
      <p className="text-sm font-semibold text-slate-900 dark:text-white">
        Upload an image to start editing
      </p>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        Drag and drop any image ({SUPPORTED_FORMATS_LABEL}), or click to browse.
      </p>
      {error && (
        <p role="alert" className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}
      <button
        type="button"
        disabled={loading}
        onClick={() => fileInputRef.current?.click()}
        className="mt-5 inline-flex cursor-pointer items-center rounded-lg bg-teal-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60"
      >
        {loading ? 'Opening Editor...' : 'Upload Image'}
      </button>
    </div>
  )
}
