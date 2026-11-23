import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/features/identity/hooks/useAuth'
import type { RoleRef } from '@/features/identity/types/identity.types'
import { Badge } from '@/shared/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card'
import { AccountProfileForm } from '../components/AccountProfileForm'

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium text-foreground">{children}</dd>
    </div>
  )
}

export function AccountProfilePage() {
  const { t, i18n } = useTranslation()
  const { me } = useAuth()
  if (!me) return null

  const locale = i18n.resolvedLanguage ?? 'uz'
  const dash = t('account.not_set')
  const roleName = (r: RoleRef) =>
    (locale === 'ru' ? r.name_ru : locale === 'en' ? r.name_en : r.name_uz) ?? r.name_uz

  const fullName = me.profile
    ? [me.profile.last_name, me.profile.first_name, me.profile.middle_name].filter(Boolean).join(' ')
    : me.user.number
  const initials = me.profile
    ? `${me.profile.first_name[0] ?? ''}${me.profile.last_name[0] ?? ''}`.toUpperCase()
    : me.user.number.replace(/[^A-Za-z0-9]/g, '').slice(0, 2)
  const created = new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Asia/Tashkent',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(me.user.created_at))

  return (
    <>
      {/* Identity */}
      <Card>
        <CardContent className="flex items-center gap-4 p-5">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
            {initials}
          </span>
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold text-foreground">{fullName}</p>
            <p className="truncate text-sm text-muted-foreground">
              {me.roles.map(roleName).join(', ') || dash} · {me.user.number}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Personal information */}
      <Card>
        <CardHeader>
          <CardTitle>{t('account.personal')}</CardTitle>
          <p className="text-sm text-muted-foreground">{t('account.personal_desc')}</p>
        </CardHeader>
        <CardContent>
          <AccountProfileForm />
        </CardContent>
      </Card>

      {/* Platform information */}
      <Card>
        <CardHeader>
          <CardTitle>{t('account.platform')}</CardTitle>
          <p className="text-sm text-muted-foreground">{t('account.platform_desc')}</p>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
            <Field label={t('account.f_number')}>{me.user.number}</Field>
            <Field label={t('account.f_status')}>
              <Badge variant={me.user.status === 'active' ? 'success' : 'secondary'}>
                {me.user.status}
              </Badge>
            </Field>
            <Field label={t('account.f_position')}>{me.position?.name_uz || dash}</Field>
            <Field label={t('account.f_department')}>{me.position?.department || dash}</Field>
            <Field label={t('account.f_roles')}>{me.roles.map(roleName).join(', ') || dash}</Field>
            <Field label={t('account.f_created')}>{created}</Field>
          </dl>
        </CardContent>
      </Card>
    </>
  )
}
