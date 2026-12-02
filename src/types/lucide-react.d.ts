declare module 'lucide-react' {
  import type { ComponentType, SVGProps } from 'react'

  export interface LucideProps extends SVGProps<SVGSVGElement> {
    size?: string | number
    strokeWidth?: string | number
    absoluteStrokeWidth?: boolean
  }

  export type LucideIcon = ComponentType<LucideProps>

  export const Download: LucideIcon
  export const FlipHorizontal2: LucideIcon
  export const FlipVertical2: LucideIcon
  export const Image: LucideIcon
  export const Moon: LucideIcon
  export const Plus: LucideIcon
  export const Redo2: LucideIcon
  export const RotateCcw: LucideIcon
  export const RotateCw: LucideIcon
  export const Shapes: LucideIcon
  export const Sun: LucideIcon
  export const Trash2: LucideIcon
  export const Type: LucideIcon
  export const Undo2: LucideIcon
  export const Upload: LucideIcon
}
