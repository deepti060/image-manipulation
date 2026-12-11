'use client'

import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crop,
  Download,
  FlaskConical,
  Frame,
  Gem,
  Infinity as InfinityIcon,
  LogOut,
  Menu,
  Shapes,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Type,
  Upload,
  Wand2,
  X,
  Zap,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { BrandLogo } from '@/components/BrandLogo'
import { ThemeToggle } from '@/components/ThemeToggle'
import {
  AI_TOOLS,
  EDITOR_TOOL_LINKS,
  type AiToolCategory,
  type AiToolItem,
} from '@/lib/aiToolsCatalog'
import { useAuthStore } from '@/store/authStore'
import type { EditorTab } from '@/types/editor'
import { AiToolPreview } from './AiToolPreview'
import { ToolActionModal } from './ToolActionModal'

const CATEGORY_TABS: Array<{ id: 'all' | AiToolCategory; label: string }> = [
  { id: 'all', label: 'All 12 Tools' },
  { id: 'face', label: 'Face Swap' },
  { id: 'art', label: 'Art & Style' },
  { id: 'enhance', label: 'Enhance' },
  { id: 'background', label: 'Background' },
  { id: 'utility', label: 'Utility' },
]

const TESTIMONIALS = [
  {
    quote: '“Amazing tool! The face swap feature is so easy and fun to use!”',
    name: 'Priya Sharma',
    avatar: '/images/portrait-woman.jpg',
  },
  {
    quote: '“Best online photo & crop studio. Super fast and high quality!”',
    name: 'Rahul Verma',
    avatar: '/images/portrait-man.jpg',
  },
  {
    quote: '“Finally, a tool that does everything — from background removal to cartoons!”',
    name: 'Neha Kapoor',
    avatar: '/images/portrait-woman.jpg',
  },
]

function getStudioTabIcon(tab: EditorTab) {
  switch (tab) {
    case 'crop':
      return Crop
    case 'adjust':
      return SlidersHorizontal
    case 'filters':
      return FlaskConical
    case 'frames':
      return Frame
    case 'text':
      return Type
    case 'shapes':
      return Shapes
  }
}

export function LandingPage() {
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const signOut = useAuthStore((s) => s.signOut)

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [navigatingToStudio, setNavigatingToStudio] = useState(false)
  const [mobileMenuView, setMobileMenuView] = useState<
    'root' | 'studio' | 'ai' | 'face' | 'enhance'
  >('root')
  const [activeCategory, setActiveCategory] = useState<'all' | AiToolCategory>('all')
  const [selectedTool, setSelectedTool] = useState<AiToolItem | null>(null)
  const [demoOpen, setDemoOpen] = useState(false)
  const [openDropdown, setOpenDropdown] = useState<'ai' | 'editor' | 'user' | null>(null)
  const headerRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    router.prefetch('/editor')
  }, [router])

  useEffect(() => {
    if (!openDropdown) return
    const onPointerDown = (e: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenDropdown(null)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenDropdown(null)
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [openDropdown])

  const visibleTools =
    activeCategory === 'all'
      ? AI_TOOLS
      : AI_TOOLS.filter((tool) => tool.category === activeCategory)

  const scrollToSection = (id: string) => {
    setOpenDropdown(null)
    setMobileSidebarOpen(false)
    setMobileMenuView('root')
    const el = document.getElementById(id)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const toggleMobileMenu = () => {
    setOpenDropdown(null)
    setMobileSidebarOpen((prev) => {
      if (prev) setMobileMenuView('root')
      return !prev
    })
  }

  const closeMobileMenu = () => {
    setMobileSidebarOpen(false)
    setMobileMenuView('root')
  }

  const userInitial = (user?.name?.trim()[0] || 'D').toUpperCase()

  return (
    <div className="min-h-dvh overflow-x-hidden bg-white text-slate-900 dark:bg-[#0b0e14] dark:text-slate-100">
      {/* 1. Sticky Top Header & Navigation */}
      <header
        ref={headerRef}
        className="sticky top-0 z-40 border-b border-teal-100/80 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-[#10141d]/95"
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
          {/* Left: Mobile Menu + Brand Logo */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={toggleMobileMenu}
              aria-expanded={mobileSidebarOpen}
              aria-label={mobileSidebarOpen ? 'Close tools menu' : 'Open tools menu'}
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-teal-50 hover:text-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 sm:h-9 sm:w-9 md:hidden"
            >
              {mobileSidebarOpen ? (
                <X className="h-4 w-4 sm:h-5 sm:w-5" />
              ) : (
                <Menu className="h-4 w-4 sm:h-5 sm:w-5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => scrollToSection('hero')}
              className="flex min-w-0 cursor-pointer items-center gap-2 text-left sm:gap-2.5"
            >
              <BrandLogo size="sm" className="sm:h-9 sm:w-9" />
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-xs font-extrabold tracking-tight text-slate-900 dark:text-white min-[375px]:text-sm sm:text-base">
                  PIXORA
                </span>
                <span className="hidden text-[10px] font-medium text-slate-500 dark:text-slate-400 sm:block">
                  Edit &bull; Enhance &bull; Transform
                </span>
              </span>
            </button>
          </div>

          {/* Center Nav Links */}
          <nav className="relative hidden items-center gap-0.5 md:flex lg:gap-1.5">
            <button
              type="button"
              onClick={() => scrollToSection('hero')}
              className="cursor-pointer rounded-lg px-2.5 py-2 text-xs font-bold text-teal-600 transition hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-500/10 lg:px-3 lg:text-sm"
            >
              Home
            </button>

            {/* AI Tools Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenDropdown((d) => (d === 'ai' ? null : 'ai'))}
                className="flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-teal-600 dark:text-slate-200 dark:hover:bg-slate-800 lg:px-3 lg:text-sm"
              >
                <span>AI Tools</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {openDropdown === 'ai' && (
                <div className="absolute left-0 top-full mt-2 grid w-[min(440px,90vw)] grid-cols-2 gap-1 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  {AI_TOOLS.map((tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => {
                        setOpenDropdown(null)
                        setSelectedTool(tool)
                      }}
                      className="cursor-pointer rounded-xl px-3 py-2 text-left transition hover:bg-teal-50 dark:hover:bg-teal-500/15"
                    >
                      <span className="block text-xs font-bold text-slate-900 dark:text-white">
                        {tool.title}
                      </span>
                      <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {tool.description}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Studio Editor Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenDropdown((d) => (d === 'editor' ? null : 'editor'))}
                className="flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-teal-600 dark:text-slate-200 dark:hover:bg-slate-800 lg:px-3 lg:text-sm"
              >
                <span>Photo Studio</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {openDropdown === 'editor' && (
                <div className="absolute left-0 top-full mt-2 w-64 space-y-1 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  {EDITOR_TOOL_LINKS.map((item) => (
                    <Link
                      key={item.id}
                      href={`/editor?tab=${item.id}`}
                      onClick={() => setOpenDropdown(null)}
                      className="block rounded-xl px-3 py-2 transition hover:bg-teal-50 dark:hover:bg-teal-500/15"
                    >
                      <span className="block text-xs font-bold text-slate-900 dark:text-white">
                        {item.title}
                      </span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        {item.description}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => scrollToSection('ai-tools')}
              className="cursor-pointer rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-teal-600 dark:text-slate-200 dark:hover:bg-slate-800 lg:px-3 lg:text-sm"
            >
              Templates
            </button>

            <button
              type="button"
              onClick={() => scrollToSection('why-choose-us')}
              className="cursor-pointer rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-teal-600 dark:text-slate-200 dark:hover:bg-slate-800 lg:px-3 lg:text-sm"
            >
              Features
            </button>
          </nav>

          {/* Right Actions: Theme Toggle, Editor Link, Account Pill */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <ThemeToggle />

            <Link
              href="/editor"
              className="hidden items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs font-bold text-teal-700 transition hover:bg-teal-100 dark:border-teal-500/30 dark:bg-teal-500/10 dark:text-teal-300 sm:inline-flex md:hidden lg:inline-flex"
            >
              <span>Open Studio</span>
            </Link>

            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenDropdown((d) => (d === 'user' ? null : 'user'))}
                  className="flex cursor-pointer items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50/70 py-1 pl-1 pr-2 text-xs font-bold text-slate-800 transition hover:bg-teal-100/80 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 sm:gap-2 sm:pr-2.5"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-600 text-xs font-bold text-white">
                    {userInitial}
                  </span>
                  <span className="max-w-[56px] truncate min-[375px]:max-w-[78px] sm:max-w-[110px]">
                    {user.name}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                </button>

                {openDropdown === 'user' && (
                  <div className="absolute right-0 top-full mt-2 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                    <div className="border-b border-slate-100 px-3 py-2 dark:border-slate-800">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {user.name}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {user.email}
                      </p>
                    </div>
                    <Link
                      href="/editor"
                      onClick={() => setOpenDropdown(null)}
                      className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Crop className="h-3.5 w-3.5 text-teal-600" />
                      <span>Launch PIXORA Studio</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenDropdown(null)
                        signOut()
                      }}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/login"
                className="inline-flex h-9 items-center rounded-xl bg-teal-600 px-3.5 text-xs font-bold text-white shadow-sm transition hover:bg-teal-700 sm:px-4"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Fotor-Style Clean Menu Panel */}
      {mobileSidebarOpen && (
        <div
          role="dialog"
          aria-label="Mobile navigation menu"
          className="fixed inset-x-0 bottom-0 top-16 z-40 overflow-y-auto border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-[#10141d] md:hidden"
        >
          {mobileMenuView === 'root' ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              <button
                type="button"
                onClick={() => setMobileMenuView('studio')}
                className="flex w-full cursor-pointer items-center justify-between px-5 py-4 text-left text-sm font-semibold text-slate-800 transition hover:bg-teal-50/60 hover:text-teal-700 dark:text-slate-100 dark:hover:bg-teal-500/10 dark:hover:text-teal-300"
              >
                <span>Photo Studio</span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => setMobileMenuView('ai')}
                className="flex w-full cursor-pointer items-center justify-between px-5 py-4 text-left text-sm font-semibold text-slate-800 transition hover:bg-teal-50/60 hover:text-teal-700 dark:text-slate-100 dark:hover:bg-teal-500/10 dark:hover:text-teal-300"
              >
                <span className="flex items-center gap-2">
                  <span>All AI Tools</span>
                  <span className="rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-bold text-white">
                    {AI_TOOLS.length}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => setMobileMenuView('face')}
                className="flex w-full cursor-pointer items-center justify-between px-5 py-4 text-left text-sm font-semibold text-slate-800 transition hover:bg-teal-50/60 hover:text-teal-700 dark:text-slate-100 dark:hover:bg-teal-500/10 dark:hover:text-teal-300"
              >
                <span>AI Face &amp; Style</span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => setMobileMenuView('enhance')}
                className="flex w-full cursor-pointer items-center justify-between px-5 py-4 text-left text-sm font-semibold text-slate-800 transition hover:bg-teal-50/60 hover:text-teal-700 dark:text-slate-100 dark:hover:bg-teal-500/10 dark:hover:text-teal-300"
              >
                <span>Enhance &amp; Background</span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('ai-tools')}
                className="flex w-full cursor-pointer items-center justify-between px-5 py-4 text-left text-sm font-semibold text-slate-800 transition hover:bg-teal-50/60 hover:text-teal-700 dark:text-slate-100 dark:hover:bg-teal-500/10 dark:hover:text-teal-300"
              >
                <span>Templates</span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('how-it-works')}
                className="flex w-full cursor-pointer items-center justify-between px-5 py-4 text-left text-sm font-semibold text-slate-800 transition hover:bg-teal-50/60 hover:text-teal-700 dark:text-slate-100 dark:hover:bg-teal-500/10 dark:hover:text-teal-300"
              >
                <span>How It Works</span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('why-choose-us')}
                className="flex w-full cursor-pointer items-center justify-between px-5 py-4 text-left text-sm font-semibold text-slate-800 transition hover:bg-teal-50/60 hover:text-teal-700 dark:text-slate-100 dark:hover:bg-teal-500/10 dark:hover:text-teal-300"
              >
                <span className="flex items-center gap-2">
                  <span>Features</span>
                  <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-extrabold text-teal-700 dark:bg-teal-500/20 dark:text-teal-300">
                    FREE
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>

              <div className="p-4">
                <Link
                  href="/editor"
                  prefetch
                  onClick={() => setNavigatingToStudio(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-teal-700"
                >
                  <span>{navigatingToStudio ? 'Opening PIXORA Studio...' : 'Open PIXORA Studio'}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          ) : (
            <div>
              <div className="sticky top-0 flex items-center justify-between border-b border-slate-100 bg-slate-50/95 px-4 py-3 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/95">
                <button
                  type="button"
                  onClick={() => setMobileMenuView('root')}
                  className="flex cursor-pointer items-center gap-1.5 text-xs font-bold text-teal-600 dark:text-teal-400"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Back</span>
                </button>
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  {mobileMenuView === 'studio'
                    ? 'Photo Studio'
                    : mobileMenuView === 'face'
                      ? 'AI Face & Style'
                      : mobileMenuView === 'enhance'
                        ? 'Enhance & Background'
                        : 'All AI Tools'}
                </span>
                <span className="w-10" />
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {mobileMenuView === 'studio'
                  ? EDITOR_TOOL_LINKS.map((item) => (
                      <Link
                        key={item.id}
                        href={`/editor?tab=${item.id}`}
                        prefetch
                        className="flex items-center justify-between px-5 py-3.5 transition hover:bg-teal-50/60 dark:hover:bg-teal-500/10"
                      >
                        <div className="min-w-0 pr-3">
                          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                            {item.title}
                          </p>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {item.description}
                          </p>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                      </Link>
                    ))
                  : AI_TOOLS.filter((tool) => {
                      if (mobileMenuView === 'face') {
                        return tool.category === 'face' || tool.category === 'art'
                      }
                      if (mobileMenuView === 'enhance') {
                        return (
                          tool.category === 'enhance' ||
                          tool.category === 'background' ||
                          tool.category === 'utility'
                        )
                      }
                      return true
                    }).map((tool) => (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => {
                          closeMobileMenu()
                          setSelectedTool(tool)
                        }}
                        className="flex w-full cursor-pointer items-center justify-between px-5 py-3.5 text-left transition hover:bg-teal-50/60 dark:hover:bg-teal-500/10"
                      >
                        <div className="min-w-0 pr-3">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                              {tool.title}
                            </span>
                            {tool.badge && (
                              <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-700 dark:bg-teal-500/20 dark:text-teal-300">
                                {tool.badge}
                              </span>
                            )}
                          </div>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {tool.description}
                          </p>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                      </button>
                    ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Full-Width Main Content (no awkward side rail gaps on desktop) */}
      <main className="min-w-0 flex-1">
          {/* 2. Hero Section */}
          <section
            id="hero"
            className="relative overflow-hidden bg-gradient-to-br from-[#e4faf5] via-[#f1fcf9] to-white px-4 pb-12 pt-8 dark:from-[#0b1919] dark:via-[#0d141c] dark:to-[#0b0e14] sm:px-8 sm:pt-12 lg:px-10 lg:pb-16"
          >
            {/* Soft decorative mint glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 right-0 h-96 w-96 rounded-full bg-teal-300/25 blur-3xl dark:bg-teal-500/10"
            />

            <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-12 lg:gap-8">
              {/* Hero Text Column */}
              <div className="relative z-10 lg:col-span-6">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-white/95 px-3.5 py-1.5 text-xs font-bold text-teal-700 shadow-xs dark:border-teal-500/30 dark:bg-teal-950/60 dark:text-teal-300">
                  <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                  Powerful AI Tools
                </span>

                <h1 className="mt-4 text-3xl font-extrabold leading-[1.12] tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-5xl">
                  AI Image Editing Tools for{' '}
                  <span className="relative inline-block text-teal-600 dark:text-teal-400">
                    Everyone
                    <svg
                      viewBox="0 0 210 16"
                      fill="none"
                      aria-hidden="true"
                      className="absolute -bottom-2 left-0 w-full"
                    >
                      <path
                        d="M3 12C56 3 142 2 207 9"
                        stroke="#FACC15"
                        strokeWidth="5"
                        strokeLinecap="round"
                      />
                    </svg>
                  </span>
                </h1>

                <p className="mt-5 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
                  Edit, enhance and transform your images with our advanced AI tools. Swap faces,
                  remove backgrounds, convert to cartoon and much more — all in one place!
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => scrollToSection('ai-tools')}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-bold text-white shadow-md shadow-teal-600/20 transition hover:bg-teal-700"
                  >
                    <span>Explore All Tools</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>

                  {/* <button
                    type="button"
                    onClick={() => setDemoOpen(true)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-800 shadow-xs transition hover:border-teal-300 hover:bg-teal-50/50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                  >
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal-100 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300">
                      <Play className="h-3 w-3 fill-current" />
                    </span>
                    <span>Watch Demo</span>
                  </button> */}
                </div>

                {/* Trusted Users Strip */}
                <div className="mt-7 flex items-center gap-3">
                  <div className="flex -space-x-2.5">
                    {[
                      '/images/portrait-woman.jpg',
                      '/images/portrait-man.jpg',
                      '/images/hero-model.jpg',
                      '/images/portrait-man.jpg',
                    ].map((src, idx) => (
                      <img
                        key={idx}
                        src={src}
                        alt="Happy creator"
                        className="h-8 w-8 rounded-full border-2 border-white object-cover shadow-xs dark:border-slate-900"
                      />
                    ))}
                  </div>
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Trusted by <span className="font-extrabold text-slate-900 dark:text-white">1M+</span>{' '}
                    Happy Users
                  </p>
                </div>
              </div>

              {/* Hero Visual Preview Column */}
              <div className="relative mx-auto w-full max-w-lg lg:col-span-6">
                <div className="relative overflow-hidden rounded-[2rem] border border-teal-100/90 bg-gradient-to-b from-[#d8f6ef] to-[#effcf9] p-4 shadow-xl shadow-teal-950/5 dark:border-slate-800 dark:from-teal-950/40 dark:to-slate-900 sm:p-6">
                  <div className="relative mx-auto aspect-[4/3.6] w-full overflow-hidden rounded-3xl">
                    <img
                      src="/images/hero-model.jpg"
                      alt="AI Image Editing Preview"
                      className="h-full w-full object-cover object-top"
                    />
                  </div>

                  {/* Floating Preview Cards (Responsive overlay on sm+, clean grid below on xs) */}
                  <div className="mt-3 grid grid-cols-2 gap-2.5 sm:mt-0">
                    <button
                      type="button"
                      onClick={() => setSelectedTool(AI_TOOLS[1])}
                      className="z-10 cursor-pointer rounded-2xl border border-white/90 bg-white/95 p-2 shadow-lg transition hover:-translate-y-0.5 dark:border-slate-700 dark:bg-slate-900/95 sm:absolute sm:left-3 sm:top-4 sm:w-32"
                    >
                      <div className="grid h-12 grid-cols-2 gap-1 overflow-hidden rounded-xl">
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
                      </div>
                      <p className="mt-1 text-center text-[11px] font-bold text-slate-800 dark:text-slate-100">
                        Face Swap
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedTool(AI_TOOLS[4])}
                      className="z-10 cursor-pointer rounded-2xl border border-white/90 bg-white/95 p-2 shadow-lg transition hover:-translate-y-0.5 dark:border-slate-700 dark:bg-slate-900/95 sm:absolute sm:right-3 sm:top-5 sm:w-28"
                    >
                      <img
                        src="/images/portrait-woman.jpg"
                        alt="Cartoon preview"
                        className="h-14 w-full rounded-xl object-cover contrast-125 saturate-200"
                      />
                      <p className="mt-1 text-center text-[11px] font-bold text-slate-800 dark:text-slate-100">
                        Cartoon
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedTool(AI_TOOLS[9])}
                      className="z-10 cursor-pointer rounded-2xl border border-white/90 bg-white/95 p-2 shadow-lg transition hover:-translate-y-0.5 dark:border-slate-700 dark:bg-slate-900/95 sm:absolute sm:bottom-4 sm:left-3 sm:w-36"
                    >
                      <img
                        src="/images/sample-landscape.jpg"
                        alt="Change Background"
                        className="h-14 w-full rounded-xl object-cover"
                      />
                      <p className="mt-1 text-center text-[11px] font-bold text-slate-800 dark:text-slate-100">
                        Change Background
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedTool(AI_TOOLS[3])}
                      className="z-10 cursor-pointer rounded-2xl border border-white/90 bg-white/95 p-2 shadow-lg transition hover:-translate-y-0.5 dark:border-slate-700 dark:bg-slate-900/95 sm:absolute sm:bottom-4 sm:right-3 sm:w-28"
                    >
                      <img
                        src="/images/portrait-woman.jpg"
                        alt="Pencil Sketch preview"
                        className="h-14 w-full rounded-xl object-cover brightness-125 contrast-200 grayscale"
                      />
                      <p className="mt-1 text-center text-[11px] font-bold text-slate-800 dark:text-slate-100">
                        Pencil Sketch
                      </p>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 2.5 Quick Crop & Studio Tools Strip */}
          <section className="border-y border-teal-100/80 bg-white px-4 py-6 dark:border-slate-800/80 dark:bg-[#0e121a] sm:px-8 lg:px-10">
            <div className="mx-auto max-w-7xl">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-teal-500" />
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    PIXORA Studio Tools
                  </h2>
                </div>
                <Link
                  href="/editor"
                  className="inline-flex items-center gap-1 text-xs font-bold text-teal-600 transition hover:text-teal-700 dark:text-teal-400"
                >
                  <span>Open Full Studio</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6 lg:gap-3">
                {EDITOR_TOOL_LINKS.map((item) => {
                  const Icon = getStudioTabIcon(item.id)
                  return (
                    <Link
                      key={item.id}
                      href={`/editor?tab=${item.id}`}
                      className="group flex items-center gap-3 rounded-2xl border border-slate-200/85 bg-slate-50/60 p-3 transition hover:-translate-y-0.5 hover:border-teal-400 hover:bg-white hover:shadow-sm dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-teal-500/50 dark:hover:bg-slate-900"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600 transition group-hover:bg-teal-600 group-hover:text-white dark:bg-teal-500/15 dark:text-teal-400">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-bold text-slate-900 dark:text-white">
                          {item.title}
                        </span>
                        <span className="block truncate text-[10px] text-slate-500 dark:text-slate-400">
                          {item.description}
                        </span>
                      </span>
                    </Link>
                  )
                })}
              </div>
            </div>
          </section>

          {/* 3. AI Tools Gallery (All 12 AI Tools) */}
          <section id="ai-tools" className="px-4 py-12 sm:px-8 lg:px-10 lg:py-16">
            <div className="mx-auto max-w-7xl">
              <div className="text-center">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                  <span className="h-px w-6 bg-teal-300 dark:bg-teal-700" />
                  <span>Our AI Tools</span>
                  <span className="h-px w-6 bg-teal-300 dark:bg-teal-700" />
                </div>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                  Everything You Need for{' '}
                  <span className="text-teal-600 dark:text-teal-400">Image Editing</span>
                </h2>
                <p className="mx-auto mt-2 max-w-2xl text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                  A complete suite of AI-powered tools to edit and enhance your photos effortlessly.
                </p>

                {/* Category Filter Tabs */}
                <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                  {CATEGORY_TABS.map((tab) => {
                    const active = activeCategory === tab.id
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveCategory(tab.id)}
                        className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                          active
                            ? 'bg-teal-600 text-white shadow-xs'
                            : 'border border-slate-200 bg-white text-slate-600 hover:border-teal-300 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                        }`}
                      >
                        {tab.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* 12 AI Tools Responsive Grid */}
              <div className="mt-8 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3.5 md:gap-4 lg:grid-cols-4 xl:grid-cols-6">
                {visibleTools.map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => setSelectedTool(tool)}
                    className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-2.5 text-left shadow-xs transition hover:-translate-y-1 hover:border-teal-400 hover:shadow-md dark:border-slate-800 dark:bg-[#131822] dark:hover:border-teal-500/60"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-slate-100 dark:border-slate-800">
                      <AiToolPreview kind={tool.previewKind} />
                      {tool.badge && (
                        <span className="absolute left-1.5 top-1.5 rounded-md bg-slate-900/75 px-1.5 py-0.5 text-[9px] font-bold text-white backdrop-blur-xs">
                          {tool.badge}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-2.5 text-center text-xs font-extrabold leading-snug text-slate-900 transition group-hover:text-teal-600 dark:text-white dark:group-hover:text-teal-400">
                      {tool.title}
                    </h3>
                    <p className="mt-1 text-center text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                      {tool.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* 4. How It Works */}
          <section
            id="how-it-works"
            className="relative overflow-hidden bg-gradient-to-br from-[#e7fbf7] via-[#f4fdfb] to-[#e9fbf6] px-4 py-12 dark:from-[#0c1b1b] dark:via-[#0f161f] dark:to-[#0c1a19] sm:px-8 lg:px-10 lg:py-16"
          >
            <div className="mx-auto max-w-7xl">
              <div className="grid items-center gap-8 xl:grid-cols-12">
                {/* Tilted "From this..." card on xl */}
                <div className="hidden xl:col-span-2 xl:flex xl:justify-center">
                  <div className="-rotate-6 rounded-2xl border border-white bg-white p-2 shadow-lg dark:border-slate-800 dark:bg-slate-900">
                    <img
                      src="/images/sample-landscape.jpg"
                      alt="Original photo before editing"
                      className="h-28 w-28 rounded-xl object-cover brightness-95 contrast-75 saturate-50"
                    />
                    <p className="mt-1.5 text-center text-[11px] font-semibold italic text-slate-500">
                      From this...
                    </p>
                  </div>
                </div>

                {/* Steps Center Content */}
                <div className="xl:col-span-8">
                  <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
                    <div>
                      <span className="inline-block rounded-full bg-teal-100 px-3 py-1 text-[11px] font-bold text-teal-700 dark:bg-teal-500/20 dark:text-teal-300">
                        How It Works
                      </span>
                      <h2 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                        Edit Your Images in{' '}
                        <span className="text-teal-600 dark:text-teal-400">3 Simple Steps</span>
                      </h2>
                      <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
                        Get started in seconds and enjoy the power of AI.
                      </p>
                    </div>

                    <Link
                      href="/editor"
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-teal-700"
                    >
                      <span>Start Editing Free</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  {/* 3 Steps Cards */}
                  <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
                    {[
                      {
                        step: '1',
                        title: 'Upload Your Image',
                        desc: 'Choose or drag & drop your photo',
                        Icon: Upload,
                      },
                      {
                        step: '2',
                        title: 'Choose a Tool',
                        desc: 'Select from our powerful AI tools',
                        Icon: Wand2,
                      },
                      {
                        step: '3',
                        title: 'Download Result',
                        desc: 'Save your edited image instantly',
                        Icon: Download,
                      },
                    ].map(({ step, title, desc, Icon }) => (
                      <div
                        key={step}
                        className="relative flex flex-col items-center rounded-2xl border border-white/90 bg-white/90 p-5 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900/90"
                      >
                        <span className="mb-3 flex h-7 w-7 items-center justify-center rounded-full bg-teal-600 text-xs font-extrabold text-white shadow-xs">
                          {step}
                        </span>
                        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400">
                          <Icon className="h-6 w-6" />
                        </span>
                        <h3 className="mt-3 text-sm font-extrabold text-slate-900 dark:text-white">
                          {title}
                        </h3>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{desc}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Tilted "...to this!" card on xl */}
                <div className="hidden xl:col-span-2 xl:flex xl:justify-center">
                  <div className="rotate-6 rounded-2xl border border-white bg-white p-2 shadow-lg dark:border-slate-800 dark:bg-slate-900">
                    <img
                      src="/images/sample-landscape.jpg"
                      alt="Enhanced photo after editing"
                      className="h-28 w-28 rounded-xl object-cover contrast-115 saturate-125"
                    />
                    <p className="mt-1.5 text-center text-[11px] font-bold italic text-teal-600 dark:text-teal-400">
                      ...to this!
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 5. Why Choose Us */}
          <section id="why-choose-us" className="px-4 py-12 sm:px-8 lg:px-10 lg:py-16">
            <div className="mx-auto max-w-7xl">
              <div className="text-center">
                <span className="inline-block rounded-full bg-teal-50 px-3.5 py-1 text-xs font-bold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
                  Why Choose Us
                </span>
                <h2 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                  Your Trusted{' '}
                  <span className="text-teal-600 dark:text-teal-400">AI Image Editing</span>{' '}
                  Partner
                </h2>
              </div>

              <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    Icon: Zap,
                    title: 'Lightning Fast',
                    desc: 'Get results in seconds',
                  },
                  {
                    Icon: ShieldCheck,
                    title: 'Secure & Private',
                    desc: 'Your data stays safe',
                  },
                  {
                    Icon: InfinityIcon,
                    title: 'Unlimited Usage',
                    desc: 'Edit as much as you want',
                  },
                  {
                    Icon: Gem,
                    title: 'High Quality Output',
                    desc: 'Stunning results every time',
                  },
                ].map(({ Icon, title, desc }) => (
                  <div
                    key={title}
                    className="flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs transition hover:border-teal-300 hover:shadow-sm dark:border-slate-800 dark:bg-[#131822]"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 6. Testimonials */}
          <section id="testimonials" className="px-4 pb-12 sm:px-8 lg:px-10 lg:pb-16">
            <div className="mx-auto max-w-7xl rounded-3xl border border-teal-100 bg-gradient-to-br from-[#e9fbf6] to-[#f4fdfb] px-5 py-10 dark:border-slate-800 dark:from-[#0e1d1c] dark:to-[#111722] sm:px-8 sm:py-12">
              <div className="text-center">
                <span className="inline-block rounded-full bg-white px-3.5 py-1 text-xs font-bold text-teal-700 shadow-2xs dark:bg-slate-800 dark:text-teal-300">
                  What Our Users Say
                </span>
                <h2 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                  Loved by Millions Around the World
                </h2>
              </div>

              <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
                {TESTIMONIALS.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-start gap-3.5 rounded-2xl border border-white bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                  >
                    <img
                      src={item.avatar}
                      alt={item.name}
                      className="h-12 w-12 shrink-0 rounded-full object-cover object-top ring-2 ring-teal-100 dark:ring-teal-500/30"
                    />
                    <div className="min-w-0">
                      <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                        {item.quote}
                      </p>
                      <div className="mt-2.5 flex items-center gap-0.5 text-amber-400">
                        {Array.from({ length: 5 }).map((_, idx) => (
                          <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                        ))}
                      </div>
                      <p className="mt-1 text-xs font-bold text-slate-900 dark:text-white">
                        &mdash; {item.name}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 7. Final CTA Banner */}
          <section id="cta-banner" className="px-4 pb-12 sm:px-8 lg:px-10 lg:pb-16">
            <div className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl bg-gradient-to-r from-[#0b5e56] via-[#0d9488] to-[#0f766e] px-6 py-10 text-white shadow-lg shadow-teal-900/10 sm:px-10 sm:py-12">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 right-10 h-64 w-80 rounded-full bg-teal-300/20 blur-3xl"
              />

              <div className="relative z-10 flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
                <div>
                  <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                    Ready to Crop &amp; Transform Your Photos?
                  </h2>
                  <p className="mt-1.5 text-xs text-teal-50/90 sm:text-sm">
                    Try PIXORA today &ndash; crop, retouch, and export in HD for free!
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-6">
                  <Link
                    href="/editor"
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-extrabold text-teal-800 shadow-md transition hover:bg-teal-50"
                  >
                    <span>Start Editing Free</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>

                  <div className="hidden sm:block">
                    <p className="text-base font-bold italic tracking-wide text-white">
                      Crop Smarter. Craft Better.
                    </p>
                    <svg viewBox="0 0 180 12" fill="none" aria-hidden="true" className="mt-0.5 w-44">
                      <path
                        d="M3 8C48 2 124 2 177 7"
                        stroke="#FACC15"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 8. Home Page Footer */}
          <footer className="border-t border-teal-100 bg-gradient-to-b from-[#f5fcf9] to-[#eaf8f4] px-4 pb-8 pt-12 text-slate-600 dark:border-slate-800 dark:from-[#0c1118] dark:to-[#080b10] dark:text-slate-400 sm:px-8 lg:px-10 lg:pt-14">
            <div className="mx-auto max-w-7xl">
              <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-12 lg:gap-10">
                {/* Brand Column */}
                <div className="lg:col-span-4">
                  <button
                    type="button"
                    onClick={() => scrollToSection('hero')}
                    className="flex cursor-pointer items-center gap-2.5 text-left"
                  >
                    <BrandLogo size="md" />
                    <span className="leading-tight">
                      <span className="block text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                        PIXORA
                      </span>
                      <span className="block text-[10px] font-medium text-teal-700 dark:text-teal-400">
                        Edit &bull; Enhance &bull; Transform
                      </span>
                    </span>
                  </button>

                  <p className="mt-3.5 max-w-xs text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
                    Fast browser-based photo cropping, shape cutouts, social sizes, color grading,
                    and AI tools &mdash; completely free with zero watermarks.
                  </p>

                  <div className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-teal-700 dark:text-teal-400">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span>100% Private &bull; Runs locally in your browser</span>
                  </div>
                </div>

                {/* Studio Tools Column */}
                <div className="lg:col-span-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                    Studio Tools
                  </h3>
                  <ul className="mt-3.5 space-y-2.5 text-[13px]">
                    {EDITOR_TOOL_LINKS.map((item) => (
                      <li key={item.id}>
                        <Link
                          href={`/editor?tab=${item.id}`}
                          className="text-slate-600 transition hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-300"
                        >
                          {item.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* AI Photo Tools Column */}
                <div className="lg:col-span-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                    AI Photo Tools
                  </h3>
                  <ul className="mt-3.5 space-y-2.5 text-[13px]">
                    {[
                      AI_TOOLS[0],
                      AI_TOOLS[1],
                      AI_TOOLS[8],
                      AI_TOOLS[9],
                      AI_TOOLS[4],
                      AI_TOOLS[3],
                    ].map((tool) => (
                      <li key={tool.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedTool(tool)}
                          className="cursor-pointer text-left text-slate-600 transition hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-300"
                        >
                          {tool.title}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Explore Column */}
                <div className="lg:col-span-2">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                    Explore
                  </h3>
                  <ul className="mt-3.5 space-y-2.5 text-[13px]">
                    <li>
                      <button
                        type="button"
                        onClick={() => scrollToSection('hero')}
                        className="cursor-pointer text-slate-600 transition hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-300"
                      >
                        Home
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => scrollToSection('ai-tools')}
                        className="cursor-pointer text-slate-600 transition hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-300"
                      >
                        All 12 Tools
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => scrollToSection('how-it-works')}
                        className="cursor-pointer text-slate-600 transition hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-300"
                      >
                        How It Works
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => scrollToSection('why-choose-us')}
                        className="cursor-pointer text-slate-600 transition hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-300"
                      >
                        Why Choose Us
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => scrollToSection('testimonials')}
                        className="cursor-pointer text-slate-600 transition hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-300"
                      >
                        Reviews
                      </button>
                    </li>
                    <li>
                      <Link
                        href="/editor"
                        className="font-semibold text-teal-700 transition hover:underline dark:text-teal-400"
                      >
                        Open Studio &rarr;
                      </Link>
                    </li>
                  </ul>
                </div>
              </div>

              <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-teal-200/70 pt-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400 sm:flex-row sm:text-left">
                <p>&copy; {new Date().getFullYear()} PIXORA. All rights reserved.</p>

                <div className="flex flex-wrap items-center justify-center gap-4">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Supports PNG &bull; JPG &bull; WEBP &bull; GIF
                  </span>
                  <button
                    type="button"
                    onClick={() => scrollToSection('hero')}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-teal-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-teal-700 shadow-2xs transition hover:bg-teal-50 dark:border-slate-700 dark:bg-slate-900 dark:text-teal-300 dark:hover:bg-slate-800"
                  >
                    <span>Back to top</span>
                    <ChevronUp className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </footer>
      </main>

      {/* Interactive Tool Upload / Demo Modal */}
      <ToolActionModal
        tool={selectedTool}
        demoOpen={demoOpen}
        onClose={() => {
          setSelectedTool(null)
          setDemoOpen(false)
        }}
      />
    </div>
  )
}
