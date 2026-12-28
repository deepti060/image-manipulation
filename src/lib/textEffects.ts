import { Path } from 'fabric'
import type { TextEffectId, TextObject } from '@/types/editor'

export type TextEffectPreset = {
  id: TextEffectId
  label: string
  buildUpdates: (current: TextObject) => Partial<TextObject>
  previewStyle: React.CSSProperties
}

export function polarOffset(distance: number, angleDeg: number): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180
  return {
    x: Math.round(Math.cos(rad) * distance * 10) / 10,
    y: Math.round(Math.sin(rad) * distance * 10) / 10,
  }
}

export const TEXT_EFFECT_PRESETS: TextEffectPreset[] = [
  {
    id: 'none',
    label: 'None',
    buildUpdates: () => ({
      textEffect: 'none',
      stroke: undefined,
      strokeWidth: 0,
      paintFirst: 'fill',
      effectColor: undefined,
      effectSecondaryColor: undefined,
      effectDistance: 0,
      effectAngle: 135,
      shadow: {
        enabled: false,
        color: '#000000',
        blur: 0,
        offsetX: 0,
        offsetY: 0,
      },
    }),
    previewStyle: { color: '#4ade80' },
  },
  {
    id: 'shadow',
    label: 'Shadow',
    buildUpdates: () => {
      const { x, y } = polarOffset(6, 135)
      return {
        textEffect: 'shadow',
        stroke: undefined,
        strokeWidth: 0,
        paintFirst: 'fill',
        effectColor: '#000000',
        effectSecondaryColor: undefined,
        effectDistance: 6,
        effectAngle: 135,
        shadow: { enabled: true, color: '#000000', blur: 8, offsetX: x, offsetY: y },
      }
    },
    previewStyle: {
      color: '#4ade80',
      textShadow: '-2px 3px 4px rgba(0,0,0,0.85)',
    },
  },
  {
    id: 'stroke',
    label: 'Stroke',
    buildUpdates: () => ({
      textEffect: 'stroke',
      fill: 'transparent',
      stroke: '#4ade80',
      strokeWidth: 2,
      paintFirst: 'stroke',
      effectColor: '#4ade80',
      effectSecondaryColor: undefined,
      effectDistance: 0,
      effectAngle: 135,
      shadow: { enabled: false, color: '#000000', blur: 0, offsetX: 0, offsetY: 0 },
    }),
    previewStyle: {
      color: 'transparent',
      WebkitTextStroke: '1.2px #4ade80',
    },
  },
  {
    id: 'stroke-shadow',
    label: 'Stroke Shadow',
    buildUpdates: () => {
      const { x, y } = polarOffset(5, 135)
      return {
        textEffect: 'stroke-shadow',
        fill: '#facc15',
        stroke: '#111827',
        strokeWidth: 3,
        paintFirst: 'stroke',
        effectColor: '#111827',
        effectSecondaryColor: undefined,
        effectDistance: 5,
        effectAngle: 135,
        shadow: { enabled: true, color: '#000000', blur: 4, offsetX: x, offsetY: y },
      }
    },
    previewStyle: {
      color: '#facc15',
      WebkitTextStroke: '1px #111827',
      textShadow: '-2px 2px 0 rgba(0,0,0,0.8)',
    },
  },
  {
    id: 'stereo',
    label: 'Stereo Text',
    buildUpdates: () => {
      const { x, y } = polarOffset(5, 45)
      return {
        textEffect: 'stereo',
        fill: '#ffffff',
        stroke: '#111827',
        strokeWidth: 1,
        paintFirst: 'stroke',
        effectColor: '#111827',
        effectSecondaryColor: undefined,
        effectDistance: 5,
        effectAngle: 45,
        shadow: { enabled: true, color: '#111827', blur: 0, offsetX: x, offsetY: y },
      }
    },
    previewStyle: {
      color: '#ffffff',
      textShadow: '1px 1px 0 #0f172a, 2px 2px 0 #0f172a, 3px 3px 0 #334155',
    },
  },
  {
    id: 'duplicate-stroke',
    label: 'Duplicate Stroke',
    buildUpdates: () => ({
      textEffect: 'duplicate-stroke',
      fill: '#0f172a',
      stroke: '#38bdf8',
      strokeWidth: 4,
      paintFirst: 'stroke',
      effectColor: '#38bdf8',
      effectSecondaryColor: undefined,
      effectDistance: 0,
      effectAngle: 135,
      shadow: { enabled: true, color: '#38bdf8', blur: 10, offsetX: 0, offsetY: 0 },
    }),
    previewStyle: {
      color: '#0f172a',
      WebkitTextStroke: '1.2px #93c5fd',
      textShadow: '0 0 6px #38bdf8',
    },
  },
  {
    id: 'vintage',
    label: 'New Vintage',
    buildUpdates: () => {
      const { x, y } = polarOffset(5, 45)
      return {
        textEffect: 'vintage',
        fill: '#ec4899',
        stroke: '#1f2937',
        strokeWidth: 1.5,
        paintFirst: 'stroke',
        effectColor: '#facc15',
        effectSecondaryColor: undefined,
        effectDistance: 5,
        effectAngle: 45,
        shadow: { enabled: true, color: '#facc15', blur: 0, offsetX: x, offsetY: y },
      }
    },
    previewStyle: {
      color: '#ec4899',
      WebkitTextStroke: '0.7px #1f2937',
      textShadow: '2px 2px 0 #facc15',
    },
  },
  {
    id: 'neon',
    label: 'Neon',
    buildUpdates: () => ({
      textEffect: 'neon',
      fill: '#ffffff',
      stroke: '#ec4899',
      strokeWidth: 2,
      paintFirst: 'stroke',
      effectColor: '#ec4899',
      effectSecondaryColor: undefined,
      effectDistance: 0,
      effectAngle: 0,
      shadow: { enabled: true, color: '#ec4899', blur: 18, offsetX: 0, offsetY: 0 },
    }),
    previewStyle: {
      color: '#fdf2f8',
      textShadow: '0 0 6px #ec4899, 0 0 12px #ec4899, 0 0 18px #db2777',
    },
  },
  {
    id: 'glitch',
    label: 'Glitch',
    buildUpdates: () => ({
      textEffect: 'glitch',
      fill: '#0f172a',
      stroke: undefined,
      strokeWidth: 0,
      paintFirst: 'fill',
      effectColor: '#ec4899',
      effectSecondaryColor: '#06b6d4',
      effectDistance: 6,
      effectAngle: 225,
      shadow: { enabled: false, color: '#000000', blur: 0, offsetX: 0, offsetY: 0 },
    }),
    previewStyle: {
      color: '#f8fafc',
      textShadow: '-2px -1px 0 #ec4899, 2px 1px 0 #06b6d4',
    },
  },
]

/**
 * Generates an SVG arc Path for FabricText `path` property to curve text smoothly.
 * `curve` in [-100, 100]: positive curves upward (rainbow arc), negative curves downward (smile arc).
 */
export function buildCurvedTextPath(
  widthPx: number,
  curve: number,
): Path | undefined {
  if (!curve || Math.abs(curve) < 1) return undefined
  const w = Math.max(40, widthPx)
  const clamped = Math.max(-100, Math.min(100, curve))
  const sag = (clamped / 100) * w * 0.42
  const absSag = Math.abs(sag)
  const d =
    sag > 0
      ? `M 0 ${absSag} Q ${w / 2} ${-absSag} ${w} ${absSag}`
      : `M 0 0 Q ${w / 2} ${absSag * 2} ${w} 0`
  return new Path(d, {
    fill: '',
    stroke: '',
    visible: false,
  })
}

export function getGlitchOffsets(item: TextObject, scale = 1): {
  c1: { x: number; y: number; color: string }
  c2: { x: number; y: number; color: string }
} {
  const dist = (item.effectDistance ?? 6) * scale
  const angle = item.effectAngle ?? 225
  const d1 = polarOffset(dist, angle)
  const d2 = polarOffset(dist, angle + 180)
  return {
    c1: { x: d1.x, y: d1.y, color: item.effectColor || '#ec4899' },
    c2: { x: d2.x, y: d2.y, color: item.effectSecondaryColor || '#06b6d4' },
  }
}
