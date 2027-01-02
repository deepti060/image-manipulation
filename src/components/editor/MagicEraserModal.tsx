'use client'

import { Brush, Check, Eraser, Eye, Minus, Plus, Redo2, Undo2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { applyMagicEraser } from '@/lib/imageProcessing/magicEraser'

type MagicEraserModalProps = {
  photoSrc: string
  photoLabel?: string
  onApply: (result: { src: string; width: number; height: number }) => void
  onClose: () => void
}

export function MagicEraserModal({
  photoSrc,
  photoLabel = 'Photo',
  onApply,
  onClose,
}: MagicEraserModalProps) {
  const [workingSrc, setWorkingSrc] = useState(photoSrc)
  const [workingSize, setWorkingSize] = useState<{ width: number; height: number } | null>(null)
  const [brushMode, setBrushMode] = useState<'add' | 'erase'>('add')
  const [brushSize, setBrushSize] = useState(24)
  const [zoom, setZoom] = useState(1)
  const [hasStrokes, setHasStrokes] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [isComparing, setIsComparing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cursor, setCursor] = useState<{ x: number; y: number; visible: boolean }>({
    x: 0,
    y: 0,
    visible: false,
  })
  const [imgDims, setImgDims] = useState<{ width: number; height: number }>({
    width: 600,
    height: 600,
  })
  const [undoCount, setUndoCount] = useState(0)
  const [redoCount, setRedoCount] = useState(0)
  const [maskUndoCount, setMaskUndoCount] = useState(0)

  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const drawingRef = useRef(false)
  const lastPtRef = useRef<{ x: number; y: number } | null>(null)
  const imageHistoryRef = useRef<Array<{ src: string; width: number; height: number }>>([])
  const imageFutureRef = useRef<Array<{ src: string; width: number; height: number }>>([])
  const maskSnapshotsRef = useRef<ImageData[]>([])

  // Close on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isGenerating) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isGenerating, onClose])

  // Clear mask when natural dimensions initialize
  const syncMaskCanvasSize = (natW: number, natH: number) => {
    const mask = maskCanvasRef.current
    if (!mask) return
    const maxSide = 1100
    const scale = Math.min(1, maxSide / Math.max(natW, natH, 1))
    const w = Math.max(1, Math.round(natW * scale))
    const h = Math.max(1, Math.round(natH * scale))
    if (mask.width !== w || mask.height !== h) {
      mask.width = w
      mask.height = h
      const ctx = mask.getContext('2d')
      ctx?.clearRect(0, 0, w, h)
      maskSnapshotsRef.current = []
      setMaskUndoCount(0)
      setHasStrokes(false)
    }
  }

  const checkMaskHasStrokes = () => {
    const mask = maskCanvasRef.current
    if (!mask) return false
    const ctx = mask.getContext('2d', { willReadFrequently: true })
    if (!ctx) return false
    const data = ctx.getImageData(0, 0, mask.width, mask.height).data
    for (let i = 3; i < data.length; i += 16) {
      if (data[i] > 10) return true
    }
    return false
  }

  const clearMaskCanvas = () => {
    const mask = maskCanvasRef.current
    if (!mask) return
    const ctx = mask.getContext('2d')
    ctx?.clearRect(0, 0, mask.width, mask.height)
    maskSnapshotsRef.current = []
    setHasStrokes(false)
  }

  const paintStroke = (
    from: { x: number; y: number },
    to: { x: number; y: number },
    rectWidth: number,
  ) => {
    const mask = maskCanvasRef.current
    if (!mask) return
    const ctx = mask.getContext('2d')
    if (!ctx) return

    const diameter = Math.max(2, brushSize * (mask.width / Math.max(1, rectWidth)))
    ctx.save()
    ctx.globalCompositeOperation = brushMode === 'add' ? 'source-over' : 'destination-out'
    ctx.strokeStyle = '#ef4444'
    ctx.fillStyle = '#ef4444'
    ctx.lineWidth = diameter
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(from.x, from.y)
    ctx.lineTo(to.x, to.y)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(to.x, to.y, diameter / 2, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  const getMaskPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const mask = maskCanvasRef.current
    if (!mask) return null
    const rect = mask.getBoundingClientRect()
    const safeZoom = zoom || 1
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * mask.width,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * mask.height,
      localX: (e.clientX - rect.left) / safeZoom,
      localY: (e.clientY - rect.top) / safeZoom,
      rectWidth: rect.width / safeZoom,
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isGenerating || isComparing) return
    const mask = maskCanvasRef.current
    if (!mask) return
    const ctx = mask.getContext('2d', { willReadFrequently: true })
    if (ctx) {
      maskSnapshotsRef.current.push(ctx.getImageData(0, 0, mask.width, mask.height))
      if (maskSnapshotsRef.current.length > 20) maskSnapshotsRef.current.shift()
      setMaskUndoCount(maskSnapshotsRef.current.length)
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    const pt = getMaskPoint(e)
    if (!pt) return
    drawingRef.current = true
    lastPtRef.current = { x: pt.x, y: pt.y }
    paintStroke({ x: pt.x, y: pt.y }, { x: pt.x, y: pt.y }, pt.rectWidth)
    if (brushMode === 'add') setHasStrokes(true)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getMaskPoint(e)
    if (!pt) return
    setCursor({ x: pt.localX, y: pt.localY, visible: true })
    if (!drawingRef.current) return
    const prev = lastPtRef.current ?? { x: pt.x, y: pt.y }
    paintStroke(prev, { x: pt.x, y: pt.y }, pt.rectWidth)
    lastPtRef.current = { x: pt.x, y: pt.y }
    if (brushMode === 'add') setHasStrokes(true)
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return
    drawingRef.current = false
    lastPtRef.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    if (brushMode === 'erase') {
      setHasStrokes(checkMaskHasStrokes())
    }
  }

  const handleUndo = () => {
    const mask = maskCanvasRef.current
    if (mask && maskSnapshotsRef.current.length > 0) {
      const prevMask = maskSnapshotsRef.current.pop()
      setMaskUndoCount(maskSnapshotsRef.current.length)
      const ctx = mask.getContext('2d')
      if (ctx && prevMask) {
        ctx.putImageData(prevMask, 0, 0)
        setHasStrokes(checkMaskHasStrokes())
      }
      return
    }
    const prevImg = imageHistoryRef.current.pop()
    if (!prevImg) return
    imageFutureRef.current.push({
      src: workingSrc,
      width: workingSize?.width ?? imgDims.width,
      height: workingSize?.height ?? imgDims.height,
    })
    setWorkingSrc(prevImg.src)
    setWorkingSize({ width: prevImg.width, height: prevImg.height })
    setUndoCount(imageHistoryRef.current.length)
    setRedoCount(imageFutureRef.current.length)
    clearMaskCanvas()
  }

  const handleRedo = () => {
    const nextImg = imageFutureRef.current.pop()
    if (!nextImg) return
    imageHistoryRef.current.push({
      src: workingSrc,
      width: workingSize?.width ?? imgDims.width,
      height: workingSize?.height ?? imgDims.height,
    })
    setWorkingSrc(nextImg.src)
    setWorkingSize({ width: nextImg.width, height: nextImg.height })
    setUndoCount(imageHistoryRef.current.length)
    setRedoCount(imageFutureRef.current.length)
    clearMaskCanvas()
  }

  const handleGenerate = async () => {
    const mask = maskCanvasRef.current
    if (!mask || !hasStrokes || isGenerating) return
    setIsGenerating(true)
    setError(null)
    try {
      const prevSnapshot = {
        src: workingSrc,
        width: workingSize?.width ?? imgDims.width,
        height: workingSize?.height ?? imgDims.height,
      }
      const result = await applyMagicEraser(workingSrc, mask)
      imageHistoryRef.current.push(prevSnapshot)
      imageFutureRef.current = []
      setUndoCount(imageHistoryRef.current.length)
      setRedoCount(0)
      setWorkingSrc(result.src)
      setWorkingSize({ width: result.width, height: result.height })
      clearMaskCanvas()
    } catch {
      setError('Could not erase the selected area. Try again with a smaller brush selection.')
    } finally {
      setIsGenerating(false)
    }
  }

  const handleSave = () => {
    if (!workingSize && workingSrc === photoSrc) {
      onClose()
      return
    }
    onApply({
      src: workingSrc,
      width: workingSize?.width ?? imgDims.width,
      height: workingSize?.height ?? imgDims.height,
    })
  }

  const hasGeneratedChanges = workingSrc !== photoSrc
  const canUndo = hasStrokes || undoCount > 0 || maskUndoCount > 0

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Magic Eraser"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-2 backdrop-blur-xs sm:p-5"
    >
      <div className="flex h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#1a1d24] text-slate-100 shadow-2xl md:flex-row">
        {/* Left Control Sidebar (Fotor-style) */}
        <div className="flex shrink-0 flex-col justify-between border-b border-slate-700/80 bg-[#1f222a] p-4 md:w-[270px] md:border-r md:border-b-0">
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-white">Magic Eraser</h2>
                <p className="text-[11px] text-slate-400">{photoLabel}</p>
              </div>
              <button
                type="button"
                disabled={isGenerating}
                onClick={onClose}
                aria-label="Close Magic Eraser"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-700/70 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Brush / Erase mask toggle */}
            <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-[#14161c] p-1">
              <button
                type="button"
                onClick={() => setBrushMode('add')}
                className={`flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition ${
                  brushMode === 'add'
                    ? 'bg-slate-700 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Brush className="h-4 w-4" />
                <span>Brush</span>
              </button>
              <button
                type="button"
                onClick={() => setBrushMode('erase')}
                className={`flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition ${
                  brushMode === 'erase'
                    ? 'bg-slate-700 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Eraser className="h-4 w-4" />
                <span>Erase</span>
              </button>
            </div>

            {/* Brush Size Slider */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-300">Brush Size</span>
                <span className="tabular-nums font-semibold text-slate-100">{brushSize}</span>
              </div>
              <input
                type="range"
                min={4}
                max={100}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-full cursor-pointer accent-emerald-500"
              />
            </div>

            <p className="rounded-lg bg-[#14161c]/70 px-3 py-2 text-[11px] leading-relaxed text-slate-400">
              {brushMode === 'add'
                ? 'Paint over the unwanted object or mark, then click Generate to remove it.'
                : 'Paint over the red mask to remove areas from your selection.'}
            </p>

            {error && (
              <p role="alert" className="text-[11px] font-medium text-rose-400">
                {error}
              </p>
            )}
          </div>

          {/* Bottom Actions */}
          <div className="mt-4 flex flex-col gap-2">
            {hasStrokes ? (
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => void handleGenerate()}
                className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isGenerating ? (
                  <>
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    <span>Erasing...</span>
                  </>
                ) : (
                  <span>Generate</span>
                )}
              </button>
            ) : hasGeneratedChanges ? (
              <button
                type="button"
                onClick={handleSave}
                className="flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-500"
              >
                <Check className="h-4 w-4" />
                <span>Apply to Photo</span>
              </button>
            ) : (
              <button
                type="button"
                disabled
                className="flex h-10 w-full cursor-not-allowed items-center justify-center rounded-lg bg-emerald-600/40 px-4 text-xs font-semibold text-white/70"
              >
                Generate
              </button>
            )}

            {hasStrokes && hasGeneratedChanges && (
              <button
                type="button"
                disabled={isGenerating}
                onClick={handleSave}
                className="flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Apply Current Result</span>
              </button>
            )}

            <button
              type="button"
              disabled={isGenerating}
              onClick={onClose}
              className="flex h-9 w-full cursor-pointer items-center justify-center rounded-lg bg-slate-700/70 px-4 text-xs font-semibold text-slate-200 transition hover:bg-slate-600"
            >
              Cancel
            </button>
          </div>
        </div>

        {/* Right Interactive Canvas Stage */}
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#12141a]">
          <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-6">
            <div
              className="relative inline-block overflow-hidden rounded-sm shadow-2xl"
              style={{
                transform: zoom !== 1 ? `scale(${zoom})` : undefined,
                transformOrigin: 'center',
              }}
            >
              <img
                src={isComparing ? photoSrc : workingSrc}
                alt={photoLabel}
                draggable={false}
                onLoad={(e) => {
                  const el = e.currentTarget
                  setImgDims({ width: el.naturalWidth || 600, height: el.naturalHeight || 600 })
                  syncMaskCanvasSize(el.naturalWidth || 600, el.naturalHeight || 600)
                }}
                className="block max-h-[68dvh] max-w-full select-none object-contain"
              />
              <canvas
                ref={maskCanvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onPointerLeave={() =>
                  setCursor((prev) => (prev.visible ? { ...prev, visible: false } : prev))
                }
                className={`absolute inset-0 h-full w-full touch-none opacity-50 ${
                  isComparing ? 'pointer-events-none opacity-0' : 'cursor-none'
                }`}
              />
              {cursor.visible && !isComparing && (
                <div
                  style={{
                    left: cursor.x,
                    top: cursor.y,
                    width: brushSize,
                    height: brushSize,
                  }}
                  className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-sm ${
                    brushMode === 'add'
                      ? 'border-white bg-rose-500/20 ring-1 ring-rose-500'
                      : 'border-white bg-slate-900/20 ring-1 ring-slate-950'
                  }`}
                />
              )}
            </div>
          </div>

          {/* Bottom Controls Bar: Undo/Redo (left) + Zoom & Compare (right) */}
          <div className="flex shrink-0 items-center justify-between px-4 pb-3">
            <div className="flex items-center gap-1 rounded-lg bg-[#1f222a] p-1">
              <button
                type="button"
                disabled={!canUndo || isGenerating}
                onClick={handleUndo}
                title="Undo"
                aria-label="Undo"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded text-slate-300 transition hover:bg-slate-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={redoCount === 0 || isGenerating}
                onClick={handleRedo}
                title="Redo"
                aria-label="Redo"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded text-slate-300 transition hover:bg-slate-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
              {hasStrokes && (
                <button
                  type="button"
                  onClick={clearMaskCanvas}
                  className="ml-1 cursor-pointer rounded px-2 py-1 text-[10px] font-semibold text-slate-300 hover:bg-slate-700 hover:text-white"
                >
                  Clear mask
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 rounded-lg bg-[#1f222a] p-1">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                aria-label="Zoom out"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded text-slate-300 hover:bg-slate-700 hover:text-white"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[42px] text-center text-[11px] font-semibold tabular-nums text-slate-200">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
                aria-label="Zoom in"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded text-slate-300 hover:bg-slate-700 hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              {hasGeneratedChanges && (
                <>
                  <span className="h-4 w-px bg-slate-700" />
                  <button
                    type="button"
                    onMouseDown={() => setIsComparing(true)}
                    onMouseUp={() => setIsComparing(false)}
                    onMouseLeave={() => setIsComparing(false)}
                    onTouchStart={() => setIsComparing(true)}
                    onTouchEnd={() => setIsComparing(false)}
                    title="Hold to compare original"
                    aria-label="Hold to compare original"
                    className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded transition ${
                      isComparing
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
