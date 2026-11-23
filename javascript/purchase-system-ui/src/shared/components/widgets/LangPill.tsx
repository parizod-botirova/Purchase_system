import { useTranslation } from 'react-i18next'
import { cn } from '@/shared/libs/utils'

const LANGS = ['uz', 'ru'] as const

/** Compact UZ / RU segmented toggle used on the auth cards (Figma 1·Kirish). */
export function LangPill({ className }: { className?: string }) {
  const { i18n } = useTranslation()
  const current = i18n.resolvedLanguage ?? 'uz'
  return (
    <div className={cn('inline-flex gap-0.5 rounded-md border border-border bg-background p-0.5', className)}>
      {LANGS.map((lng) => {
        const active = current === lng
        return (
          <button
            key={lng}
            type="button"
            aria-pressed={active}
            onClick={() => void i18n.changeLanguage(lng)}
            className={cn(
              'rounded px-2.5 py-1 text-xs font-semibold transition-colors',
              active ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-muted',
            )}
          >
            {lng.toUpperCase()}
          </button>
        )
      })}
    </div>
  )
}
