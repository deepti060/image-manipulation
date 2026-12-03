import Link from 'next/link'
import { LandingUpload } from '@/components/LandingUpload'
import { ThemeToggle } from '@/components/ThemeToggle'

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6 dark:border-slate-800 dark:bg-slate-900 sm:px-10">
        <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
          Image Editor
        </span>
        <div className="flex items-center gap-3">
          <Link
            href="/editor"
            className="inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            Open Image Editor
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="flex flex-1 items-center px-6 py-16 sm:px-10">
        <div className="mx-auto w-full max-w-2xl">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-indigo-600 dark:text-indigo-400">
            Browser Image Editor
          </p>
          <h1 className="text-4xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-5xl">
            Edit images quickly, right in your browser.
          </h1>
          <p className="mt-4 max-w-xl text-base text-slate-600 dark:text-slate-400">
            Upload an image to crop with custom shapes, fine-tune adjustments and filters, add
            styled text or shapes, and export directly from your browser.
          </p>
          <LandingUpload />
        </div>
      </main>
    </div>
  )
}
