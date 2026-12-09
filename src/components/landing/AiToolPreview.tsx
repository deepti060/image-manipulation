'use client'

import { FileText, Sparkles } from 'lucide-react'
import type { AiToolItem } from '@/lib/aiToolsCatalog'

export function AiToolPreview({ kind }: { kind: AiToolItem['previewKind'] }) {
  switch (kind) {
    case 'multi-face-swap':
      return (
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-teal-50 to-slate-100 dark:from-slate-800 dark:to-slate-900">
          <div className="grid h-full w-full grid-cols-3 gap-0.5">
            <img
              src="/images/portrait-woman.jpg"
              alt="Face 1"
              className="h-full w-full object-cover"
            />
            <img
              src="/images/portrait-man.jpg"
              alt="Face 2"
              className="h-full w-full object-cover"
            />
            <img
              src="/images/portrait-woman.jpg"
              alt="Face 3"
              className="h-full w-full object-cover hue-rotate-15"
            />
          </div>
          <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-teal-600/90 px-2 py-0.5 text-[9px] font-bold text-white shadow-xs">
            2+ Faces
          </span>
        </div>
      )

    case 'single-face-swap':
      return (
        <div className="relative grid h-full w-full grid-cols-2 overflow-hidden bg-slate-100 dark:bg-slate-800">
          <img
            src="/images/portrait-woman.jpg"
            alt="Original face"
            className="h-full w-full object-cover"
          />
          <img
            src="/images/portrait-man.jpg"
            alt="Swapped face"
            className="h-full w-full object-cover"
          />
          <span className="absolute left-1/2 top-1/2 flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[10px] font-bold text-teal-600 shadow">
            &harr;
          </span>
        </div>
      )

    case 'gif-face-swap':
      return (
        <div className="relative h-full w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
          <img
            src="/images/portrait-woman.jpg"
            alt="GIF Face Swap"
            className="h-full w-full object-cover"
          />
          <span className="absolute right-1.5 top-1.5 rounded-md bg-sky-500 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide text-white shadow">
            GIF
          </span>
        </div>
      )

    case 'pencil-sketch':
      return (
        <div className="relative h-full w-full overflow-hidden bg-slate-50 dark:bg-slate-800">
          <img
            src="/images/portrait-woman.jpg"
            alt="Pencil Sketch"
            className="h-full w-full object-cover brightness-125 contrast-200 grayscale"
          />
          <div className="pointer-events-none absolute inset-0 bg-white/15 mix-blend-screen" />
        </div>
      )

    case 'cartoon':
      return (
        <div className="relative h-full w-full overflow-hidden bg-emerald-50 dark:bg-slate-800">
          <img
            src="/images/portrait-woman.jpg"
            alt="Cartoon style"
            className="h-full w-full object-cover contrast-125 saturate-200"
          />
          <span className="absolute bottom-1.5 right-1.5 rounded-md bg-amber-400 px-1.5 py-0.5 text-[9px] font-bold text-slate-900 shadow-xs">
            Toon
          </span>
        </div>
      )

    case 'bg-blur':
      return (
        <div className="relative h-full w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
          <img
            src="/images/sample-landscape.jpg"
            alt="Blurred background"
            className="h-full w-full scale-105 object-cover blur-[2.5px]"
          />
          <img
            src="/images/portrait-woman.jpg"
            alt="Sharp foreground"
            className="absolute bottom-0 left-1/2 h-[88%] w-[62%] -translate-x-1/2 rounded-t-full object-cover shadow-md ring-2 ring-white/80"
          />
        </div>
      )

    case 'face-blur':
      return (
        <div className="relative h-full w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
          <img
            src="/images/portrait-woman.jpg"
            alt="Blurred face"
            className="h-full w-full scale-105 object-cover blur-[5px]"
          />
        </div>
      )

    case 'face-unblur':
      return (
        <div className="relative h-full w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
          <img
            src="/images/portrait-woman.jpg"
            alt="Unblurred sharp portrait"
            className="h-full w-full object-cover contrast-110 saturate-110"
          />
          <span className="absolute bottom-1.5 right-1.5 flex items-center gap-0.5 rounded-md bg-teal-600/90 px-1.5 py-0.5 text-[9px] font-bold text-white shadow-xs">
            <Sparkles className="h-2.5 w-2.5" /> HD
          </span>
        </div>
      )

    case 'remove-bg':
      return (
        <div
          className="relative flex h-full w-full items-center justify-center overflow-hidden"
          style={{
            backgroundImage:
              'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
            backgroundSize: '14px 14px',
            backgroundPosition: '0 0, 0 7px, 7px -7px, -7px 0px',
          }}
        >
          <img
            src="/images/portrait-woman.jpg"
            alt="Cutout portrait"
            className="h-[92%] w-[68%] rounded-t-full object-cover shadow-sm ring-2 ring-teal-500/40"
          />
        </div>
      )

    case 'change-bg':
      return (
        <div className="relative h-full w-full overflow-hidden">
          <img
            src="/images/sample-landscape.jpg"
            alt="New scenic background"
            className="h-full w-full object-cover"
          />
        </div>
      )

    case 'bw-to-color':
      return (
        <div className="relative grid h-full w-full grid-cols-2 overflow-hidden">
          <img
            src="/images/portrait-man.jpg"
            alt="Black and white"
            className="h-full w-full object-cover grayscale"
          />
          <img
            src="/images/portrait-man.jpg"
            alt="Colorized"
            className="h-full w-full object-cover saturate-150"
          />
          <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-white shadow" />
        </div>
      )

    case 'text-remover':
      return (
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-blue-50 to-teal-50 dark:from-slate-800 dark:to-slate-900">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md">
            <FileText className="h-6 w-6" />
          </div>
          <span className="absolute bottom-2 right-2 rounded-full bg-teal-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
            Clean
          </span>
        </div>
      )
  }
}
