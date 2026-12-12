import { BrandLogo } from '@/components/BrandLogo'

type SiteLogoProps = {
  tagline?: string
  name: string
  className?: string
}

/** PIXORA brand mark + wordmark used in the Home and Dashboard headers. */
export function SiteLogo({ name, tagline, className = '' }: SiteLogoProps) {
  return (
    <span className={`flex min-w-0 cursor-pointer items-center gap-2.5 text-left ${className}`}>
      <BrandLogo size="md" className="h-9 w-9 sm:h-11 sm:w-11" />
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-base font-extrabold tracking-tight text-ink dark:text-white sm:text-lg">
          {name}
        </span>
        {tagline && (
          <span className="hidden truncate text-[11px] font-medium text-slate-500 dark:text-slate-400 xl:block">
            {tagline}
          </span>
        )}
      </span>
    </span>
  )
}
