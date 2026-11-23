import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useAuth } from '@/features/identity/hooks/useAuth'
import { useUpdateProfile } from '@/features/identity/queries/auth.queries'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { apiMessage } from '@/shared/libs/apiError'

/** Edit the signed-in user's own personal fields (`PATCH /auth/me`). */
export function AccountProfileForm() {
  const { t } = useTranslation()
  const { me } = useAuth()
  const update = useUpdateProfile()
  const p = me?.profile

  const [lastName, setLastName] = useState(p?.last_name ?? '')
  const [firstName, setFirstName] = useState(p?.first_name ?? '')
  const [middleName, setMiddleName] = useState(p?.middle_name ?? '')
  const [phone, setPhone] = useState(p?.phone ?? '')
  const [email, setEmail] = useState(p?.email ?? '')
  const [error, setError] = useState<string | null>(null)

  function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    update.mutate(
      {
        last_name: lastName.trim(),
        first_name: firstName.trim(),
        middle_name: middleName.trim() || null,
        phone: phone.trim() || null,
        email: email.trim() || null,
      },
      {
        onSuccess: () => toast.success(t('account.saved')),
        onError: (err) => setError(apiMessage(err)),
      },
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="last_name">{t('account.f_last')}</Label>
          <Input id="last_name" value={lastName} onChange={(e) => setLastName(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="first_name">{t('account.f_first')}</Label>
          <Input id="first_name" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="middle_name">{t('account.f_middle')}</Label>
          <Input
            id="middle_name"
            value={middleName}
            onChange={(e) => setMiddleName(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">{t('account.f_phone')}</Label>
          <Input
            id="phone"
            inputMode="tel"
            placeholder={t('account.phone_ph')}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="email">{t('account.f_email')}</Label>
          <Input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
      </div>

      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      <div>
        <Button type="submit" disabled={update.isPending}>
          {update.isPending && <Spinner />}
          {t('account.save')}
        </Button>
      </div>
    </form>
  )
}
