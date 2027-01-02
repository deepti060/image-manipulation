'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  applyFocusBlur,
  generateBlurredCanvas,
  renderFocusBlurToCanvas,
} from '@/lib/imageProcessing/blur'
import { loadHtmlImage } from '@/lib/imageProcessing/transforms'
import { useEditorStore } from '@/store/editorStore'
import type { BlurRegion } from '@/types/editor'

type BlurCanvasOverlayProps = {
  imageBox: { left: number; top: number; width: number; height: number }
  previewSrc: string | null
}

type DragAction =
  | { kind: 'move'; startX: number; startY: number; startCx: number; startCy: number }
  | { kind: 'resize-circle' }
  | { kind: 'resize-linear' }
  | { kind: 'rotate-linear'; startAngleOffset: number }

export function BlurCanvasOverlay({ imageBox, previewSrc }: BlurCanvasOverlayProps) {
  const image = useEditorStore((s) => s.image)
  const isBlurMode = useEditorStore((s) => s.isBlurMode)
  const blurMode = useEditorStore((s) => s.blurMode)
  const blurIntensity = useEditorStore((s) => s.blurIntensity)
  const blurRegion = useEditorStore((s) => s.blurRegion)
  const blurApplyTick = useEditorStore((s) => s.blurApplyTick)

  const setBlurRegion = useEditorStore((s) => s.setBlurRegion)
  const setIsBlurMode = useEditorStore((s) => s.setIsBlurMode)
  const commitState = useEditorStore((s) => s.commitState)

  const [applying, setApplying] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activeDrag, setActiveDrag] = useState<DragAction['kind'] | null>(null)

  const containerRef = useRef<HTMLDivElement | null>(null)
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const sharpCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const blurredCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const sharpMaskTmpRef = useRef<HTMLCanvasElement | null>(null)
  const dragRef = useRef<DragAction | null>(null)
  const applyingRef = useRef(false)
  const lastHandledApplyTickRef = useRef(blurApplyTick)
  const sourceReadyTickRef = useRef(0)
  const [sourceVersion, setSourceVersion] = useState(0)

  const repaintPreview = useCallback(
    (regionOverride?: BlurRegion) => {
      const target = previewCanvasRef.current
      const sharp = sharpCanvasRef.current
      const blurred = blurredCanvasRef.current
      if (!target || !sharp || !blurred) return
      if (!sharpMaskTmpRef.current) {
        sharpMaskTmpRef.current = document.createElement('canvas')
      }
      renderFocusBlurToCanvas(
        target,
        sharp,
        blurred,
        sharpMaskTmpRef.current,
        blurMode,
        blurIntensity,
        regionOverride ?? blurRegion,
      )
    },
    [blurMode, blurIntensity, blurRegion],
  )

  // Decode source image once per image/previewSrc change while Blur mode is active
  useEffect(() => {
    if (!isBlurMode || !image) {
      sharpCanvasRef.current = null
      blurredCanvasRef.current = null
      dragRef.current = null
      applyingRef.current = false
      setActiveDrag(null)
      setApplying(false)
      setError(null)
      return
    }

    let cancelled = false
    const activeSrc = previewSrc ?? image.src
    const maxSide = 1100
    const scale = Math.min(1, maxSide / Math.max(image.width, image.height, 1))
    const w = Math.max(1, Math.round(image.width * scale))
    const h = Math.max(1, Math.round(image.height * scale))

    void loadHtmlImage(activeSrc)
      .then((imgEl) => {
        if (cancelled) return
        const sharp = document.createElement('canvas')
        sharp.width = w
        sharp.height = h
        const sCtx = sharp.getContext('2d')
        sCtx?.drawImage(imgEl, 0, 0, w, h)
        sharpCanvasRef.current = sharp

        if (previewCanvasRef.current) {
          previewCanvasRef.current.width = w
          previewCanvasRef.current.height = h
        }

        sourceReadyTickRef.current += 1
        setSourceVersion(sourceReadyTickRef.current)
      })
      .catch(() => {
        // Ignore transient decode failures
      })

    return () => {
      cancelled = true
    }
  }, [isBlurMode, image, previewSrc])

  // Rebuild cached blurred canvas only when source or blurIntensity changes
  useEffect(() => {
    if (!isBlurMode || !sharpCanvasRef.current) return
    const sharp = sharpCanvasRef.current
    blurredCanvasRef.current = generateBlurredCanvas(
      sharp,
      sharp.width,
      sharp.height,
      blurIntensity,
    )
    repaintPreview()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isBlurMode, sourceVersion, blurIntensity])

  // Fast composite repaint when mode or focus region changes (no re-blur!)
  useEffect(() => {
    if (!isBlurMode) return
    repaintPreview()
  }, [isBlurMode, blurMode, blurRegion, repaintPreview])

  // Apply selective focus blur at full image resolution
  useEffect(() => {
    if (blurApplyTick === lastHandledApplyTickRef.current) return
    lastHandledApplyTickRef.current = blurApplyTick

    const state = useEditorStore.getState()
    const curImage = state.image
    if (!state.isBlurMode || !curImage || applyingRef.current) return
    if (state.blurIntensity <= 0) {
      setIsBlurMode(false)
      return
    }

    applyingRef.current = true
    setApplying(true)
    setError(null)
    void applyFocusBlur(
      curImage.src,
      curImage.width,
      curImage.height,
      state.blurMode,
      state.blurIntensity,
      state.blurRegion,
    )
      .then((nextImage) => {
        commitState({ image: nextImage })
        setIsBlurMode(false)
      })
      .catch(() => {
        setError('Could not apply blur effect. Try again or use a smaller image.')
      })
      .finally(() => {
        applyingRef.current = false
        setApplying(false)
      })
  }, [blurApplyTick, commitState, setIsBlurMode])

  if (!isBlurMode || !image || imageBox.width <= 0 || imageBox.height <= 0) {
    return null
  }

  const w = imageBox.width
  const h = imageBox.height
  const minDim = Math.min(w, h)
  const cxPx = blurRegion.cx * w
  const cyPx = blurRegion.cy * h
  const rPx = Math.max(12, blurRegion.radius * minDim)
  const halfBandPx = Math.max(8, blurRegion.linearSize * minDim)
  const rad = (blurRegion.angle * Math.PI) / 180
  const tx = Math.cos(rad)
  const ty = Math.sin(rad)
  const nx = -ty
  const ny = tx
  const lineSpan = Math.hypot(w, h) + 40
  const rotateHandleDist = Math.min(Math.max(48, minDim * 0.3), Math.max(48, w * 0.42))

  const getLocalPoint = (e: React.PointerEvent<Element>) => {
    const el = containerRef.current
    if (!el) return null
    const rect = el.getBoundingClientRect()
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    }
  }

  const startDrag = (action: DragAction, e: React.PointerEvent<Element>) => {
    if (applying) return
    e.stopPropagation()
    e.preventDefault()
    containerRef.current?.setPointerCapture(e.pointerId)
    dragRef.current = action
    setActiveDrag(action.kind)
  }

  const handleContainerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (applying) return
    const pt = getLocalPoint(e)
    if (!pt) return

    if (blurMode === 'circular') {
      const dist = Math.hypot(pt.x - cxPx, pt.y - cyPx)
      if (Math.abs(dist - rPx) <= 10) {
        startDrag({ kind: 'resize-circle' }, e)
        return
      }
      if (dist < rPx) {
        startDrag(
          {
            kind: 'move',
            startX: pt.x,
            startY: pt.y,
            startCx: blurRegion.cx,
            startCy: blurRegion.cy,
          },
          e,
        )
        return
      }
      // Clicking outside jumps focus center right to the clicked spot and drags from there
      const nextCx = Math.min(1, Math.max(0, pt.x / Math.max(1, w)))
      const nextCy = Math.min(1, Math.max(0, pt.y / Math.max(1, h)))
      setBlurRegion({ cx: nextCx, cy: nextCy })
      startDrag(
        {
          kind: 'move',
          startX: pt.x,
          startY: pt.y,
          startCx: nextCx,
          startCy: nextCy,
        },
        e,
      )
    } else {
      const dx = pt.x - cxPx
      const dy = pt.y - cyPx
      const perpDist = Math.abs(dx * nx + dy * ny)
      if (Math.abs(perpDist - halfBandPx) <= 10) {
        startDrag({ kind: 'resize-linear' }, e)
        return
      }
      startDrag(
        {
          kind: 'move',
          startX: pt.x,
          startY: pt.y,
          startCx: blurRegion.cx,
          startCy: blurRegion.cy,
        },
        e,
      )
    }
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag) return
    const pt = getLocalPoint(e)
    if (!pt) return

    if (drag.kind === 'move') {
      const nextCx = Math.min(1, Math.max(0, drag.startCx + (pt.x - drag.startX) / Math.max(1, w)))
      const nextCy = Math.min(1, Math.max(0, drag.startCy + (pt.y - drag.startY) / Math.max(1, h)))
      setBlurRegion({ cx: nextCx, cy: nextCy })
    } else if (drag.kind === 'resize-circle') {
      const dist = Math.hypot(pt.x - cxPx, pt.y - cyPx)
      const nextRadius = Math.min(1.2, Math.max(0.08, dist / Math.max(1, minDim)))
      setBlurRegion({ radius: nextRadius })
    } else if (drag.kind === 'resize-linear') {
      const perpDist = Math.abs((pt.x - cxPx) * nx + (pt.y - cyPx) * ny)
      const nextSize = Math.min(0.85, Math.max(0.05, perpDist / Math.max(1, minDim)))
      setBlurRegion({ linearSize: nextSize })
    } else if (drag.kind === 'rotate-linear') {
      const pointerAngle = (Math.atan2(pt.y - cyPx, pt.x - cxPx) * 180) / Math.PI
      let nextAngle = pointerAngle - drag.startAngleOffset
      while (nextAngle > 180) nextAngle -= 360
      while (nextAngle < -180) nextAngle += 360
      setBlurRegion({ angle: Math.round(nextAngle) })
    }
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return
    dragRef.current = null
    setActiveDrag(null)
    if (containerRef.current?.hasPointerCapture(e.pointerId)) {
      containerRef.current.releasePointerCapture(e.pointerId)
    }
  }

  const handleDotClass =
    'cursor-pointer fill-white stroke-slate-900/45 stroke-[1.5] transition-transform'

  const circleHandles = [
    { key: 'top', x: cxPx, y: cyPx - rPx, cursor: 'ns-resize' },
    { key: 'right', x: cxPx + rPx, y: cyPx, cursor: 'ew-resize' },
    { key: 'bottom', x: cxPx, y: cyPx + rPx, cursor: 'ns-resize' },
    { key: 'left', x: cxPx - rPx, y: cyPx, cursor: 'ew-resize' },
  ]

  const linearResizeHandles = [
    { key: 'pos', x: cxPx + nx * halfBandPx, y: cyPx + ny * halfBandPx },
    { key: 'neg', x: cxPx - nx * halfBandPx, y: cyPx - ny * halfBandPx },
  ]

  const linearRotateHandles = [
    { key: 'rot-r', x: cxPx + tx * rotateHandleDist, y: cyPx + ty * rotateHandleDist },
    { key: 'rot-l', x: cxPx - tx * rotateHandleDist, y: cyPx - ty * rotateHandleDist },
  ]

  return (
    <>
      <div
        ref={containerRef}
        onPointerDown={handleContainerPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{
          left: imageBox.left,
          top: imageBox.top,
          width: w,
          height: h,
        }}
        className={`absolute z-20 select-none overflow-hidden touch-none ${
          activeDrag === 'move' ? 'cursor-grabbing' : 'cursor-move'
        }`}
      >
        {/* Live blurred + masked preview canvas */}
        <canvas
          ref={previewCanvasRef}
          style={{ width: w, height: h }}
          className="pointer-events-none block"
        />

        {/* Crisp interactive guide overlay (never baked into exported image) */}
        <svg
          width={w}
          height={h}
          className="pointer-events-none absolute inset-0 overflow-visible"
        >
          {blurMode === 'circular' ? (
            <>
              <circle
                cx={cxPx}
                cy={cyPx}
                r={rPx}
                fill="none"
                stroke="rgba(0,0,0,0.35)"
                strokeWidth="3"
              />
              <circle
                cx={cxPx}
                cy={cyPx}
                r={rPx}
                fill="none"
                stroke="#ffffff"
                strokeWidth="1.5"
              />
              {circleHandles.map((handle) => (
                <circle
                  key={handle.key}
                  cx={handle.x}
                  cy={handle.y}
                  r={5.5}
                  style={{ cursor: handle.cursor, pointerEvents: 'auto' }}
                  className={handleDotClass}
                  onPointerDown={(e) => startDrag({ kind: 'resize-circle' }, e)}
                />
              ))}
              <circle
                cx={cxPx}
                cy={cyPx}
                r={6}
                style={{ cursor: activeDrag === 'move' ? 'grabbing' : 'grab', pointerEvents: 'auto' }}
                className={handleDotClass}
                onPointerDown={(e) => {
                  const pt = getLocalPoint(e)
                  if (!pt) return
                  startDrag(
                    {
                      kind: 'move',
                      startX: pt.x,
                      startY: pt.y,
                      startCx: blurRegion.cx,
                      startCy: blurRegion.cy,
                    },
                    e,
                  )
                }}
              />
            </>
          ) : (
            <>
              {/* Upper & lower band boundary lines with shadow halo */}
              {[1, -1].map((sign) => {
                const bx = cxPx + nx * halfBandPx * sign
                const by = cyPx + ny * halfBandPx * sign
                return (
                  <g key={sign}>
                    <line
                      x1={bx - tx * lineSpan}
                      y1={by - ty * lineSpan}
                      x2={bx + tx * lineSpan}
                      y2={by + ty * lineSpan}
                      stroke="rgba(0,0,0,0.35)"
                      strokeWidth="3"
                    />
                    <line
                      x1={bx - tx * lineSpan}
                      y1={by - ty * lineSpan}
                      x2={bx + tx * lineSpan}
                      y2={by + ty * lineSpan}
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                  </g>
                )
              })}

              {/* Dashed center axis connecting rotation handles */}
              <line
                x1={linearRotateHandles[1].x}
                y1={linearRotateHandles[1].y}
                x2={linearRotateHandles[0].x}
                y2={linearRotateHandles[0].y}
                stroke="rgba(255,255,255,0.55)"
                strokeWidth="1"
                strokeDasharray="4 4"
              />

              {/* Band width resize handles */}
              {linearResizeHandles.map((handle) => (
                <circle
                  key={handle.key}
                  cx={handle.x}
                  cy={handle.y}
                  r={5.5}
                  style={{ cursor: 'ns-resize', pointerEvents: 'auto' }}
                  className={handleDotClass}
                  onPointerDown={(e) => startDrag({ kind: 'resize-linear' }, e)}
                />
              ))}

              {/* Band rotation handles */}
              {linearRotateHandles.map((handle) => (
                <circle
                  key={handle.key}
                  cx={handle.x}
                  cy={handle.y}
                  r={5}
                  style={{ cursor: 'grab', pointerEvents: 'auto' }}
                  className="cursor-grab fill-teal-400 stroke-white stroke-[1.5]"
                  onPointerDown={(e) => {
                    const pt = getLocalPoint(e)
                    if (!pt) return
                    const pointerAngle = (Math.atan2(pt.y - cyPx, pt.x - cxPx) * 180) / Math.PI
                    startDrag(
                      { kind: 'rotate-linear', startAngleOffset: pointerAngle - blurRegion.angle },
                      e,
                    )
                  }}
                />
              ))}

              {/* Center move dot */}
              <circle
                cx={cxPx}
                cy={cyPx}
                r={6}
                style={{ cursor: activeDrag === 'move' ? 'grabbing' : 'grab', pointerEvents: 'auto' }}
                className={handleDotClass}
                onPointerDown={(e) => {
                  const pt = getLocalPoint(e)
                  if (!pt) return
                  startDrag(
                    {
                      kind: 'move',
                      startX: pt.x,
                      startY: pt.y,
                      startCx: blurRegion.cx,
                      startCy: blurRegion.cy,
                    },
                    e,
                  )
                }}
              />
            </>
          )}
        </svg>
      </div>

      {/* Bottom floating hint */}
      <div className="pointer-events-none sticky bottom-12 left-0 right-0 z-10 flex justify-center px-3 sm:bottom-14 sm:px-4">
        <div className="rounded-full border border-teal-200 bg-white/95 px-3 py-1 text-center text-[11px] font-medium text-slate-700 shadow-sm backdrop-blur-md dark:border-teal-500/40 dark:bg-slate-900/95 dark:text-slate-200">
          {applying
            ? 'Applying blur...'
            : blurMode === 'circular'
              ? 'Drag center dot to move clear circle, drag edge dots to resize, then click Apply'
              : 'Drag center to move focus band, white dots to resize, teal dots to rotate'}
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
