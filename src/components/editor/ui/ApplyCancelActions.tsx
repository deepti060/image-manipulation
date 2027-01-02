import { Check, X } from 'lucide-react'
import type { ReactNode } from 'react'

type ApplyCancelActionsProps = {
  onApply: () => void
  onCancel: () => void
  presentation?: 'header' | 'buttons' | 'icons'
  applyDisabled?: boolean
  applyCompleted?: boolean
  cancelLabel?: string
  applyLabel?: string
  cancelText?: string
  applyText?: string
  children?: ReactNode
  className?: string
}

/** Reusable Apply/Cancel controls for panel headers, button rows, and compact toolbars. */
export function ApplyCancelActions({
  onApply,
  onCancel,
  presentation = 'header',
  applyDisabled = false,
  applyCompleted = false,
  cancelLabel = 'Cancel',
  applyLabel = 'Apply',
  cancelText = 'Cancel',
  applyText = 'Apply',
  children,
  className,
}: ApplyCancelActionsProps) {
  if (presentation === 'buttons') {
    return (
      <div className={`grid grid-cols-2 gap-2 ${className ?? ''}`}>
        <button
          type="button"
          disabled={applyDisabled}
          onClick={onApply}
          aria-label={applyLabel}
          className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold shadow-xs transition disabled:cursor-not-allowed disabled:opacity-60 ${applyCompleted ? 'border border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25' : 'bg-teal-600 text-white hover:bg-teal-700'}`}
        >
          {applyText}
        </button>
        <button
          type="button"
          onClick={onCancel}
          aria-label={cancelLabel}
          className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          {cancelText}
        </button>
      </div>
    )
  }

  if (presentation === 'icons') {
    return (
      <div className={`inline-flex items-center gap-1 ${className ?? ''}`}>
        <button
          type="button"
          onClick={onCancel}
          title={cancelLabel}
          aria-label={cancelLabel}
          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          <X className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          disabled={applyDisabled}
          onClick={onApply}
          title={applyLabel}
          aria-label={applyLabel}
          className={`flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-white hover:bg-teal-700 disabled:opacity-60 ${applyCompleted ? 'bg-emerald-600 ring-2 ring-emerald-200 dark:bg-emerald-500 dark:ring-emerald-500/30' : 'bg-teal-600'}`}
        >
          <Check className="h-3.5 w-3.5" />
        </button>
      </div>
    )
  }

  return (
    <div className={`flex items-center justify-between px-0.5 ${className ?? ''}`}>
      <button
        type="button"
        onClick={onCancel}
        aria-label={cancelLabel}
        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        <X className="h-4 w-4" />
      </button>
      {children ?? <span className="sr-only">{applyLabel} or {cancelLabel}</span>}
      <button
        type="button"
        disabled={applyDisabled}
        onClick={onApply}
          title={applyLabel}
        aria-label={applyLabel}
          className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-white transition disabled:opacity-35 ${applyCompleted ? 'bg-emerald-600 ring-2 ring-emerald-200 dark:bg-emerald-500 dark:ring-emerald-500/30' : 'bg-teal-600 hover:bg-teal-700'}`}
      >
        <Check className="h-4 w-4" />
      </button>
    </div>
  )
}
