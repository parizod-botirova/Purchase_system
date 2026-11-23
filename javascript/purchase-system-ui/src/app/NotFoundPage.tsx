import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { buttonVariants } from '@/shared/components/ui/button'
import { cn } from '@/shared/libs/utils'

export function NotFoundPage() {
  const { t } = useTranslation()
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-4 bg-background p-6 text-center">
      <h1 className="text-4xl font-bold text-foreground">404</h1>
      <p className="text-muted-foreground">{t('errors.not_found')}</p>
      <Link to="/" className={cn(buttonVariants())}>
        {t('nav.dashboard')}
      </Link>
    </div>
  )
}
