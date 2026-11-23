import { cn } from '@/shared/libs/utils'

const NAVY = '#3A3C82'
const RED = '#D9141D'

/** UNICON.UZ brand lockup: the two-tone triangle mark + the "UNICON.UZ" wordmark.
 * Approximated from the Figma logo; drop in the exact exported SVG to replace the mark. */
export function UniconLogo({ className, markOnly }: { className?: string; markOnly?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <svg viewBox="0 0 26 22" className="h-[0.9em] w-auto" aria-hidden="true">
        <path d="M13 0 L26 22 L0 22 Z" fill={NAVY} />
        <path d="M13 0 L26 22 L15 22 Z" fill={RED} />
        <path d="M13 9 L18 22 L8 22 Z" fill="#ffffff" />
      </svg>
      {!markOnly && (
        <span className="font-bold tracking-tight">
          <span style={{ color: NAVY }}>UNICON</span>
          <span style={{ color: RED }}>.UZ</span>
        </span>
      )}
    </span>
  )
}
