import { useTranslation } from 'react-i18next'
import { useUpdateSettings } from '@/features/identity/queries/auth.queries'
import { hasSession } from '@/features/identity/services/auth.service'
import { Globe } from './Icons'
import { Menu, MenuItem } from './Menu'

export function LanguageSwitch() {
  const { i18n } = useTranslation()
  const updateSettings = useUpdateSettings()
  const current = i18n.resolvedLanguage ?? 'uz'

  function change(lng: string, close: () => void) {
    void i18n.changeLanguage(lng)
    if (hasSession()) updateSettings.mutate(lng)
    close()
  }

  return (
    <Menu
      label="Language"
      trigger={
        <span className="inline-flex h-10 items-center gap-1.5 rounded-md px-2 text-sm font-medium hover:bg-accent">
          <Globe className="size-4" />
          {current.toUpperCase()}
        </span>
      }
    >
      {(close) => (
        <>
          <MenuItem active={current === 'uz'} onSelect={() => change('uz', close)}>
            O&apos;zbekcha
          </MenuItem>
          <MenuItem active={current === 'ru'} onSelect={() => change('ru', close)}>
            Русский
          </MenuItem>
          <MenuItem active={current === 'en'} onSelect={() => change('en', close)}>
            English
          </MenuItem>
        </>
      )}
    </Menu>
  )
}
