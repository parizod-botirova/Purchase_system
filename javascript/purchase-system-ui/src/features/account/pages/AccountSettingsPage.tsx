import { useTranslation } from 'react-i18next'
import { useUpdateSettings } from '@/features/identity/queries/auth.queries'
import { hasSession } from '@/features/identity/services/auth.service'
import { useTheme } from '@/shared/components/provider/theme-provider'
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card'
import { cn } from '@/shared/libs/utils'

function Segment<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="inline-flex rounded-lg border border-border bg-muted p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={cn(
            'rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors',
            value === o.value
              ? 'bg-background text-primary shadow-sm'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function SettingRow({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

/** `/account/settings` — personal interface preferences: language and appearance. */
export function AccountSettingsPage() {
  const { t, i18n } = useTranslation()
  const updateSettings = useUpdateSettings()
  const { theme, setTheme } = useTheme()
  const locale = (i18n.resolvedLanguage ?? 'uz') as 'uz' | 'ru' | 'en'

  function changeLang(l: 'uz' | 'ru' | 'en') {
    void i18n.changeLanguage(l)
    if (hasSession()) updateSettings.mutate(l)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('account.set_title')}</CardTitle>
        <p className="text-sm text-muted-foreground">{t('account.set_desc')}</p>
      </CardHeader>
      <CardContent className="flex flex-col divide-y divide-border">
        <SettingRow title={t('account.lang')} description={t('account.lang_desc')}>
          <Segment
            value={locale}
            onChange={changeLang}
            options={[
              { value: 'uz', label: "O'zbekcha" },
              { value: 'ru', label: 'Русский' },
              { value: 'en', label: 'English' },
            ]}
          />
        </SettingRow>
        <SettingRow title={t('account.theme')} description={t('account.theme_desc')}>
          <Segment
            value={theme}
            onChange={setTheme}
            options={[
              { value: 'light', label: t('account.theme_light') },
              { value: 'dark', label: t('account.theme_dark') },
              { value: 'system', label: t('account.theme_system') },
            ]}
          />
        </SettingRow>
      </CardContent>
    </Card>
  )
}
