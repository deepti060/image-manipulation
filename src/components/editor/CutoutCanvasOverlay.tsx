'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  applyCutoutWithMasks,
  renderCutoutPreviewToCanvas,
} from '@/lib/imageProcessing/cutout'
import { loadHtmlImage } from '@/lib/imageProcessing/transforms'
import { useEditorStore } from '@/store/editorStore'

type CutoutCanvasOverlayProps = {
  imageBox: { left: number; top: number; width: number; height: number }
  previewSrc: string | null
}

function checkCanvasHasInk(canvas: HTMLCanvasElement | null): boolean {
  if (!canvas) return false
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return false
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data
  for (let i = 3; i < pixels.length; i += 16) {
    if (pixels[i] > 8) return true
  }
  return false
}

export function CutoutCanvasOverlay({ imageBox, previewSrc }: CutoutCanvasOverlayProps) {
  const image = useEditorStore((s) => s.image)
  const isCutoutMode = useEditorStore((s) => s.isCutoutMode)
  const cutoutArea = useEditorStore((s) => s.cutoutArea)
  const cutoutBrushMode = useEditorStore((s) => s.cutoutBrushMode)
  const cutoutBrushSize = useEditorStore((s) => s.cutoutBrushSize)
  const cutoutSmoothEdges = useEditorStore((s) => s.cutoutSmoothEdges)
  const cutoutPreviewing = useEditorStore((s) => s.cutoutPreviewing)
  const cutoutApplyTick = useEditorStore((s) => s.cutoutApplyTick)
  const cutoutResetTick = useEditorStore((s) => s.cutoutResetTick)

  const commitState = useEditorStore((s) => s.commitState)
  const setIsCutoutMode = useEditorStore((s) => s.setIsCutoutMode)
  const setCutoutHasStrokes = useEditorStore((s) => s.setCutoutHasStrokes)
  const setCutoutPreviewing = useEditorStore((s) => s.setCutoutPreviewing)

  const [cursor, setCursor] = useState<{ x: number; y: number; visible: boolean }>({
    x: 0,
    y: 0,
    visible: false,
  })
  const [applying, setApplying] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const overlayRef = useRef<HTMLCanvasElement | null>(null)
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const keepMaskRef = useRef<HTMLCanvasElement | null>(null)
  const removeMaskRef = useRef<HTMLCanvasElement | null>(null)
  const tintTmpRef = useRef<HTMLCanvasElement | null>(null)
  const sourceImgRef = useRef<HTMLImageElement | null>(null)
  const drawingRef = useRef(false)
  const applyingRef = useRef(false)
  const lastPtRef = useRef<{ x: number; y: number } | null>(null)
  const lastHandledApplyTickRef = useRef(cutoutApplyTick)

  const redrawOverlay = useCallback(() => {
    const overlay = overlayRef.current
    const keepMask = keepMaskRef.current
    const removeMask = removeMaskRef.current
    if (!overlay) return
    const ctx = overlay.getContext('2d')
    if (!ctx) return
    const w = overlay.width
    const h = overlay.height
    ctx.clearRect(0, 0, w, h)

    if (!tintTmpRef.current) {
      tintTmpRef.current = document.createElement('canvas')
    }
    const tmp = tintTmpRef.current
    if (tmp.width !== w) tmp.width = w
    if (tmp.height !== h) tmp.height = h
    const tCtx = tmp.getContext('2d')
    if (!tCtx) return

    // Draw tinted teal Keep mask
    if (keepMask) {
      tCtx.globalCompositeOperation = 'source-over'
      tCtx.clearRect(0, 0, w, h)
      tCtx.drawImage(keepMask, 0, 0, w, h)
      tCtx.globalCompositeOperation = 'source-in'
      tCtx.fillStyle = 'rgba(13, 148, 136, 0.48)'
      tCtx.fillRect(0, 0, w, h)
      ctx.drawImage(tmp, 0, 0)
    }

    // Draw tinted rose Remove mask
    if (removeMask) {
      tCtx.globalCompositeOperation = 'source-over'
      tCtx.clearRect(0, 0, w, h)
      tCtx.drawImage(removeMask, 0, 0, w, h)
      tCtx.globalCompositeOperation = 'source-in'
      tCtx.fillStyle = 'rgba(239, 68, 68, 0.52)'
      tCtx.fillRect(0, 0, w, h)
      ctx.drawImage(tmp, 0, 0)
    }
  }, [])

  // Reset masks when entering/exiting cutout mode or cancelling
  useEffect(() => {
    if (!isCutoutMode || !image) {
      keepMaskRef.current = null
      removeMaskRef.current = null
      drawingRef.current = false
      applyingRef.current = false
      lastPtRef.current = null
      setApplying(false)
      setError(null)
      setCutoutPreviewing(false)
      setCursor((prev) => (prev.visible ? { ...prev, visible: false } : prev))
      redrawOverlay()
      return
    }
    const maxSide = 1100
    const scale = Math.min(1, maxSide / Math.max(image.width, image.height, 1))
    const w = Math.max(1, Math.round(image.width * scale))
    const h = Math.max(1, Math.round(image.height * scale))

    const ensureMask = (ref: React.MutableRefObject<HTMLCanvasElement | null>) => {
      if (!ref.current || ref.current.width !== w || ref.current.height !== h) {
        const c = document.createElement('canvas')
        c.width = w
        c.height = h
        ref.current = c
      } else {
        ref.current.getContext('2d')?.clearRect(0, 0, w, h)
      }
    }

    ensureMask(keepMaskRef)
    ensureMask(removeMaskRef)
    if (overlayRef.current) {
      overlayRef.current.width = w
      overlayRef.current.height = h
    }
    if (previewCanvasRef.current) {
      previewCanvasRef.current.width = w
      previewCanvasRef.current.height = h
    }
    redrawOverlay()
  }, [isCutoutMode, cutoutResetTick, image, redrawOverlay, setCutoutPreviewing])

  // Cache HTMLImageElement for live preview rendering
  useEffect(() => {
    if (!isCutoutMode || !image) return
    let cancelled = false
    const activeSrc = previewSrc ?? image.src
    void loadHtmlImage(activeSrc)
      .then((imgEl) => {
        if (!cancelled) sourceImgRef.current = imgEl
      })
      .catch(() => {
        // Ignore transient image decode errors
      })
    return () => {
      cancelled = true
    }
  }, [isCutoutMode, image, previewSrc])

  // Render live transparent cutout when user holds "Press to Preview"
  useEffect(() => {
    if (!isCutoutMode || !cutoutPreviewing) return
    const previewCanvas = previewCanvasRef.current
    const srcImg = sourceImgRef.current
    const keepMask = keepMaskRef.current
    const removeMask = removeMaskRef.current
    if (!previewCanvas || !srcImg || !keepMask || !removeMask) return
    renderCutoutPreviewToCanvas(previewCanvas, srcImg, keepMask, removeMask, cutoutSmoothEdges)
  }, [isCutoutMode, cutoutPreviewing, cutoutSmoothEdges])

  // Apply cutout mask at full resolution when Apply is clicked
  useEffect(() => {
    if (cutoutApplyTick === lastHandledApplyTickRef.current) return
    lastHandledApplyTickRef.current = cutoutApplyTick

    const state = useEditorStore.getState()
    const curImage = state.image
    const keepMask = keepMaskRef.current
    const removeMask = removeMaskRef.current
    if (!state.isCutoutMode || !curImage || !keepMask || !removeMask || applyingRef.current) return

    applyingRef.current = true
    setApplying(true)
    setError(null)
    setCutoutPreviewing(false)
    void applyCutoutWithMasks(
      curImage.src,
      curImage.width,
      curImage.height,
      keepMask,
      removeMask,
      state.cutoutSmoothEdges,
      state.cutoutCropMinimal,
    )
      .then(({ image: nextImage, offsetX, offsetY }) => {
        commitState({
          image: nextImage,
          texts:
            offsetX || offsetY
              ? state.texts.map((t) => ({ ...t, x: t.x - offsetX, y: t.y - offsetY }))
              : state.texts,
          textGraphics:
            offsetX || offsetY
              ? state.textGraphics.map((g) => ({ ...g, x: g.x - offsetX, y: g.y - offsetY }))
              : state.textGraphics,
          shapes:
            offsetX || offsetY
              ? state.shapes.map((sh) => ({ ...sh, x: sh.x - offsetX, y: sh.y - offsetY }))
              : state.shapes,
          overlayImages:
            offsetX || offsetY
              ? (state.overlayImages ?? []).map((ov) => ({
                  ...ov,
                  x: ov.x - offsetX,
                  y: ov.y - offsetY,
                }))
              : state.overlayImages,
        })
        setIsCutoutMode(false)
      })
      .catch(() => {
        setError('Could not apply image cutout. Try again or use a smaller image.')
      })
      .finally(() => {
        applyingRef.current = false
        setApplying(false)
      })
  }, [cutoutApplyTick, commitState, setIsCutoutMode, setCutoutPreviewing])

  if (!isCutoutMode || !image || imageBox.width <= 0 || imageBox.height <= 0) {
    return null
  }

  const drawStroke = (
    canvas: HTMLCanvasElement,
    fromPt: { x: number; y: number },
    toPt: { x: number; y: number },
    diameter: number,
    mode: 'source-over' | 'destination-out',
  ) => {
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.save()
    ctx.globalCompositeOperation = mode
    ctx.strokeStyle = '#ffffff'
    ctx.fillStyle = '#ffffff'
    ctx.lineWidth = diameter
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(fromPt.x, fromPt.y)
    ctx.lineTo(toPt.x, toPt.y)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(toPt.x, toPt.y, diameter / 2, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  const paintAt = (
    fromPt: { x: number; y: number },
    toPt: { x: number; y: number },
    displayWidth: number,
  ) => {
    const keepMask = keepMaskRef.current
    const removeMask = removeMaskRef.current
    if (!keepMask || !removeMask) return
    const diameter = Math.max(2, cutoutBrushSize * (keepMask.width / Math.max(1, displayWidth)))
    const activeMask = cutoutArea === 'keep' ? keepMask : removeMask
    const otherMask = cutoutArea === 'keep' ? removeMask : keepMask

    if (cutoutBrushMode === 'add') {
      drawStroke(activeMask, fromPt, toPt, diameter, 'source-over')
      drawStroke(otherMask, fromPt, toPt, diameter, 'destination-out')
    } else {
      drawStroke(activeMask, fromPt, toPt, diameter, 'destination-out')
    }
    redrawOverlay()
  }

  const getMaskPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const overlay = overlayRef.current
    const keepMask = keepMaskRef.current
    if (!overlay || !keepMask) return null
    const rect = overlay.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * keepMask.width,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * keepMask.height,
      localX: e.clientX - rect.left,
      localY: e.clientY - rect.top,
      rectWidth: rect.width,
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (applying || cutoutPreviewing) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const pt = getMaskPoint(e)
    if (!pt) return
    drawingRef.current = true
    lastPtRef.current = { x: pt.x, y: pt.y }
    paintAt({ x: pt.x, y: pt.y }, { x: pt.x, y: pt.y }, pt.rectWidth)
    if (cutoutBrushMode === 'add') setCutoutHasStrokes(true)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getMaskPoint(e)
    if (!pt) return
    setCursor({ x: pt.localX, y: pt.localY, visible: true })
    if (!drawingRef.current || cutoutPreviewing) return
    const prev = lastPtRef.current ?? { x: pt.x, y: pt.y }
    paintAt(prev, { x: pt.x, y: pt.y }, pt.rectWidth)
    lastPtRef.current = { x: pt.x, y: pt.y }
    if (cutoutBrushMode === 'add') setCutoutHasStrokes(true)
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return
    drawingRef.current = false
    lastPtRef.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    if (cutoutBrushMode === 'erase') {
      setCutoutHasStrokes(
        checkCanvasHasInk(keepMaskRef.current) || checkCanvasHasInk(removeMaskRef.current),
      )
    }
  }

  const cursorRingColor =
    cutoutBrushMode === 'erase'
      ? 'border-slate-200 ring-1 ring-slate-900/70'
      : cutoutArea === 'keep'
        ? 'border-teal-300 ring-1 ring-teal-700'
        : 'border-rose-300 ring-1 ring-rose-700'

  return (
    <>
      <div
        style={{
          left: imageBox.left,
          top: imageBox.top,
          width: imageBox.width,
          height: imageBox.height,
        }}
        className="absolute z-20 overflow-hidden"
      >
        {/* Checkerboard + live cutout preview when holding "Press to Preview" */}
        <canvas
          ref={previewCanvasRef}
          style={{
            width: imageBox.width,
            height: imageBox.height,
            backgroundImage:
              'linear-gradient(45deg, rgba(148,163,184,0.3) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.3) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.3) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.3) 75%)',
            backgroundSize: '16px 16px',
            backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0',
          }}
          className={`pointer-events-none absolute inset-0 block bg-white dark:bg-slate-900 ${
            cutoutPreviewing ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Interactive Keep (green) / Remove (red) brush overlay */}
        <canvas
          ref={overlayRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={() =>
            setCursor((prev) => (prev.visible ? { ...prev, visible: false } : prev))
          }
          style={{ width: imageBox.width, height: imageBox.height }}
          className={`relative block touch-none cursor-none ${
            cutoutPreviewing ? 'opacity-0' : 'opacity-100'
          }`}
        />

        {cursor.visible && !cutoutPreviewing && (
          <div
            style={{
              left: cursor.x,
              top: cursor.y,
              width: cutoutBrushSize,
              height: cutoutBrushSize,
            }}
            className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-sm ${cursorRingColor}`}
          />
        )}
      </div>

      {/* Bottom floating hint */}
      <div className="pointer-events-none sticky bottom-12 left-0 right-0 z-10 flex justify-center px-3 sm:bottom-14 sm:px-4">
        <div className="rounded-full border border-teal-200 bg-white/95 px-3 py-1 text-center text-[11px] font-medium text-slate-700 shadow-sm backdrop-blur-md dark:border-teal-500/40 dark:bg-slate-900/95 dark:text-slate-200">
          {applying
            ? 'Applying cutout...'
            : cutoutPreviewing
              ? 'Previewing transparent cutout'
              : cutoutBrushMode === 'erase'
                ? `Drag to erase ${cutoutArea} strokes`
                : cutoutArea === 'keep'
                  ? 'Brush teal over areas to keep'
                  : 'Brush red over areas to remove'}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="pointer-events-auto absolute bottom-16 left-1/2 z-30 -translate-x-1/2 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800 shadow dark:bg-rose-950 dark:text-rose-100"
        >
          {error}
          <button
            type="button"
            className="ml-2 font-semibold underline"
            onClick={() => setError(null)}
          >
            Dismiss
          </button>
        </div>
      )}
    </>
  )
}
