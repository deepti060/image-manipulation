declare module 'lucide-react' {
  import type { ComponentType, SVGProps } from 'react'

  export interface LucideProps extends SVGProps<SVGSVGElement> {
    size?: string | number
    strokeWidth?: string | number
    absoluteStrokeWidth?: boolean
  }

  export type LucideIcon = ComponentType<LucideProps>

  export const AlignCenter: LucideIcon
  export const AlignLeft: LucideIcon
  export const AlignRight: LucideIcon
  export const ArrowLeftRight: LucideIcon
  export const Bold: LucideIcon
  export const Brush: LucideIcon
  export const Check: LucideIcon
  export const ChevronDown: LucideIcon
  export const ChevronLeft: LucideIcon
  export const ChevronRight: LucideIcon
  export const ChevronUp: LucideIcon
  export const Circle: LucideIcon
  export const Crop: LucideIcon
  export const Diamond: LucideIcon
  export const Download: LucideIcon
  export const Eraser: LucideIcon
  export const Eye: LucideIcon
  export const Film: LucideIcon
  export const FlaskConical: LucideIcon
  export const FlipHorizontal2: LucideIcon
  export const FlipVertical2: LucideIcon
  export const Focus: LucideIcon
  export const Frame: LucideIcon
  export const Grid3x3: LucideIcon
  export const Heart: LucideIcon
  export const Hexagon: LucideIcon
  export const Image: LucideIcon
  export const Italic: LucideIcon
  export const Lock: LucideIcon
  export const Maximize2: LucideIcon
  export const Minus: LucideIcon
  export const Monitor: LucideIcon
  export const Moon: LucideIcon
  export const Paintbrush: LucideIcon
  export const Palette: LucideIcon
  export const Pentagon: LucideIcon
  export const Plus: LucideIcon
  export const RectangleHorizontal: LucideIcon
  export const Redo2: LucideIcon
  export const RotateCcw: LucideIcon
  export const RotateCw: LucideIcon
  export const Shapes: LucideIcon
  export const SlidersHorizontal: LucideIcon
  export const Smartphone: LucideIcon
  export const Square: LucideIcon
  export const SquareDashed: LucideIcon
  export const SquareSquare: LucideIcon
  export const Star: LucideIcon
  export const Sun: LucideIcon
  export const Trash2: LucideIcon
  export const Triangle: LucideIcon
  export const Type: LucideIcon
  export const Underline: LucideIcon
  export const Undo2: LucideIcon
  export const Unlock: LucideIcon
  export const Upload: LucideIcon
  export const X: LucideIcon
  export const ZoomIn: LucideIcon
  export const ZoomOut: LucideIcon
}
