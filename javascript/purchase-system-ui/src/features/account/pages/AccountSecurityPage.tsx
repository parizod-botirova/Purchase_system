import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { ChangePasswordForm } from '@/features/identity/components/ChangePasswordForm'
import { useChangePassword } from '@/features/identity/queries/auth.queries'
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card'
import { apiMessage } from '@/shared/libs/apiError'

/** `/account/security` — change the signed-in user's password (current + new + confirm). */
export function AccountSecurityPage() {
  const { t } = useTranslation()
  const changePassword = useChangePassword()
  const [error, setError] = useState<string | null>(null)

  function onSubmit(current: string, next: string) {
    setError(null)
    changePassword.mutate(
      { current_password: current, new_password: next },
      {
        onSuccess: () => toast.success(t('account.sec_saved')),
        onError: (e) => setError(apiMessage(e)),
      },
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('account.sec_title')}</CardTitle>
        <p className="text-sm text-muted-foreground">{t('account.sec_desc')}</p>
      </CardHeader>
      <CardContent>
        <ChangePasswordForm
          onSubmit={onSubmit}
          isLoading={changePassword.isPending}
          errorMessage={error}
        />
      </CardContent>
    </Card>
  )
}
