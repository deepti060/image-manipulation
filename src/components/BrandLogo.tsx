'use client'

import { useId } from 'react'

type BrandLogoProps = {
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const SIZE_CLASSES = {
  sm: 'h-7 w-7',
  md: 'h-9 w-9',
  lg: 'h-11 w-11',
}

export function BrandLogo({ size = 'md', className = '' }: BrandLogoProps) {
  const gradId = useId()

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${SIZE_CLASSES[size]} ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 40 40" fill="none" className="h-full w-full drop-shadow-xs">
        <defs>
          <linearGradient id={gradId} x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#14b8a6" />
            <stop offset="55%" stopColor="#0d9488" />
            <stop offset="100%" stopColor="#0f766e" />
          </linearGradient>
        </defs>

        {/* Squircle Brand Tile */}
        <rect x="2" y="2" width="36" height="36" rx="10" fill={`url(#${gradId})`} />

        {/* Viewfinder Corner Brackets */}
        <path
          d="M9.5 14.5V11a1.5 1.5 0 0 1 1.5-1.5h3.5M25.5 9.5H29a1.5 1.5 0 0 1 1.5 1.5v3.5M30.5 25.5V29a1.5 1.5 0 0 1-1.5 1.5h-3.5M14.5 30.5H11A1.5 1.5 0 0 1 9.5 29v-3.5"
          stroke="#ffffff"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Inner Framed Horizon & Sun */}
        <rect
          x="13"
          y="13"
          width="14"
          height="14"
          rx="3"
          fill="#ffffff"
          fillOpacity="0.16"
          stroke="#ffffff"
          strokeOpacity="0.55"
          strokeWidth="1.2"
        />
        <circle cx="17.2" cy="17.2" r="1.7" fill="#fde047" />
        <path
          d="M14.2 25.2l4.2-4.4a1 1 0 0 1 1.45.02l2.15 2.25 1.6-1.55a1 1 0 0 1 1.4.02l1.8 1.9V25.5a1.5 1.5 0 0 1-1.5 1.5h-9.6a1.5 1.5 0 0 1-1.5-1.8Z"
          fill="#ffffff"
        />
      </svg>
    </span>
  )
}
