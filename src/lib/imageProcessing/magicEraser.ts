import { loadHtmlImage } from '@/lib/imageProcessing/transforms'

type Level = {
  w: number
  h: number
  r: Float32Array
  g: Float32Array
  b: Float32Array
  a: Float32Array
  valid: Float32Array // 1 = known pixel, 0 = masked (hole)
}

function buildCoarserLevel(prev: Level): Level {
  const w = Math.max(1, Math.ceil(prev.w / 2))
  const h = Math.max(1, Math.ceil(prev.h / 2))
  const size = w * h
  const r = new Float32Array(size)
  const g = new Float32Array(size)
  const b = new Float32Array(size)
  const a = new Float32Array(size)
  const valid = new Float32Array(size)

  for (let y = 0; y < h; y++) {
    const sy0 = y * 2
    const sy1 = Math.min(prev.h - 1, sy0 + 1)
    for (let x = 0; x < w; x++) {
      const sx0 = x * 2
      const sx1 = Math.min(prev.w - 1, sx0 + 1)
      let wr = 0
      let wg = 0
      let wb = 0
      let wa = 0
      let wsum = 0

      const indices = [
        sy0 * prev.w + sx0,
        sy0 * prev.w + sx1,
        sy1 * prev.w + sx0,
        sy1 * prev.w + sx1,
      ]
      for (let k = 0; k < 4; k++) {
        const idx = indices[k]
        const wt = prev.valid[idx]
        if (wt > 0) {
          wr += prev.r[idx] * wt
          wg += prev.g[idx] * wt
          wb += prev.b[idx] * wt
          wa += prev.a[idx] * wt
          wsum += wt
        }
      }

      const outIdx = y * w + x
      if (wsum > 0) {
        r[outIdx] = wr / wsum
        g[outIdx] = wg / wsum
        b[outIdx] = wb / wsum
        a[outIdx] = wa / wsum
        valid[outIdx] = Math.min(1, wsum / 4)
      }
    }
  }

  return { w, h, r, g, b, a, valid }
}

function sampleBilinear(level: Level, fx: number, fy: number): [number, number, number, number, number] {
  const x0 = Math.max(0, Math.min(level.w - 1, Math.floor(fx)))
  const y0 = Math.max(0, Math.min(level.h - 1, Math.floor(fy)))
  const x1 = Math.min(level.w - 1, x0 + 1)
  const y1 = Math.min(level.h - 1, y0 + 1)
  const tx = fx - x0
  const ty = fy - y0

  const i00 = y0 * level.w + x0
  const i10 = y0 * level.w + x1
  const i01 = y1 * level.w + x0
  const i11 = y1 * level.w + x1

  const w00 = (1 - tx) * (1 - ty) * (level.valid[i00] > 0 ? 1 : 0.001)
  const w10 = tx * (1 - ty) * (level.valid[i10] > 0 ? 1 : 0.001)
  const w01 = (1 - tx) * ty * (level.valid[i01] > 0 ? 1 : 0.001)
  const w11 = tx * ty * (level.valid[i11] > 0 ? 1 : 0.001)
  const wsum = w00 + w10 + w01 + w11

  return [
    (level.r[i00] * w00 + level.r[i10] * w10 + level.r[i01] * w01 + level.r[i11] * w11) / wsum,
    (level.g[i00] * w00 + level.g[i10] * w10 + level.g[i01] * w01 + level.g[i11] * w11) / wsum,
    (level.b[i00] * w00 + level.b[i10] * w10 + level.b[i01] * w01 + level.b[i11] * w11) / wsum,
    (level.a[i00] * w00 + level.a[i10] * w10 + level.a[i01] * w01 + level.a[i11] * w11) / wsum,
    wsum,
  ]
}

function dilateBinaryMask(src: Uint8Array, w: number, h: number, radius: number): Uint8Array {
  if (radius <= 0) return src
  const out = new Uint8Array(src.length)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let hit = 0
      const yMin = Math.max(0, y - radius)
      const yMax = Math.min(h - 1, y + radius)
      const xMin = Math.max(0, x - radius)
      const xMax = Math.min(w - 1, x + radius)
      for (let yy = yMin; yy <= yMax && !hit; yy++) {
        const row = yy * w
        for (let xx = xMin; xx <= xMax; xx++) {
          if (src[row + xx]) {
            hit = 1
            break
          }
        }
      }
      out[y * w + x] = hit
    }
  }
  return out
}

function smoothMaskAlpha(src: Uint8Array, w: number, h: number, radius = 2): Float32Array {
  const out = new Float32Array(src.length)
  const tmp = new Float32Array(src.length)

  // Separable box blur for soft seam feathering
  for (let y = 0; y < h; y++) {
    const row = y * w
    for (let x = 0; x < w; x++) {
      let sum = 0
      let count = 0
      for (let dx = -radius; dx <= radius; dx++) {
        const xx = x + dx
        if (xx >= 0 && xx < w) {
          sum += src[row + xx]
          count++
        }
      }
      tmp[row + x] = sum / count
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0
      let count = 0
      for (let dy = -radius; dy <= radius; dy++) {
        const yy = y + dy
        if (yy >= 0 && yy < h) {
          sum += tmp[yy * w + x]
          count++
        }
      }
      out[y * w + x] = sum / count
    }
  }
  return out
}

/**
 * Multi-scale push-pull + iterative boundary diffusion content-aware eraser.
 * Runs 100% client-side in Canvas 2D with zero external API dependencies.
 */
export async function applyMagicEraser(
  src: string,
  maskCanvas: HTMLCanvasElement,
): Promise<{ src: string; width: number; height: number }> {
  const img = await loadHtmlImage(src)
  const maxSide = 1400
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight, 1))
  const w = Math.max(1, Math.round(img.naturalWidth * scale))
  const h = Math.max(1, Math.round(img.naturalHeight * scale))

  const imgCanvas = document.createElement('canvas')
  imgCanvas.width = w
  imgCanvas.height = h
  const iCtx = imgCanvas.getContext('2d', { willReadFrequently: true })
  if (!iCtx) throw new Error('Could not initialize image canvas.')
  iCtx.drawImage(img, 0, 0, w, h)
  const imgData = iCtx.getImageData(0, 0, w, h)
  const px = imgData.data

  const mCanvas = document.createElement('canvas')
  mCanvas.width = w
  mCanvas.height = h
  const mCtx = mCanvas.getContext('2d', { willReadFrequently: true })
  if (!mCtx) throw new Error('Could not initialize mask canvas.')
  mCtx.drawImage(maskCanvas, 0, 0, w, h)
  const mData = mCtx.getImageData(0, 0, w, h).data

  const size = w * h
  const rawHole = new Uint8Array(size)
  let holeCount = 0
  for (let i = 0; i < size; i++) {
    if (mData[i * 4 + 3] > 20) {
      rawHole[i] = 1
      holeCount++
    }
  }
  if (holeCount === 0) {
    return { src, width: img.naturalWidth, height: img.naturalHeight }
  }

  // Slight dilation removes halo edges around brushed objects
  const hole = dilateBinaryMask(rawHole, w, h, 2)
  const feather = smoothMaskAlpha(hole, w, h, 2)

  // Level 0 float buffers
  const r = new Float32Array(size)
  const g = new Float32Array(size)
  const b = new Float32Array(size)
  const a = new Float32Array(size)
  const valid = new Float32Array(size)

  for (let i = 0; i < size; i++) {
    const p = i * 4
    r[i] = px[p]
    g[i] = px[p + 1]
    b[i] = px[p + 2]
    a[i] = px[p + 3]
    valid[i] = hole[i] ? 0 : 1
  }

  // Pull phase: build pyramid down to tiny level
  const levels: Level[] = [{ w, h, r, g, b, a, valid }]
  while (levels[levels.length - 1].w > 2 || levels[levels.length - 1].h > 2) {
    levels.push(buildCoarserLevel(levels[levels.length - 1]))
    if (levels.length >= 12) break
  }

  // Seed coarsest level average fallback (in case entire image was brushed)
  const coarsest = levels[levels.length - 1]
  let avgR = 128
  let avgG = 128
  let avgB = 128
  let avgA = 255
  let cCount = 0
  for (let i = 0; i < coarsest.w * coarsest.h; i++) {
    if (coarsest.valid[i] > 0) {
      avgR += coarsest.r[i]
      avgG += coarsest.g[i]
      avgB += coarsest.b[i]
      avgA += coarsest.a[i]
      cCount++
    }
  }
  if (cCount > 0) {
    avgR /= cCount
    avgG /= cCount
    avgB /= cCount
    avgA /= cCount
  }
  for (let i = 0; i < coarsest.w * coarsest.h; i++) {
    if (coarsest.valid[i] <= 0) {
      coarsest.r[i] = avgR
      coarsest.g[i] = avgG
      coarsest.b[i] = avgB
      coarsest.a[i] = avgA
      coarsest.valid[i] = 1
    }
  }

  // Push phase: upsample filled values back to level 0
  for (let li = levels.length - 2; li >= 0; li--) {
    const fine = levels[li]
    const coarse = levels[li + 1]
    const sx = coarse.w / fine.w
    const sy = coarse.h / fine.h
    for (let y = 0; y < fine.h; y++) {
      const fy = (y + 0.5) * sy - 0.5
      const row = y * fine.w
      for (let x = 0; x < fine.w; x++) {
        const idx = row + x
        if (fine.valid[idx] < 1) {
          const fx = (x + 0.5) * sx - 0.5
          const [sr, sg, sb, sa] = sampleBilinear(coarse, fx, fy)
          const origW = fine.valid[idx]
          fine.r[idx] = fine.r[idx] * origW + sr * (1 - origW)
          fine.g[idx] = fine.g[idx] * origW + sg * (1 - origW)
          fine.b[idx] = fine.b[idx] * origW + sb * (1 - origW)
          fine.a[idx] = fine.a[idx] * origW + sa * (1 - origW)
          fine.valid[idx] = 1
        }
      }
    }
  }

  // Collect masked pixel indices once for super fast iterative smoothing passes
  const holeIndices: number[] = []
  for (let i = 0; i < size; i++) {
    if (hole[i]) holeIndices.push(i)
  }

  // 14 Gauss-Seidel harmonic diffusion passes to make seams silky smooth
  const base = levels[0]
  for (let pass = 0; pass < 14; pass++) {
    for (let k = 0; k < holeIndices.length; k++) {
      const idx = holeIndices[k]
      const x = idx % w
      const y = (idx - x) / w
      let sr = 0
      let sg = 0
      let sb = 0
      let sa = 0
      let cnt = 0
      if (x > 0) {
        const n = idx - 1
        sr += base.r[n]; sg += base.g[n]; sb += base.b[n]; sa += base.a[n]; cnt++
      }
      if (x < w - 1) {
        const n = idx + 1
        sr += base.r[n]; sg += base.g[n]; sb += base.b[n]; sa += base.a[n]; cnt++
      }
      if (y > 0) {
        const n = idx - w
        sr += base.r[n]; sg += base.g[n]; sb += base.b[n]; sa += base.a[n]; cnt++
      }
      if (y < h - 1) {
        const n = idx + w
        sr += base.r[n]; sg += base.g[n]; sb += base.b[n]; sa += base.a[n]; cnt++
      }
      if (cnt > 0) {
        base.r[idx] = sr / cnt
        base.g[idx] = sg / cnt
        base.b[idx] = sb / cnt
        base.a[idx] = sa / cnt
      }
    }
  }

  // Subtle grain matching from surrounding non-masked pixels prevents overly flat patches
  let grainSum = 0
  let grainCnt = 0
  for (let k = 0; k < holeIndices.length; k += Math.max(1, Math.floor(holeIndices.length / 400))) {
    const idx = holeIndices[k]
    const x = idx % w
    const y = (idx - x) / w
    if (x > 2 && !hole[idx - 3]) {
      const p1 = (idx - 3) * 4
      const p2 = (idx - 2) * 4
      grainSum += Math.abs(px[p1] - px[p2])
      grainCnt++
    } else if (y > 2 && !hole[idx - w * 3]) {
      const p1 = (idx - w * 3) * 4
      const p2 = (idx - w * 2) * 4
      grainSum += Math.abs(px[p1] - px[p2])
      grainCnt++
    }
  }
  const grainAmp = grainCnt > 0 ? Math.min(4.5, (grainSum / grainCnt) * 0.45) : 0

  // Composite feathered fill onto original image
  for (let i = 0; i < size; i++) {
    const t = hole[i] ? 1 : feather[i]
    if (t <= 0) continue
    const p = i * 4
    // Deterministic lightweight pseudo-noise for natural film grain match
    const hash = Math.sin(i * 12.9898) * 43758.5453
    const noise = grainAmp > 0 && hole[i] ? (hash - Math.floor(hash) - 0.5) * 2 * grainAmp : 0

    const nr = Math.max(0, Math.min(255, base.r[i] + noise))
    const ng = Math.max(0, Math.min(255, base.g[i] + noise))
    const nb = Math.max(0, Math.min(255, base.b[i] + noise))
    const na = Math.max(0, Math.min(255, base.a[i]))

    px[p] = Math.round(px[p] * (1 - t) + nr * t)
    px[p + 1] = Math.round(px[p + 1] * (1 - t) + ng * t)
    px[p + 2] = Math.round(px[p + 2] * (1 - t) + nb * t)
    px[p + 3] = Math.round(px[p + 3] * (1 - t) + na * t)
  }

  iCtx.putImageData(imgData, 0, 0)
  return {
    src: imgCanvas.toDataURL('image/png'),
    width: w,
    height: h,
  }
}
